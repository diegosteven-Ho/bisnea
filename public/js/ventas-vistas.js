import { ICONO_ESPERANDO } from "./indicadores.js";
import { esc, dinero, fotoProducto, whatsappInternacional } from "./ui.js";
import { cabecera, filaGanancia } from "./carrito-vistas.js";
import { gananciaDe } from "./compras.js";

// Plantillas de Ventas: la lista por etapas y el detalle de una venta.

export const ESTADOS = {
  pendiente: { texto: "Por confirmar", clase: "e-nuevo" },
  confirmado: { texto: "Confirmada", clase: "e-ok" },
  en_camino: { texto: "En camino", clase: "e-camino" },
  entregado: { texto: "Entregada", clase: "e-fin" },
  cancelado: { texto: "Cancelada", clase: "e-cancel" },
};
export const EMPRESAS = { xpress: "Xpress", c807: "C807" };

const recoge = (v) => Boolean(v.punto_id);
export const estaActiva = (v) => !["entregado", "cancelado"].includes(v.estado);

// Las ventas activas se agrupan por lo que falta hacer, en este orden.
const ETAPAS = [
  ["Por confirmar", "Escribile al cliente para confirmar", (v) => v.estado === "pendiente"],
  ["Por enviar", "Ya confirmadas, falta despacharlas", (v) => v.estado === "confirmado" && !recoge(v)],
  ["Por recoger", "El cliente pasa a traerlas al punto", (v) => v.estado === "confirmado" && recoge(v)],
  ["En camino", "Falta que el cliente reciba y pague", (v) => v.estado === "en_camino"],
];

const fecha = (iso) => new Date(iso).toLocaleDateString("es-SV", { day: "numeric", month: "short" });
const resumen = ({ lineas }) => `${lineas[0].productos?.nombre || "Producto"}${lineas.length > 1 ? ` y ${lineas.length - 1} más` : ""}`;

const filaVenta = (v) => `
  <li><button type="button" class="venta" data-venta="${esc(v.compra_id)}" aria-haspopup="dialog">
    <span class="venta-foto">${fotoProducto(v.lineas[0].productos || {}, "")}</span>
    <span class="venta-texto"><strong>${esc(v.cliente_nombre)}</strong>
      <span class="small muted">${esc(resumen(v))}</span>
      <span class="small muted">${fecha(v.created_at)}${estaActiva(v) ? "" : ` <span class="estado ${ESTADOS[v.estado].clase}">${ESTADOS[v.estado].texto}</span>`}</span></span>
    <span class="venta-monto"><strong class="num">${dinero(v.total)}</strong>
      ${v.estado === "cancelado" ? "" : `<span class="small gana gana-venta num">Ganás ${dinero(gananciaDe(v.lineas))}</span>`}</span>
  </button></li>`;

const grupo = ([titulo, ayuda, incluye], ventas) => {
  const suyas = ventas.filter(incluye);
  if (!suyas.length) return "";
  return `<section class="etapa"><header class="etapa-cab"><h2>${titulo}</h2><span class="etapa-cuenta">${suyas.length}</span><p class="small">${ayuda}</p></header>
    <ul>${suyas.map(filaVenta).join("")}</ul></section>`;
};

const sinVentas = (titulo, texto) => `<div class="vacio">${ICONO_ESPERANDO}<h3>${titulo}</h3><p>${texto}</p><a class="btn" href="/" data-link>Ir a vender</a></div>`;

export function listaVentas(ventas, verTerminadas) {
  const visibles = ventas.filter((v) => estaActiva(v) !== verTerminadas);
  if (!visibles.length) {
    return verTerminadas ? sinVentas("Todavía no hay ventas terminadas", "Aquí quedan las entregadas y las canceladas.")
      : sinVentas("No tenés ventas pendientes", "Cuando registrés una venta, aparece aquí con lo que falta hacer.");
  }
  return verTerminadas ? `<ul>${visibles.map(filaVenta).join("")}</ul>` : ETAPAS.map((etapa) => grupo(etapa, visibles)).join("");
}

