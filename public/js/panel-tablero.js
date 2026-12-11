import { supabase } from "./supabase.js";
import { esc, dinero, toast, mensajeError, fotoProducto, whatsappInternacional } from "./ui.js";

// Tablero único: chats de pedidos, conversación con acciones de envío e inventario.

const ESTADOS = {
  pendiente: { texto: "Nuevo", clase: "e-nuevo" },
  confirmado: { texto: "Confirmado", clase: "e-ok" },
  en_camino: { texto: "En camino", clase: "e-camino" },
  entregado: { texto: "Entregado", clase: "e-fin" },
  cancelado: { texto: "Cancelado", clase: "e-cancel" },
};
const EMPRESAS = { xpress: "Xpress El Salvador", c807: "C807 Xpress" };
const LIMITE_PEDIDOS = 100;
const SEMANA_VACIA = { pedidos: 0, ventas: 0, ganancia: 0 };
const CAMPOS_PEDIDO = "id, producto_id, productos(nombre, imagen_url), cantidad, cliente_nombre, cliente_telefono, direccion, total, margen_unitario, estado, empresa_envio, guia, created_at";

async function cargar(tiendaId) {
  const [pedidos, semana, inventario] = await Promise.all([
    supabase.from("pedidos").select(CAMPOS_PEDIDO)
      .eq("tienda_id", tiendaId).order("created_at", { ascending: false }).limit(LIMITE_PEDIDOS),
    supabase.from("liquidacion_semanal").select("pedidos, ventas, ganancia")
      .eq("tienda_id", tiendaId).order("semana", { ascending: false }).limit(1),
    supabase.from("tienda_productos")
      .select("margen, productos(id, nombre, precio_base, imagen_url, emoji)").eq("tienda_id", tiendaId),
  ]);
  for (const r of [pedidos, semana, inventario]) if (r.error) throw r.error;
  const productos = inventario.data.filter((i) => i.productos)
    .map((i) => ({ ...i.productos, margen: Number(i.margen) }));
  return { pedidos: pedidos.data, semana: semana.data[0] || SEMANA_VACIA, productos };
}

const hora = (iso) => new Date(iso).toLocaleTimeString("es-SV", { hour: "2-digit", minute: "2-digit" });

function itemChat(p, producto, activo) {
  const e = ESTADOS[p.estado];
  return `
    <button class="chat-item ${activo ? "activo" : ""}" data-chat="${esc(p.id)}">
      <span class="avatar">${esc(p.cliente_nombre.slice(0, 1).toUpperCase())}</span>
      <span class="chat-texto">
        <strong>${esc(p.cliente_nombre)}</strong>
        <span class="small muted">${esc(producto?.nombre || "Producto")} · ${dinero(p.total)}</span>
      </span>
      <span class="chat-meta"><span class="small muted">${hora(p.created_at)}</span>
        <span class="estado ${e.clase}">${e.texto}</span></span>
    </button>`;
}

function conversacion(p, producto) {
  const burbujas = [
    `<div class="burbuja cliente">Hola 👋 quiero ${esc(producto?.nombre || "este producto")} × ${p.cantidad}.<br>📍 ${esc(p.direccion)}</div>`,
    `<div class="burbuja sistema">Pedido recibido · ${dinero(p.total)} contra entrega · ${hora(p.created_at)}</div>`,
  ];
  if (["confirmado", "en_camino", "entregado"].includes(p.estado)) burbujas.push(`<div class="burbuja tienda">¡Confirmado! Te lo enviamos hoy 🙌</div>`);
  if (p.guia) burbujas.push(`<div class="burbuja sistema">🚚 Enviado con ${esc(EMPRESAS[p.empresa_envio])} · guía ${esc(p.guia)}</div>`);
  if (p.estado === "entregado") burbujas.push(`<div class="burbuja sistema">✅ Entregado y cobrado · ganaste ${dinero(Number(p.margen_unitario) * p.cantidad)}</div>`);
  if (p.estado === "cancelado") burbujas.push(`<div class="burbuja sistema">Pedido cancelado</div>`);
  return burbujas.join("");
}

function acciones(p) {
  if (p.estado === "entregado" || p.estado === "cancelado") return `<p class="small muted">Este pedido está cerrado.</p>`;
  const enviar = p.estado === "en_camino" ? "" : `
    <button class="btn btn-small" data-enviar="xpress">Enviar con Xpress</button>
    <button class="btn btn-small" data-enviar="c807">Enviar con C807</button>`;
  return `
    ${p.estado === "pendiente" ? `<button class="btn btn-wa btn-small" data-accion="confirmar">Confirmar por WhatsApp</button>` : ""}
    ${enviar}
    ${p.estado === "en_camino" ? `<button class="btn btn-small" data-accion="entregado">Marcar entregado y cobrado</button>` : ""}
    <button class="btn btn-ghost btn-small" data-accion="cancelar">Cancelar</button>`;
}

function detalle(p, producto) {
  if (!p) return `<div class="vacio">Cuando llegue un pedido, aparece aquí su chat.<br>Compartí tu link 📲</div>`;
  return `
    <header class="detalle-head">
      <span class="avatar">${esc(p.cliente_nombre.slice(0, 1).toUpperCase())}</span>
      <div><strong>${esc(p.cliente_nombre)}</strong><br><span class="small muted">+${esc(whatsappInternacional(p.cliente_telefono))}</span></div>
      <span class="estado ${ESTADOS[p.estado].clase}" style="margin-left:auto">${ESTADOS[p.estado].texto}</span>
    </header>
    <div class="chat hilo">${conversacion(p, producto)}</div>
    <footer class="detalle-acciones">${acciones(p)}</footer>`;
}

