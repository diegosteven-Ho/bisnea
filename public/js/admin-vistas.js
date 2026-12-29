import { esc, dinero, whatsappInternacional } from "./ui.js";

// Plantillas del panel de administrador: KPIs, gráficas y tablas.

const ESTADOS = {
  pendiente: ["Nuevo", "e-nuevo"], confirmado: ["Confirmado", "e-ok"], en_camino: ["En camino", "e-camino"],
  entregado: ["Entregado", "e-fin"], cancelado: ["Cancelado", "e-cancel"],
};
// Siguiente paso de una venta directa, según su estado actual.
const SIGUIENTE_PASO = {
  pendiente: ["confirmado", "Confirmar"], confirmado: ["en_camino", "Despachar"], en_camino: ["entregado", "Entregado"],
};
const EMPRESAS = { xpress: "Xpress", c807: "C807" };
const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString("es-SV", { day: "numeric", month: "short" }) : "—");
const fechaHora = (iso) => new Date(iso).toLocaleString("es-SV", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function accionesDirecta(p) {
  // Lo que se recoge en un punto no se despacha: de confirmado pasa a entregado.
  const paso = p.punto && p.estado === "confirmado" ? SIGUIENTE_PASO.en_camino : SIGUIENTE_PASO[p.estado];
  if (p.slug || !paso) return "";
  const [accion, texto] = paso;
  return `<div class="fila acciones-directa">
    <button class="btn btn-small" data-accion="${accion}" data-id="${esc(p.id)}" data-compra="${esc(p.compra_id)}">${texto}</button>
    <button class="btn btn-ghost btn-small" data-accion="cancelado" data-id="${esc(p.id)}" data-compra="${esc(p.compra_id)}">Cancelar</button></div>`;
}

export function kpis(vendedores, directas) {
  const suma = (k) => vendedores.reduce((a, v) => a + Number(v[k]), 0);
  const pedidos = suma("pedidos") + Number(directas.pedidos);
  const ventas = suma("ventas") + Number(directas.ventas);
  const entregados = suma("entregados") + Number(directas.entregados);
  const cancelados = suma("cancelados") + Number(directas.cancelados);
  const tarjetas = [
    ["Vendedores", vendedores.length, ""],
    ["Pedidos", pedidos, ""],
    ["Ventas totales", dinero(ventas), ""],
    ["Pagos a vendedores", dinero(suma("ganancia_vendedor")), "acento"],
    ["Ticket promedio", dinero(pedidos ? ventas / pedidos : 0), ""],
    ["Entregados", `${pedidos ? Math.round((entregados / pedidos) * 100) : 0}%`, ""],
    ["Cancelados", cancelados, ""],
    ["A pagar este lunes", dinero(suma("pago_semana")), "acento"],
  ];
  return `<section class="kpis">${tarjetas.map(([t, v, c]) => `
    <div class="card kpi"><span class="small muted">${t}</span><strong class="${c}">${v}</strong></div>`).join("")}</section>`;
}

export function graficaDiaria(dias) {
  const max = Math.max(1, ...dias.map((d) => Number(d.ventas)));
  const barras = dias.map((d, i) => {
    const alto = Math.max(2, (Number(d.ventas) / max) * 100);
    return `<div class="barra" role="img" aria-label="${fecha(d.dia)}: ${dinero(d.ventas)}, ${d.pedidos} pedidos" title="${fecha(d.dia)} · ${dinero(d.ventas)} · ${d.pedidos} pedidos">
      <span style="height:${alto}%; animation-delay:${i * 40}ms"></span><em>${new Date(`${d.dia}T12:00`).getDate()}</em></div>`;
  }).join("");
  const total = dias.reduce((a, d) => a + Number(d.ventas), 0);
  return `<div class="card grafica"><div class="fila entre"><h3>Ventas · últimos ${dias.length} días</h3>
    <strong>${dinero(total)}</strong></div><div class="barras">${barras}</div></div>`;
}

export function graficaCatalogos(catalogos) {
  const max = Math.max(1, ...catalogos.map((c) => Number(c.ventas)));
  return `<div class="card grafica"><h3>Ventas por catálogo</h3>
    <div class="horizontales">${catalogos.map((c, i) => `
      <div class="h-fila"><span class="small">${esc(c.catalogo)}</span>
        <span class="h-pista"><span style="width:${(Number(c.ventas) / max) * 100}%; animation-delay:${i * 80}ms"></span></span>
        <strong class="small">${dinero(c.ventas)}</strong></div>`).join("")}</div></div>`;
}

export function tablaVendedores(vendedores, seleccionada) {
  const filas = vendedores.map((v) => `
    <tr data-tienda="${esc(v.tienda_id)}" class="${v.tienda_id === seleccionada ? "activa" : ""}">
      <td><button type="button" class="btn-fila" aria-pressed="${v.tienda_id === seleccionada}">${esc(v.tienda)}</button></td>
      <td class="small">${esc(v.email)}</td>
      <td class="num">${v.pedidos}</td><td class="num">${v.entregados}</td>
      <td class="num">${dinero(v.ventas)}</td><td class="num">${dinero(v.ganancia_vendedor)}</td>
      <td class="num acento">${dinero(v.pago_semana)}</td><td class="small">${fecha(v.ultima_venta)}</td>
    </tr>`).join("");
  return `<div class="card tabla-card"><div class="fila entre"><h3>Vendedores</h3>
    <span class="small muted">Elegí un vendedor para ver sus ventas</span></div>
    <div class="tabla-scroll"><table class="tabla">
      <thead><tr><th scope="col">Vendedor</th><th scope="col">Correo</th><th scope="col">Pedidos</th><th scope="col">Entregados</th>
        <th scope="col">Ventas</th><th scope="col">Su ganancia</th><th scope="col">Pago del lunes</th><th scope="col">Última venta</th></tr></thead>
      <tbody>${filas}</tbody></table></div></div>`;
}

export function tablaPedidos(pedidos, titulo, filtro) {
  const texto = filtro.texto.trim().toLowerCase();
  const visibles = pedidos.filter((p) => (!filtro.estado || p.estado === filtro.estado)
    && (!texto || `${p.cliente} ${p.tienda} ${p.lineas.map((l) => l.producto).join(" ")} ${p.guia || ""} ${p.punto || ""}`.toLowerCase().includes(texto)));
  const filas = visibles.map((p) => {
    const [txt, clase] = ESTADOS[p.estado];
    return `<tr>
      <td class="small">${fechaHora(p.creado)}</td><td><strong class="small">${esc(p.tienda)}</strong></td>
      <td class="small">${p.lineas.map((l) => `${esc(l.producto)} × ${l.cantidad}`).join("<br>")}</td><td class="small">${esc(p.cliente)}<br><a href="https://wa.me/${esc(whatsappInternacional(p.telefono))}" target="_blank" rel="noopener">${esc(p.telefono)}</a></td>
      <td class="num">${dinero(p.total)}</td><td class="num">${dinero(p.lineas.reduce((suma, l) => suma + Number(l.ganancia), 0))}</td>
      <td class="small">${p.metodo_pago === "tarjeta" ? "💳 Tarjeta" : "💵 Efectivo"}</td>
      <td class="small">${p.punto ? `Recoge en ${esc(p.punto)}` : p.guia ? `${EMPRESAS[p.empresa_envio] || ""} ${esc(p.guia)}` : "—"}</td>
      <td><span class="estado ${clase}">${txt}</span>${accionesDirecta(p)}</td></tr>`;
  }).join("");
  const opciones = Object.entries(ESTADOS).map(([k, [t]]) => `<option value="${k}" ${filtro.estado === k ? "selected" : ""}>${t}</option>`).join("");
  return `<div class="card tabla-card" id="registro"><div class="fila entre"><h3>${esc(titulo)}</h3>
      <div class="fila filtros">
        <input type="search" id="f-texto" aria-label="Buscar en ventas" placeholder="Buscar cliente, vendedor, guía" value="${esc(filtro.texto)}">
        <select id="f-estado" aria-label="Filtrar por estado"><option value="">Todos los estados</option>${opciones}</select>
        <button class="btn btn-ghost btn-small" id="exportar">Exportar CSV</button>
      </div></div>
    <div class="tabla-scroll"><table class="tabla">
      <thead><tr><th scope="col">Fecha</th><th scope="col">Vendedor</th><th scope="col">Producto</th><th scope="col">Cliente</th><th scope="col">Total</th><th scope="col">Ganancia vendedor</th>
        <th scope="col">Pago</th><th scope="col">Entrega</th><th scope="col">Estado</th></tr></thead>
      <tbody>${filas || `<tr><td colspan="9" class="small muted">Sin pedidos.</td></tr>`}</tbody></table></div></div>`;
}

export function csvPedidos(pedidos) {
  const celda = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const cabecera = ["compra", "fecha", "vendedor", "producto", "cantidad", "cliente", "telefono", "direccion", "total", "ganancia_vendedor", "pago", "empresa", "guia", "estado"];
  const filas = pedidos.map((p) => [p.compra_id, p.creado, p.tienda, p.producto, p.cantidad, p.cliente, p.telefono, p.direccion, p.total, p.ganancia,
    p.metodo_pago, p.empresa_envio, p.guia, p.estado].map(celda).join(","));
  return [cabecera.join(","), ...filas].join("\n");
}
