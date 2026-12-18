import { supabase } from "./supabase.js";
import { esc, dinero, toast, mensajeError, whatsappInternacional, precioPublico } from "./ui.js";
import { cargarProductos } from "./catalogo.js";
import { agruparCompras } from "./compras.js";
import { celebrar } from "./animaciones.js";
import { EMPRESAS, listaChats, conversacion, panelPedido, panelInventario } from "./tablero-vistas.js";

// Tablero único tipo bandeja: chats, conversación con el cliente y panel del pedido.

const LIMITE_LINEAS = 300;
const SEMANA_VACIA = { pedidos: 0, ventas: 0, ganancia: 0 };
const CAMPOS_PEDIDO = "id, compra_id, producto_id, productos(nombre, imagen_url), cantidad, cliente_nombre, cliente_telefono, direccion, total, margen_unitario, estado, metodo_pago, empresa_envio, guia, created_at";

async function cargar(tiendaId) {
  const [pedidos, semana, productos] = await Promise.all([
    supabase.from("pedidos").select(CAMPOS_PEDIDO)
      .eq("tienda_id", tiendaId).order("created_at", { ascending: false }).order("compra_id").order("id").limit(LIMITE_LINEAS),
    supabase.from("liquidacion_semanal").select("pedidos, ventas, ganancia")
      .eq("tienda_id", tiendaId).order("semana", { ascending: false }).limit(1),
    cargarProductos(),
  ]);
  for (const r of [pedidos, semana]) if (r.error) throw r.error;
  return { pedidos: agruparCompras(pedidos.data, LIMITE_LINEAS), semana: semana.data[0] || SEMANA_VACIA, productos };
}

async function cargarMensajes(pedidoId) {
  if (!pedidoId) return [];
  const { data, error } = await supabase.from("mensajes")
    .select("id, autor, texto, created_at").eq("pedido_id", pedidoId).order("created_at");
  if (error) throw error;
  return data;
}

function mensajeConfirmacion(tienda, p) {
  return `¡Hola ${p.cliente_nombre}! Soy ${tienda.nombre}, de Bisnea 👋\n` +
    `Confirmamos tu pedido:\n${p.lineas.map((l) => `• ${l.productos?.nombre || "Producto"} × ${l.cantidad}`).join("\n")}\n` +
    `Total contra entrega: ${dinero(p.total)}\nDirección: ${p.direccion}\n¿Todo correcto?`;
}