function inventario(productos, semana) {
  const filas = productos.map((p) => `
    <div class="inv-item">
      <span class="inv-foto">${fotoProducto(p)}</span>
      <span class="chat-texto"><strong class="small">${esc(p.nombre)}</strong>
        <span class="small muted">${dinero(Number(p.precio_base) + p.margen)} · ganás ${dinero(p.margen)}</span></span>
    </div>`).join("");
  return `
    <div class="mini-stats">
      <div><span class="num">${semana.pedidos}</span><span class="small muted">pedidos</span></div>
      <div><span class="num">${dinero(semana.ventas)}</span><span class="small muted">ventas</span></div>
      <div><span class="num acento">${dinero(semana.ganancia)}</span><span class="small muted">tu pago</span></div>
    </div>
    <h3 style="margin-top:1rem">Inventario · ${productos.length}</h3>
    <div class="inv-lista">${filas || `<p class="small muted">Todavía no agregaste productos.</p>`}</div>
    <button class="btn btn-ghost btn-small" data-ir="productos" style="width:100%;margin-top:.75rem">+ Agregar productos</button>`;
}

function mensajeConfirmacion(tienda, p, producto) {
  return encodeURIComponent(
    `¡Hola ${p.cliente_nombre}! Soy ${tienda.nombre} 👋\n` +
    `Confirmamos tu pedido: ${producto?.nombre || "producto"} × ${p.cantidad}\n` +
    `Total contra entrega: ${dinero(p.total)}\nDirección: ${p.direccion}\n¿Todo correcto?`);
}

export async function renderTablero(vista, tienda, irA) {
  vista.innerHTML = `<p class="vacio">Cargando tablero…</p>`;
  let datos;
  try {
    datos = await cargar(tienda.id);
  } catch (error) {
    vista.innerHTML = `<p class="vacio">${esc(mensajeError(error))}</p>`;
    return null;
  }
  let seleccionado = datos.pedidos[0]?.id || null;
  const productoDe = (p) => datos.productos.find((x) => x.id === p.producto_id) || p.productos;

  const pintar = () => {
    const actual = datos.pedidos.find((p) => p.id === seleccionado);
    vista.innerHTML = `
      <div class="tablero">
        <aside class="card col chats">
          <h3>Chats · ${datos.pedidos.length}</h3>
          <div class="chat-lista">${datos.pedidos.map((p) => itemChat(p, productoDe(p), p.id === seleccionado)).join("")
            || `<p class="small muted">Sin pedidos todavía.</p>`}</div>
        </aside>
        <section class="card col detalle">${detalle(actual, actual && productoDe(actual))}</section>
        <aside class="card col inventario">${inventario(datos.productos, datos.semana)}</aside>
      </div>`;
    const hilo = vista.querySelector(".hilo");
    if (hilo) hilo.scrollTop = hilo.scrollHeight;
  };
  pintar();

  const recargar = async () => {
    try {
      datos = await cargar(tienda.id);
      if (!datos.pedidos.some((p) => p.id === seleccionado)) seleccionado = datos.pedidos[0]?.id || null;
      pintar();
    } catch (error) {
      toast(mensajeError(error), "error");
    }
  };

  const cambiarEstado = async (id, estado) => {
    const { error } = await supabase.from("pedidos").update({ estado }).eq("id", id);
    if (error) return toast(mensajeError(error), "error");
    await recargar();
  };

  const alClick = async (e) => {
    const chat = e.target.closest("[data-chat]");
    if (chat) { seleccionado = chat.dataset.chat; pintar(); return; }
    if (e.target.closest("[data-ir]")) { irA("productos"); return; }
    const actual = datos.pedidos.find((p) => p.id === seleccionado);
    if (!actual) return;

    const envio = e.target.closest("[data-enviar]");
    if (envio) {
      envio.disabled = true;
      const { data, error } = await supabase.rpc("enviar_pedido", { p_pedido: actual.id, p_empresa: envio.dataset.enviar });
      if (error) { envio.disabled = false; return toast(mensajeError(error), "error"); }
      toast(`🚚 Guía ${data.guia} creada con ${EMPRESAS[data.empresa]}`);
      return recargar();
    }
    const accion = e.target.closest("[data-accion]")?.dataset.accion;
    if (accion === "confirmar") {
      window.open(`https://wa.me/${whatsappInternacional(actual.cliente_telefono)}?text=${mensajeConfirmacion(tienda, actual, productoDe(actual))}`, "_blank", "noopener");
      return cambiarEstado(actual.id, "confirmado");
    }
    if (accion === "entregado") return cambiarEstado(actual.id, "entregado");
    if (accion === "cancelar") return cambiarEstado(actual.id, "cancelado");
  };
  vista.addEventListener("click", alClick);

  // Realtime: pedidos nuevos y cambios de estado aparecen solos.
  const canal = supabase.channel(`tablero:${tienda.id}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "pedidos", filter: `tienda_id=eq.${tienda.id}` },
      ({ eventType, new: pedido }) => {
        if (eventType === "INSERT") {
          seleccionado = pedido.id;
          toast(`🛒 ¡Nuevo pedido de ${pedido.cliente_nombre}!`);
        }
        recargar();
      })
    .subscribe();

  return () => {
    vista.removeEventListener("click", alClick);
    supabase.removeChannel(canal);
  };
}