/** Barra de avance: qué pasos ya se hicieron y cuál sigue. */
function avance(v) {
  const pasos = recoge(v) ? [["pendiente", "Registrada"], ["confirmado", "Confirmada"], ["entregado", "Entregada"]]
    : [["pendiente", "Registrada"], ["confirmado", "Confirmada"], ["en_camino", "En camino"], ["entregado", "Entregada"]];
  const actual = pasos.findIndex(([estado]) => estado === v.estado);
  return `<ol class="avance" aria-label="Avance de la venta">${pasos.map(([, texto], i) =>
    `<li class="${i <= actual ? "hecho" : ""}" ${i === actual ? `aria-current="step"` : ""}>${texto}</li>`).join("")}</ol>`;
}

const elegirEmpresa = (empresa) => `
  <h3>¿Con quién la enviás?</h3>
  <div class="tabs" role="group" aria-label="Empresa de envío">${Object.entries(EMPRESAS).map(([clave, nombre]) =>
    `<button type="button" data-empresa="${clave}" aria-pressed="${clave === empresa}">${nombre}</button>`).join("")}</div>`;

/** Un solo botón principal por etapa: lo que sigue. */
function siguientePaso(v) {
  const boton = (accion, texto, clase = "") => `<button type="button" class="btn btn-grande ${clase}" data-accion="${accion}">${texto}</button>`;
  if (v.estado === "pendiente") return boton("confirmar", "Confirmar por WhatsApp", "btn-wa") + boton("confirmado", "Ya me confirmó", "btn-ghost");
  if (v.estado === "confirmado" && !recoge(v)) return boton("despachar", "Crear guía de envío");
  return boton("entregado", `Entregada y cobrada · ${dinero(v.total)}`);
}

export function detalleVenta(v, { empresa, cancelando }) {
  const activa = estaActiva(v);
  const telefono = whatsappInternacional(v.cliente_telefono);
  return `
    ${cabecera(v.cliente_nombre)}
    <div class="panel-cuerpo detalle-venta">
      ${v.estado === "cancelado" ? `<p><span class="estado e-cancel">Venta cancelada</span></p>` : avance(v)}
      <section><h3>Productos</h3>
        <ul class="detalle-productos">${v.lineas.map((l) => `<li><span class="venta-foto">${fotoProducto(l.productos || {}, "")}</span>
          <span>${l.cantidad} × ${esc(l.productos?.nombre || "Producto")}</span><strong class="num">${dinero(l.total)}</strong></li>`).join("")}</ul>
        <p class="total-fila cobro">${v.estado === "entregado" ? "Cobrado" : v.estado === "cancelado" ? "Total" : "Cobrar al entregar"} <strong class="num">${dinero(v.total)}</strong></p>
        ${v.estado === "cancelado" ? "" : filaGanancia(dinero(gananciaDe(v.lineas)))}</section>
      <section><h3>${recoge(v) ? "Recoge en punto" : "Entrega a domicilio"}</h3><p>${esc(v.direccion)}</p>
        ${v.guia ? `<p class="muted">Guía ${esc(EMPRESAS[v.empresa_envio])} <strong>${esc(v.guia)}</strong></p>` : ""}</section>
      <section class="detalle-contacto"><div><h3>Cliente</h3><p>+${esc(telefono)}</p></div>
        <a class="btn btn-ghost btn-small" target="_blank" rel="noopener" href="https://wa.me/${esc(telefono)}">Escribirle</a></section>
      ${v.estado === "confirmado" && !recoge(v) ? `<section>${elegirEmpresa(empresa)}</section>` : ""}
      ${activa ? `<button type="button" class="quitar cancelar-venta" data-accion="${cancelando ? "cancelado" : "preguntar-cancelar"}">${cancelando ? "Tocá otra vez para cancelarla" : "Cancelar venta"}</button>` : ""}
    </div>
    ${activa ? `<div class="panel-pie">${siguientePaso(v)}</div>` : ""}`;
}
