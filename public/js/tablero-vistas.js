import { esc, dinero, fotoProducto, precioPublico, whatsappInternacional } from "./ui.js";

// Plantillas HTML del tablero (chats, conversación y panel del pedido).

export const ESTADOS = {
  pendiente: { texto: "Nuevo", clase: "e-nuevo" },
  confirmado: { texto: "Confirmado", clase: "e-ok" },
  en_camino: { texto: "En camino", clase: "e-camino" },
  entregado: { texto: "Entregado", clase: "e-fin" },
  cancelado: { texto: "Cancelado", clase: "e-cancel" },
};
export const EMPRESAS = {
  xpress: { nombre: "Xpress", completo: "Xpress El Salvador", color: "#e5332a" },
  c807: { nombre: "C807", completo: "C807 Xpress", color: "#1f5f3a" },
};
export const PAGOS = {
  efectivo: { nombre: "Efectivo", icono: "💵", detalle: "Al recibir" },
  tarjeta: { nombre: "Tarjeta", icono: "💳", detalle: "POS al recibir" },
};
export const RESPUESTAS_RAPIDAS = [
  "¡Hola! ¿Me confirmás tu dirección? 📍",
  "Tu pedido va en camino 🚚",
  "Pagás en efectivo al recibir 💵",
  "¡Gracias por tu compra! ⭐️",
];
const AL_FINAL = new Date(8.64e15).toISOString();
// Glifo de WhatsApp (Simple Icons, CC0).
const ICONO_WHATSAPP = `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>`;

const resumenProductos = (p) => {
  const nombre = p.lineas[0].productos?.nombre || "Producto";
  return p.lineas.length > 1 ? `${nombre} y ${p.lineas.length - 1} más` : nombre;
};
const hora = (iso) => new Date(iso).toLocaleTimeString("es-SV", { hour: "2-digit", minute: "2-digit" });
const inicial = (nombre) => esc(nombre.trim().slice(0, 1).toUpperCase());

export function listaChats(pedidos, seleccionado, filtro) {
  const texto = filtro.trim().toLowerCase();
  const visibles = pedidos.filter((p) => !texto
    || p.cliente_nombre.toLowerCase().includes(texto) || p.cliente_telefono.includes(texto));
  if (!visibles.length) return `<p class="small muted" style="padding:.5rem">Sin chats.</p>`;
  return visibles.map((p) => {
    const e = ESTADOS[p.estado];
    return `
      <button class="chat-item ${p.id === seleccionado ? "activo" : ""}" data-chat="${esc(p.id)}" aria-pressed="${p.id === seleccionado}">
        <span class="avatar">${inicial(p.cliente_nombre)}</span>
        <span class="chat-texto"><strong>${esc(p.cliente_nombre)}</strong>
          <span class="small muted">${esc(resumenProductos(p))}</span></span>
        <span class="chat-meta"><span class="small muted">${hora(p.created_at)}</span>
          <span class="estado ${e.clase}">${e.texto}</span></span>
      </button>`;
  }).join("");
}

function eventos(p, mensajes) {
  const items = [
    ...p.lineas.map((l) => ({ t: p.created_at, html: `<div class="burbuja cliente burbuja-producto">${fotoProducto(l.productos || {})}
        <span>Quiero <strong>${esc(l.productos?.nombre || "este producto")}</strong> × ${l.cantidad}</span></div>` })),
    { t: p.created_at, html: `<div class="burbuja cliente">📍 ${esc(p.direccion)}</div>` },
    { t: p.created_at, html: `<div class="burbuja sistema">Pedido recibido · ${dinero(p.total)} · ${PAGOS[p.metodo_pago]?.nombre || "Efectivo"} al recibir</div>` },
    ...mensajes.map((m) => ({ t: m.created_at,
      html: `<div class="burbuja ${m.autor}">${esc(m.texto)}<span class="hora">${hora(m.created_at)}</span></div>` })),
  ];
  if (p.guia) items.push({ t: AL_FINAL, html: `<div class="burbuja sistema">🚚 Guía ${esc(EMPRESAS[p.empresa_envio]?.nombre)} ${esc(p.guia)}</div>` });
  if (p.estado === "entregado") items.push({ t: AL_FINAL, html: `<div class="burbuja sistema">✅ Entregado y cobrado</div>` });
  if (p.estado === "cancelado") items.push({ t: AL_FINAL, html: `<div class="burbuja sistema">Pedido cancelado</div>` });
  return [...items].sort((a, b) => a.t.localeCompare(b.t)).map((i) => i.html).join("");
}

export function conversacion(p, mensajes) {
  if (!p) return `<div class="vacio">Cuando llegue un pedido, aparece aquí su chat.<br>Compartí tu link 📲</div>`;
  const tel = whatsappInternacional(p.cliente_telefono);
  return `
    <header class="detalle-head">
      <span class="avatar">${inicial(p.cliente_nombre)}</span>
      <div class="detalle-nombre"><strong>${esc(p.cliente_nombre)}</strong><span class="small muted">+${esc(tel)}</span></div>
      <a class="btn-icono-wa" target="_blank" rel="noopener" title="Abrir WhatsApp" aria-label="Abrir chat en WhatsApp" href="https://wa.me/${esc(tel)}">${ICONO_WHATSAPP}</a>
    </header>
    <div class="chat hilo" role="log" aria-label="Conversación">${eventos(p, mensajes)}</div>
    <form class="composer" id="composer">
      <div class="rapidas">${RESPUESTAS_RAPIDAS.map((r) => `<button type="button" class="chip" data-rapida="${esc(r)}">${esc(r)}</button>`).join("")}</div>
      <div class="composer-fila">
        <textarea name="texto" rows="1" maxlength="1000" placeholder="Escribe un mensaje…" required></textarea>
        <button type="submit" class="btn btn-small" data-via="tablero">Enviar</button>
        <button type="submit" class="btn btn-wa btn-small" data-via="whatsapp" title="Enviar también por WhatsApp">WhatsApp</button>
      </div>
    </form>`;
}