export async function renderTablero(vista, tienda) {
  vista.innerHTML = `<p class="vacio">Cargando tablero…</p>`;
  let datos;
  try {
    datos = await cargar(tienda.id);
  } catch (error) {
    vista.innerHTML = `<p class="vacio">${esc(mensajeError(error))}</p>`;
    return null;
  }
  let ui = { seleccionado: datos.pedidos[0]?.id || null, filtro: "", pestaña: "orden", empresa: "xpress", mensajes: [] };
  const actual = () => datos.pedidos.find((p) => p.id === ui.seleccionado);

  vista.innerHTML = `
    <div class="tablero">
      <aside class="card col chats">
        <div class="fila entre"><h3>Chats</h3><span class="small muted" id="total-chats"></span></div>
        <input type="search" id="buscar" placeholder="Buscar nombre o teléfono" aria-label="Buscar chats">
        <div class="chat-lista" id="chat-lista"></div>
      </aside>
      <section class="card col detalle" id="detalle"></section>
      <aside class="card col lateral">
        <div class="tabs" role="group" style="width:100%">
          <button data-pestana="orden">Orden</button>
          <button data-pestana="inventario">Productos</button>
        </div>
        <div id="lateral" class="lateral-cuerpo"></div>
      </aside>
    </div>`;

  const pintarChats = () => {
    vista.querySelector("#chat-lista").innerHTML = listaChats(datos.pedidos, ui.seleccionado, ui.filtro);
    vista.querySelector("#total-chats").textContent = datos.pedidos.length;
  };
  const pintarConversacion = () => {
    const p = actual();
    const borrador = vista.querySelector("#composer textarea")?.value || "";
    vista.querySelector("#detalle").innerHTML = conversacion(p, ui.mensajes);
    const caja = vista.querySelector("#composer textarea");
    if (caja) caja.value = borrador;
    const hilo = vista.querySelector(".hilo");
    if (hilo) hilo.scrollTop = hilo.scrollHeight;
  };
  const pintarLateral = () => {
    const p = actual();
    vista.querySelectorAll("[data-pestana]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pestana === ui.pestaña)));
    vista.querySelector("#lateral").innerHTML = ui.pestaña === "orden"
      ? panelPedido(p, ui.empresa)
      : panelInventario(datos.productos, datos.semana);
  };
  const pintarTodo = () => { pintarChats(); pintarConversacion(); pintarLateral(); };

  const abrirChat = async (id) => {
    ui = { ...ui, seleccionado: id, mensajes: [] };
    pintarChats(); pintarConversacion(); pintarLateral();
    try {
      const mensajes = await cargarMensajes(id);
      if (ui.seleccionado !== id) return;
      ui = { ...ui, mensajes };
      pintarConversacion();
    } catch (error) {
      toast(mensajeError(error), "error");
    }
  };

  const recargar = async () => {
    try {
      datos = await cargar(tienda.id);
      if (!actual()) ui = { ...ui, seleccionado: datos.pedidos[0]?.id || null };
      pintarChats(); pintarLateral();
      const p = actual();
      const hilo = vista.querySelector(".hilo");
      if (p && hilo) { pintarConversacion(); }
    } catch (error) {
      toast(mensajeError(error), "error");
    }
  };

  const enviarMensaje = async (texto, porWhatsApp) => {
    const p = actual();
    const limpio = texto.trim();
    if (!p || !limpio) return;
    const { data, error } = await supabase.from("mensajes")
      .insert({ pedido_id: p.id, autor: "tienda", texto: limpio }).select("id, autor, texto, created_at").single();
    if (error) return toast(mensajeError(error), "error");
    if (!ui.mensajes.some((m) => m.id === data.id)) ui = { ...ui, mensajes: [...ui.mensajes, data] };
    pintarConversacion();
    if (porWhatsApp) {
      window.open(`https://wa.me/${whatsappInternacional(p.cliente_telefono)}?text=${encodeURIComponent(limpio)}`, "_blank", "noopener");
    }
  };

  const cambiarEstado = async (estado) => {
    const { error } = await supabase.from("pedidos").update({ estado }).eq("compra_id", actual().compra_id);
    if (error) return toast(mensajeError(error), "error");
    await recargar();
  };

  const cambiarPago = async (metodo) => {
    const { error } = await supabase.from("pedidos").update({ metodo_pago: metodo }).eq("compra_id", actual().compra_id);
    if (error) return toast(mensajeError(error), "error");
    toast(metodo === "tarjeta" ? "💳 Cobro con tarjeta al recibir" : "💵 Cobro en efectivo al recibir");
    await recargar();
  };

  const crearGuia = async (boton) => {
    boton.disabled = true;
    const { data, error } = await supabase.rpc("enviar_pedido", { p_pedido: ui.seleccionado, p_empresa: ui.empresa });
    if (error) { boton.disabled = false; return toast(mensajeError(error), "error"); }
    celebrar(boton);
    toast(`🚚 Guía ${EMPRESAS[data.empresa].nombre} creada · ${data.guia}`);
    await recargar();
  };

  const alClick = (e) => {
    const chat = e.target.closest("[data-chat]");
    if (chat) return abrirChat(chat.dataset.chat);
    const pestaña = e.target.closest("[data-pestana]");
    if (pestaña) { ui = { ...ui, pestaña: pestaña.dataset.pestana }; return pintarLateral(); }
    const empresa = e.target.closest("[data-empresa]");
    if (empresa && !empresa.disabled) { ui = { ...ui, empresa: empresa.dataset.empresa }; return pintarLateral(); }
    const pago = e.target.closest("[data-pago]");
    if (pago && !pago.disabled) return cambiarPago(pago.dataset.pago);
    const rapida = e.target.closest("[data-rapida]");
    if (rapida) {
      const caja = vista.querySelector("#composer textarea");
      caja.value = rapida.dataset.rapida;
      return caja.focus();
    }
    const ofrecer = e.target.closest("[data-ofrecer]");
    if (ofrecer) {
      const prod = datos.productos.find((x) => x.id === ofrecer.dataset.ofrecer);
      if (prod) enviarMensaje(`Te recomiendo: ${prod.nombre} · ${dinero(precioPublico(prod))} contra entrega 🛍️`, false);
      return;
    }
    const accion = e.target.closest("[data-accion]")?.dataset.accion;
    const p = actual();
    if (!accion || !p) return;
    if (accion === "crear-guia") return crearGuia(e.target.closest("button"));
    if (accion === "entregado") { celebrar(e.target.closest("button")); return cambiarEstado("entregado"); }
    if (accion === "cancelar") return cambiarEstado("cancelado");
    if (accion === "confirmar") {
      const texto = mensajeConfirmacion(tienda, p);
      window.open(`https://wa.me/${whatsappInternacional(p.cliente_telefono)}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
      enviarMensaje(texto, false);
      return cambiarEstado("confirmado");
    }
  };

  const alEnviar = (e) => {
    if (e.target.id !== "composer") return;
    e.preventDefault();
    const caja = e.target.querySelector("textarea");
    const texto = caja.value;
    caja.value = "";
    enviarMensaje(texto, e.submitter?.dataset.via === "whatsapp");
  };

  const alTeclear = (e) => {
    if (e.target.id === "buscar") { ui = { ...ui, filtro: e.target.value }; pintarChats(); return; }
    if (e.target.matches("#composer textarea") && e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      e.target.form.requestSubmit();
    }
  };

  vista.addEventListener("click", alClick);
  vista.addEventListener("submit", alEnviar);
  vista.addEventListener("input", alTeclear);
  vista.addEventListener("keydown", alTeclear);

  let ultimaCompra = null;
  // Realtime: pedidos nuevos, cambios de estado y mensajes llegan solos.
  const canal = supabase.channel(`tablero:${tienda.id}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "pedidos", filter: `tienda_id=eq.${tienda.id}` },
      ({ eventType, new: pedido }) => {
        if (eventType === "INSERT") {
          // Una compra con varios productos llega como varios avisos: se atiende solo el primero.
          if (pedido.compra_id === ultimaCompra) return;
          ultimaCompra = pedido.compra_id;
          toast(`🛒 ¡Nuevo pedido de ${pedido.cliente_nombre}!`);
          recargar().then(() => {
            const compra = datos.pedidos.find((x) => x.compra_id === pedido.compra_id);
            if (compra) abrirChat(compra.id);
          });
          return;
        }
        recargar();
      })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "mensajes" }, ({ new: m }) => {
      if (m.pedido_id !== ui.seleccionado || ui.mensajes.some((x) => x.id === m.id)) return;
      ui = { ...ui, mensajes: [...ui.mensajes, m] };
      pintarConversacion();
    })
    .subscribe();

  pintarTodo();
  if (ui.seleccionado) abrirChat(ui.seleccionado);

  return () => {
    vista.removeEventListener("click", alClick);
    vista.removeEventListener("submit", alEnviar);
    vista.removeEventListener("input", alTeclear);
    vista.removeEventListener("keydown", alTeclear);
    supabase.removeChannel(canal);
  };
}
