import { supabase } from "./supabase.js";
import { esc, dinero, toast, mensajeError } from "./ui.js";

const ESTADOS = {
  pendiente: "⏳ Pendiente",
  confirmado: "✅ Confirmado",
  en_camino: "🚚 En camino (Xpress)",
  entregado: "🎉 Entregado y cobrado",
  cancelado: "❌ Cancelado",
};
const LIMITE_PEDIDOS = 50;

async function cargar(tiendaId) {
  const [pedidos, liquidacion] = await Promise.all([
    supabase.from("pedidos")
      .select("id, cantidad, cliente_nombre, cliente_telefono, direccion, total, margen_unitario, estado, created_at, productos(nombre)")
      .eq("tienda_id", tiendaId).order("created_at", { ascending: false }).limit(LIMITE_PEDIDOS),
    supabase.from("liquidacion_semanal").select("semana, pedidos, ventas, ganancia")
      .eq("tienda_id", tiendaId).order("semana", { ascending: false }).limit(1),
  ]);
  if (pedidos.error) throw pedidos.error;
  if (liquidacion.error) throw liquidacion.error;
  return { pedidos: pedidos.data, semana: liquidacion.data[0] || { pedidos: 0, ventas: 0, ganancia: 0 } };
}

function tarjetaPedido(p, nuevo = false) {
  const opciones = Object.entries(ESTADOS)
    .map(([v, t]) => `<option value="${v}" ${v === p.estado ? "selected" : ""}>${t}</option>`).join("");
  const hora = new Date(p.created_at).toLocaleString("es-SV", { dateStyle: "short", timeStyle: "short" });
  return `
    <article class="card pedido ${nuevo ? "nuevo" : ""}" data-pedido="${esc(p.id)}">
      <div class="fila entre"><strong>${esc(p.productos?.nombre || "Producto")} × ${p.cantidad}</strong>
        <span class="precio">${dinero(p.total)}</span></div>
      <span class="small muted">${esc(p.cliente_nombre)} · ${esc(p.cliente_telefono)} · ${hora}</span>
      <span class="small">📍 ${esc(p.direccion)}</span>
      <div class="fila entre">
        <span class="chip chip-naranja">Tu ganancia ${dinero(Number(p.margen_unitario) * p.cantidad)}</span>
        <select data-estado aria-label="Estado del pedido">${opciones}</select>
      </div>
    </article>`;
}

function stats(semana) {
  return `
    <div class="stats">
      <div class="card stat"><div class="num">${semana.pedidos}</div><span class="muted">Pedidos esta semana</span></div>
      <div class="card stat"><div class="num">${dinero(semana.ventas)}</div><span class="muted">Ventas (cobro contra entrega)</span></div>
      <div class="card stat"><div class="num" style="color:var(--naranja)">${dinero(semana.ganancia)}</div><span class="muted">Tu pago del lunes</span></div>
    </div>`;
}

export async function renderPedidos(vista, tienda) {
  vista.innerHTML = `<p class="vacio">Cargando pedidos…</p>`;
  let datos;
  try {
    datos = await cargar(tienda.id);
  } catch (error) {
    vista.innerHTML = `<p class="vacio">${esc(mensajeError(error))}</p>`;
    return null;
  }

  vista.innerHTML = `
    <div id="stats">${stats(datos.semana)}</div>
    <p class="small muted">🔴 En vivo: los pedidos nuevos aparecen solos. La liquidación se calcula cada semana.</p>
    <div class="lista" id="lista">${datos.pedidos.length
      ? datos.pedidos.map((p) => tarjetaPedido(p)).join("")
      : `<p class="vacio" id="sin-pedidos">Todavía no hay pedidos. Compartí tu link 📲</p>`}</div>`;

  const refrescarStats = async () => {
    const { data } = await supabase.from("liquidacion_semanal").select("semana, pedidos, ventas, ganancia")
      .eq("tienda_id", tienda.id).order("semana", { ascending: false }).limit(1);
    if (data) vista.querySelector("#stats").innerHTML = stats(data[0] || { pedidos: 0, ventas: 0, ganancia: 0 });
  };

  const alCambiar = async (e) => {
    if (!e.target.matches("[data-estado]")) return;
    const id = e.target.closest("[data-pedido]").dataset.pedido;
    const { error } = await supabase.from("pedidos").update({ estado: e.target.value }).eq("id", id);
    if (error) return toast(mensajeError(error), "error");
    toast(`Pedido: ${ESTADOS[e.target.value]}`);
    refrescarStats();
  };
  vista.addEventListener("change", alCambiar);

  // Realtime: escucha pedidos nuevos de esta tienda (RLS filtra lo que llega).
  const canal = supabase.channel(`pedidos:${tienda.id}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "pedidos", filter: `tienda_id=eq.${tienda.id}` },
      async ({ new: pedido }) => {
        const { data: producto } = await supabase.from("productos").select("nombre").eq("id", pedido.producto_id).maybeSingle();
        vista.querySelector("#sin-pedidos")?.remove();
        vista.querySelector("#lista").insertAdjacentHTML("afterbegin", tarjetaPedido({ ...pedido, productos: producto }, true));
        toast(`🛒 ¡Nuevo pedido de ${pedido.cliente_nombre}!`);
        refrescarStats();
      })
    .subscribe();

  return () => {
    vista.removeEventListener("change", alCambiar);
    supabase.removeChannel(canal);
  };
}
