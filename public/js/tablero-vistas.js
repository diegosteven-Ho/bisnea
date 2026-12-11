import { esc, dinero, fotoProducto, whatsappInternacional } from "./ui.js";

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
export const RESPUESTAS_RAPIDAS = [
  "¡Hola! ¿Me confirmás tu dirección? 📍",
  "Tu pedido va en camino 🚚",
  "Pagás en efectivo al recibir 💵",
  "¡Gracias por tu compra! ⭐️",
];
const AL_FINAL = new Date(8.64e15).toISOString();

const hora = (iso) => new Date(iso).toLocaleTimeString("es-SV", { hour: "2-digit", minute: "2-digit" });
const inicial = (nombre) => esc(nombre.trim().slice(0, 1).toUpperCase());

export function listaChats(pedidos, productoDe, seleccionado, filtro) {
  const texto = filtro.trim().toLowerCase();
  const visibles = pedidos.filter((p) => !texto
    || p.cliente_nombre.toLowerCase().includes(texto) || p.cliente_telefono.includes(texto));
  if (!visibles.length) return `<p class="small muted" style="padding:.5rem">Sin chats.</p>`;
  return visibles.map((p) => {
    const e = ESTADOS[p.estado];
    return `
      <button class="chat-item ${p.id === seleccionado ? "activo" : ""}" data-chat="${esc(p.id)}">
        <span class="avatar">${inicial(p.cliente_nombre)}</span>
        <span class="chat-texto"><strong>${esc(p.cliente_nombre)}</strong>
          <span class="small muted">${esc(productoDe(p)?.nombre || "Producto")}</span></span>
        <span class="chat-meta"><span class="small muted">${hora(p.created_at)}</span>
          <span class="estado ${e.clase}">${e.texto}</span></span>
      </button>`;
  }).join("");
}

function eventos(p, producto, mensajes) {
  const items = [
    { t: p.created_at, html: `<div class="burbuja cliente burbuja-producto">${fotoProducto(producto || {})}
        <span>Quiero <strong>${esc(producto?.nombre || "este producto")}</strong> × ${p.cantidad}<br>📍 ${esc(p.direccion)}</span></div>` },
    { t: p.created_at, html: `<div class="burbuja sistema">Pedido recibido · ${dinero(p.total)} contra entrega</div>` },
    ...mensajes.map((m) => ({ t: m.created_at,
      html: `<div class="burbuja ${m.autor}">${esc(m.texto)}<span class="hora">${hora(m.created_at)}</span></div>` })),
  ];
  if (p.guia) items.push({ t: AL_FINAL, html: `<div class="burbuja sistema">🚚 Guía ${esc(EMPRESAS[p.empresa_envio]?.nombre)} ${esc(p.guia)}</div>` });
  if (p.estado === "entregado") items.push({ t: AL_FINAL, html: `<div class="burbuja sistema">✅ Entregado y cobrado</div>` });
  if (p.estado === "cancelado") items.push({ t: AL_FINAL, html: `<div class="burbuja sistema">Pedido cancelado</div>` });
  return [...items].sort((a, b) => a.t.localeCompare(b.t)).map((i) => i.html).join("");
}

export function conversacion(p, producto, mensajes) {
  if (!p) return `<div class="vacio">Cuando llegue un pedido, aparece aquí su chat.<br>Compartí tu link 📲</div>`;
  const tel = whatsappInternacional(p.cliente_telefono);
  return `
    <header class="detalle-head">
      <span class="avatar">${inicial(p.cliente_nombre)}</span>
      <div class="detalle-nombre"><strong>${esc(p.cliente_nombre)}</strong><span class="small muted">+${esc(tel)}</span></div>
      <a class="btn btn-wa btn-small btn-abrir" target="_blank" rel="noopener" title="Abrir WhatsApp" href="https://wa.me/${esc(tel)}">Abrir WA</a>
    </header>
    <div class="chat hilo">${eventos(p, producto, mensajes)}</div>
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
    <button type="button" class="envio-op ${elegida ? "elegida" : ""}" data-empresa="${clave}" ${bloqueado ? "disabled" : ""}>
      <span class="envio-logo" style="background:${info.color}">${esc(info.nombre)}</span>
      <span class="small">${esc(info.nombre)}</span>
    </button>`;
}

export function panelPedido(p, producto, empresaElegida) {
  if (!p) return `<p class="small muted">Elegí un chat para ver su pedido.</p>`;
  const cerrado = ["entregado", "cancelado"].includes(p.estado);
  const despachado = Boolean(p.guia);
  const unitario = Number(p.total) / p.cantidad;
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
    <div class="resumen">
      <span class="inv-foto">${fotoProducto(producto || {})}</span>
      <span class="chat-texto"><strong class="small">${esc(producto?.nombre || "Producto")}</strong>
        <span class="small muted">${dinero(unitario)} c/u</span></span>
      <span class="small">× ${p.cantidad}</span><strong>${dinero(p.total)}</strong>
    </div>
    <h4>Método de pago</h4>
    <div class="campo">💵 Efectivo contra entrega</div>
    <div class="segmento"><span class="activo">A domicilio</span><span>Para recoger</span></div>
    <h4>Enviar con</h4>
    <div class="envios">
      ${Object.entries(EMPRESAS).map(([k, info]) => tarjetaEnvio(k, info, k === empresa, despachado || cerrado)).join("")}
      <button type="button" class="envio-op" disabled><span class="envio-logo gris">Forza</span><span class="small muted">Próximamente</span></button>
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
        <span class="small muted">${dinero(Number(p.precio_base) + p.margen)} · ganás ${dinero(p.margen)}</span></span>
      <button class="btn btn-ghost btn-small" data-ofrecer="${esc(p.id)}" title="Enviar al chat">Enviar</button>
    </div>`).join("");
  return `
    <div class="mini-stats">
      <div><span class="num">${semana.pedidos}</span><span class="small muted">pedidos</span></div>
      <div><span class="num">${dinero(semana.ventas)}</span><span class="small muted">ventas</span></div>
      <div><span class="num acento">${dinero(semana.ganancia)}</span><span class="small muted">tu pago</span></div>
    </div>
    <div class="inv-lista" style="margin-top:.75rem">${filas || `<p class="small muted">Todavía no agregaste productos.</p>`}</div>
    <button class="btn btn-ghost btn-small" data-ir="productos" style="width:100%;margin-top:.75rem">+ Agregar productos</button>`;
}
