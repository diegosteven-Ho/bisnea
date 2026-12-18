import { esc, dinero, fotoProducto, precioPublico } from "./ui.js";
import { TODOS, ORDENES } from "./catalogo-filtros.js";
import { ICONO_BUSCAR, ICONO_CERRAR, ICONO_CARRITO } from "./iconos.js";

// Plantillas HTML del catálogo de la tienda.

const ICONO_OK = `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="8" cy="8" r="6.8"/><path d="m5.3 8.1 1.8 1.8 3.6-3.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// Debajo del título: etiquetas pequeñas con lo que le importa al cliente.
export const franja = (vendedor) => `
  <span class="etiqueta">${ICONO_OK} Pagás al recibir</span>
  ${vendedor ? `<span class="etiqueta">Te atiende <strong>${esc(vendedor.nombre)}</strong></span>` : `<span class="etiqueta">Envíos en todo El Salvador</span>`}`;

export const botonLupa = (abierta) => `
  <button type="button" class="boton-redondo" data-lupa aria-label="Buscar" aria-expanded="${abierta}" aria-controls="busqueda-slot">${ICONO_BUSCAR}</button>`;

export const buscador = (texto) => `
  <form class="buscador" role="search" id="form-buscar">
    ${ICONO_BUSCAR}
    <input type="search" id="buscar" name="q" placeholder="Buscar productos" aria-label="Buscar productos" autocomplete="off" enterkeyhint="search" value="${esc(texto)}">
    <button type="button" class="borrar" data-borrar-busqueda aria-label="Borrar búsqueda" ${texto ? "" : "hidden"}>${ICONO_CERRAR}</button>
  </form>`;

export const botonCarrito = (unidades) => `
  <button type="button" class="carrito-boton" data-abrir-carrito aria-label="Carrito, ${unidades} ${unidades === 1 ? "producto" : "productos"}">
    ${ICONO_CARRITO}${unidades ? `<span class="carrito-cuenta" aria-hidden="true">${unidades}</span>` : ""}
  </button>`;

export function categorias(lista, actual) {
  return `<nav class="categorias" aria-label="Categorías">${lista.map((c) => `
    <button type="button" class="cat" data-grupo="${esc(c.grupo)}" aria-pressed="${c.grupo === actual}">
      ${esc(c.grupo)}
    </button>`).join("")}</nav>`;
}

export function cabeceraResultados({ grupo, busqueda, cantidad, orden }) {
  const titulo = busqueda.trim() ? `Resultados para “${esc(busqueda.trim())}”` : grupo === TODOS ? "Todos los productos" : esc(grupo);
  const contexto = busqueda.trim() && grupo !== TODOS ? ` en ${esc(grupo)}` : "";
  // El título solo se ve al buscar; si no, basta con el conteo.
  return `
    <div><h2 class="${busqueda.trim() ? "" : "solo-lectores"}">${titulo}</h2><p>${cantidad} ${cantidad === 1 ? "producto" : "productos"}${contexto}</p></div>
    <label class="orden">Ordenar
      <select id="orden">${ORDENES.map((o) => `<option value="${o.clave}" ${o.clave === orden ? "selected" : ""}>${o.texto}</option>`).join("")}</select>
    </label>`;
}

/** Contenido del botón redondo: "+" o cuántas unidades ya están en el carrito. */
export const marcaCarrito = (boton, unidades) => {
  boton.textContent = unidades ? String(unidades) : "+";
  boton.setAttribute("aria-label", `Ver ${boton.dataset.nombre}${unidades ? `, ${unidades} en tu carrito` : ""}`);
  boton.classList.toggle("en-carrito", unidades > 0);
};

const MAX_PUNTOS = 4;

/** Puntitos con los colores del modelo, en una cápsula de vidrio sobre la foto. */
const puntosColor = (colores) => `
  <span class="chip-vidrio" aria-label="${colores.length} colores">${colores.slice(0, MAX_PUNTOS).map((c) =>
    `<i style="background:linear-gradient(135deg, ${c.principal} 50%, ${c.secundario} 50%)"></i>`).join("")}${
    colores.length > MAX_PUNTOS ? `<b>+${colores.length - MAX_PUNTOS}</b>` : ""}</span>`;

/** `modelo`: variantes del producto (o null). Su color tiñe suavemente la bandeja de la foto. */
export const tarjeta = (p, modelo = null, unidades = 0) => {
  const tono = modelo?.colores.find((c) => c.producto.id === p.id)?.principal;
  return `
  <article class="producto">
    <div class="foto"${tono ? ` style="--tinte:${tono}"` : ""}>
      ${fotoProducto(p, "")}
      ${modelo ? puntosColor(modelo.colores) : ""}
      <span class="precio">${dinero(precioPublico(p))}</span>
      <button type="button" class="btn-pedir ${unidades ? "en-carrito" : ""}" data-producto="${esc(p.id)}" data-nombre="${esc(p.nombre)}" aria-haspopup="dialog"
        aria-label="Ver ${esc(p.nombre)}${unidades ? `, ${unidades} en tu carrito` : ""}">${unidades || "+"}</button>
    </div>
    <h3>${esc(p.nombre)}</h3>
    <p class="producto-tipo">${esc(p.categoria)}</p>
  </article>`;
};

export function sinResultados({ busqueda, grupo }) {
  const que = busqueda.trim() ? `No encontramos “${esc(busqueda.trim())}”${grupo !== TODOS ? ` en ${esc(grupo)}` : ""}.` : "No hay productos en esta categoría.";
  return `<div class="vacio"><h3>Sin resultados</h3><p>${que}</p><button type="button" class="btn btn-ghost" data-limpiar>Limpiar búsqueda y filtros</button></div>`;
}

export const esqueleto = () => `
  <p class="solo-lectores" role="status">Cargando catálogo</p>
  <div class="categorias" aria-hidden="true">${Array.from({ length: 5 }, () => `<span class="cat cat-esqueleto"></span>`).join("")}</div>
  <section class="grid" aria-hidden="true">${Array.from({ length: 8 }, () => `
    <div class="producto esqueleto"><div class="foto"></div><div class="linea"></div><div class="linea corta"></div></div>`).join("")}</section>`;
