import { esc, dinero, fotoProducto, precioPublico } from "./ui.js";
import { MAX_CANTIDAD } from "./carrito.js";
import { ICONO_CERRAR } from "./iconos.js";

// Plantillas del carrito y de la ficha.

/** Selector de cantidad con − y +. `producto` identifica la línea cuando hay varias. */
export function stepper({ cantidad, etiqueta, id = "", producto = "" }) {
  const dato = producto ? ` data-producto="${esc(producto)}"` : "";
  return `
    <div class="stepper" role="group" aria-label="${esc(etiqueta)}">
      <button type="button" data-menos${dato} aria-label="Una menos, ${esc(etiqueta)}" ${cantidad <= 1 ? "disabled" : ""}>−</button>
      <input ${id ? `id="${id}"` : ""} type="number" inputmode="numeric" min="1" max="${MAX_CANTIDAD}" value="${cantidad}" data-cantidad${dato} aria-label="${esc(etiqueta)}">
      <button type="button" data-mas${dato} aria-label="Una más, ${esc(etiqueta)}" ${cantidad >= MAX_CANTIDAD ? "disabled" : ""}>+</button>
    </div>`;
}

export const cabecera = (titulo, { volver = false } = {}) => `
  <header class="panel-cab">
    ${volver ? `<button type="button" class="icono-btn" data-volver aria-label="Volver al carrito">←</button>` : ""}
    <h2 id="titulo-carrito" tabindex="-1">${esc(titulo)}</h2>
    <button type="button" class="icono-btn" data-cerrar aria-label="Cerrar">${ICONO_CERRAR}</button>
  </header>`;

export const linea = ({ producto, cantidad, subtotal }) => `
  <li class="linea">
    <div class="linea-foto">${fotoProducto(producto, "")}</div>
    <div class="linea-info">
      <h3>${esc(producto.nombre)}</h3>
      <p class="muted small num">${dinero(precioPublico(producto))} c/u</p>
      <div class="linea-acciones">
        ${stepper({ cantidad, etiqueta: `Cantidad de ${producto.nombre}`, producto: producto.id })}
        <button type="button" class="quitar" data-quitar="${esc(producto.id)}" aria-label="Quitar ${esc(producto.nombre)}">Quitar</button>
      </div>
    </div>
    <strong class="linea-subtotal num">${dinero(subtotal)}</strong>
  </li>`;

export const vacio = () => `
  ${cabecera("Tu carrito")}
  <div class="vacio panel-vacio"><h3>Tu carrito está vacío</h3><p>Agregá productos del catálogo para armar tu pedido.</p>
    <button type="button" class="btn" data-cerrar>Ver productos</button></div>`;

export const listaCarrito = (lineas, totalTexto) => `
  ${cabecera("Tu carrito")}
  <ul class="panel-lista">${lineas.map(linea).join("")}</ul>
  <div class="panel-pie">
    <p class="total-fila">Total al recibir <strong class="num">${totalTexto}</strong></p>
    <button type="button" class="btn btn-grande" data-continuar>Continuar</button>
  </div>`;