function tarjetaEnvio(clave, info, elegida, bloqueado) {
  return `
    <button type="button" class="envio-op ${elegida ? "elegida" : ""}" data-empresa="${clave}" aria-pressed="${elegida}" ${bloqueado ? "disabled" : ""}>
      <span class="envio-logo" aria-hidden="true" style="background:${info.color}">${esc(info.nombre)}</span>
      <span class="small">${esc(info.nombre)}</span>
    </button>`;
}

export function panelPedido(p, empresaElegida) {
  if (!p) return `<p class="small muted">Elegí un chat para ver su pedido.</p>`;
  const cerrado = ["entregado", "cancelado"].includes(p.estado);
  const despachado = Boolean(p.guia);
  const empresa = despachado ? p.empresa_envio : empresaElegida;
  const accionPrincipal = cerrado ? ""
    : despachado
      ? `<button class="btn btn-grande" data-accion="entregado">Marcar entregado y cobrado</button>`
      : `<button class="btn btn-grande" data-accion="crear-guia">Crear guía · ${dinero(p.total)}</button>`;
  return `
    <div class="fila entre"><h3>Pedido</h3>
      ${cerrado ? `<span class="estado ${ESTADOS[p.estado].clase}">${ESTADOS[p.estado].texto}</span>`
        : `<button class="btn btn-ghost btn-small" data-accion="cancelar">Cancelar pedido</button>`}</div>
    <h4>Resumen</h4>
    ${p.lineas.map((l) => `<div class="resumen">
      <span class="inv-foto">${fotoProducto(l.productos || {})}</span>
      <span class="chat-texto"><strong class="small">${esc(l.productos?.nombre || "Producto")}</strong>
        <span class="small muted">${dinero(Number(l.total) / l.cantidad)} c/u</span></span>
      <span class="small">× ${l.cantidad}</span><strong>${dinero(l.total)}</strong>
    </div>`).join("")}
    <h4>Método de pago</h4>
    <div class="pagos">${Object.entries(PAGOS).map(([k, info]) => `
      <button type="button" class="pago-op ${p.metodo_pago === k ? "elegida" : ""}" data-pago="${k}" aria-pressed="${p.metodo_pago === k}" ${cerrado ? "disabled" : ""}>
        <strong>${info.icono} ${info.nombre}</strong><span class="small muted">${info.detalle}</span></button>`).join("")}</div>
    <div class="segmento"><span class="activo">A domicilio</span><span>Para recoger</span></div>
    <h4>Enviar con</h4>
    <div class="envios">
      ${Object.entries(EMPRESAS).map(([k, info]) => tarjetaEnvio(k, info, k === empresa, despachado || cerrado)).join("")}
      <button type="button" class="envio-op" disabled><span class="envio-logo gris" aria-hidden="true">Forza</span><span class="small muted">Próximamente</span></button>
    </div>
    ${despachado ? `<div class="campo">Guía <strong>${esc(p.guia)}</strong> · ${esc(EMPRESAS[p.empresa_envio]?.completo)}</div>` : ""}
    <h4>Se entrega en</h4>
    <div class="campo"><strong>${esc(p.cliente_nombre)}</strong><br><span class="small muted">${esc(p.direccion)}</span></div>
    <div class="totales">
      <span>Subtotal</span><span>${dinero(p.total)}</span>
      <span>Envío</span><span>Incluido</span>
      <strong>Total a cobrar</strong><strong>${dinero(p.total)}</strong>
    </div>
    ${p.estado === "pendiente" ? `<button class="btn btn-wa btn-small" style="width:100%" data-accion="confirmar">Confirmar por WhatsApp</button>` : ""}
    ${accionPrincipal}`;
}

export function panelInventario(productos, semana) {
  const filas = productos.map((p) => `
    <div class="inv-item">
      <span class="inv-foto">${fotoProducto(p)}</span>
      <span class="chat-texto"><strong class="small">${esc(p.nombre)}</strong>
        <span class="small muted">${dinero(precioPublico(p))} · ganás ${dinero(p.comision)}</span></span>
      <button class="btn btn-ghost btn-small" data-ofrecer="${esc(p.id)}" title="Enviar al chat">Enviar</button>
    </div>`).join("");
  return `
    <div class="mini-stats">
      <div><span class="num">${semana.pedidos}</span><span class="small muted">pedidos</span></div>
      <div><span class="num">${dinero(semana.ventas)}</span><span class="small muted">ventas</span></div>
      <div><span class="num acento">${dinero(semana.ganancia)}</span><span class="small muted">tu pago</span></div>
    </div>
    <div class="inv-lista" style="margin-top:.75rem">${filas}</div>`;
}
