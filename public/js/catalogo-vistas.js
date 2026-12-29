import { esc, dinero, fotoProducto, precioPublico } from "./ui.js";
import { ORDENES } from "./catalogo-filtros.js";
import { ICONO_BUSCAR, ICONO_CERRAR, ICONO_CHECK } from "./iconos.js";

// Plantillas HTML del catálogo de la tienda.

/** Menú de tres puntos: lo que no se usa en cada venta. */
export const menuCatalogo = ({ vendedor, esAdmin, orden }) => `
  <p class="menu-titulo">${vendedor ? esc(vendedor.nombre) : "Venta directa"}</p>
  ${esAdmin ? `<a href="/admin" data-link>Administración</a>` : ""}
  <p class="menu-titulo separado" id="menu-orden">Ordenar por</p>
  <div role="group" aria-labelledby="menu-orden">${ORDENES.map((o) => `
    <button type="button" data-orden="${o.clave}" aria-pressed="${o.clave === orden}">${o.texto}${o.clave === orden ? ICONO_CHECK : ""}</button>`).join("")}</div>
  <button type="button" class="separado" data-salir>Salir</button>`;

export const botonLupa = (abierta) => `
  <button type="button" class="boton-redondo" data-lupa aria-label="Buscar" aria-expanded="${abierta}" aria-controls="busqueda-slot">${ICONO_BUSCAR}</button>`;

export const buscador = (texto) => `
  <form class="buscador" role="search" id="form-buscar">
    ${ICONO_BUSCAR}
    <input type="search" id="buscar" name="q" placeholder="Buscar productos" aria-label="Buscar productos" autocomplete="off" enterkeyhint="search" value="${esc(texto)}">
    <button type="button" class="borrar" data-borrar-busqueda aria-label="Borrar búsqueda" ${texto ? "" : "hidden"}>${ICONO_CERRAR}</button>
  </form>`;

export const botonCarrito = (unidades) => `
  <button type="button" class="carrito-boton" data-abrir-carrito aria-label="Vender, ${unidades} ${unidades === 1 ? "producto" : "productos"}">
    Vender${unidades ? `<span class="carrito-cuenta" aria-hidden="true">${unidades}</span>` : ""}
  </button>`;

export function categorias(lista, actual) {
  return `<nav class="categorias" aria-label="Categorías">${lista.map((c) => `
    <button type="button" class="cat" data-grupo="${esc(c.grupo)}" aria-pressed="${c.grupo === actual}">
      ${esc(c.grupo)}
    </button>`).join("")}</nav>`;
}

export function cabeceraResultados({ grupo, busqueda, cantidad }) {
  const titulo = busqueda.trim() ? `Resultados para “${esc(busqueda.trim())}”` : esc(grupo);
  // El título solo se ve al buscar; si no, basta con el conteo.
  return `<h2 class="${busqueda.trim() ? "" : "solo-lectores"}">${titulo}</h2><p>${cantidad} ${cantidad === 1 ? "producto" : "productos"}</p>`;
}

/** Contenido del botón redondo: "+" o cuántas unidades ya están en la venta. */
export const marcaCarrito = (boton, unidades) => {
  boton.textContent = unidades ? String(unidades) : "+";
  boton.setAttribute("aria-label", `Ver ${boton.dataset.nombre}${unidades ? `, ${unidades} en esta venta` : ""}`);
  boton.classList.toggle("en-carrito", unidades > 0);
};

const MAX_PUNTOS = 4;

/** Puntitos con los colores del modelo, en una cápsula de vidrio sobre la foto. */
const puntosColor = (colores) => `
  <span class="chip-vidrio" aria-label="${colores.length} colores">${colores.slice(0, MAX_PUNTOS).map((c) =>
    `<i style="background:linear-gradient(135deg, ${c.principal} 50%, ${c.secundario} 50%)"></i>`).join("")}${
    colores.length > MAX_PUNTOS ? `<b>+${colores.length - MAX_PUNTOS}</b>` : ""}</span>`;

/** `modelo`: variantes del producto (o null). */
export const tarjeta = (p, modelo = null, unidades = 0) => `
  <article class="producto">
    <div class="foto">
      ${fotoProducto(p, "")}
      ${modelo ? puntosColor(modelo.colores) : ""}
      <span class="precio">${dinero(precioPublico(p))}</span>
      <button type="button" class="btn-pedir ${unidades ? "en-carrito" : ""}" data-producto="${esc(p.id)}" data-nombre="${esc(p.nombre)}" aria-haspopup="dialog"
        aria-label="Ver ${esc(p.nombre)}${unidades ? `, ${unidades} en esta venta` : ""}">${unidades || "+"}</button>
    </div>
    <h3>${esc(p.nombre)}</h3>
    <p class="producto-gana">Ganás ${dinero(p.comision)}</p>
  </article>`;

export function sinResultados({ busqueda }) {
  const que = busqueda.trim() ? `No encontramos “${esc(busqueda.trim())}”.` : "No hay productos en esta categoría.";
  return `<div class="vacio"><h3>Sin resultados</h3><p>${que}</p><button type="button" class="btn btn-ghost" data-limpiar>Limpiar búsqueda</button></div>`;
}

export const esqueleto = () => `
  <p class="solo-lectores" role="status">Cargando catálogo</p>
  <div class="categorias" aria-hidden="true">${Array.from({ length: 4 }, () => `<span class="cat cat-esqueleto"></span>`).join("")}</div>
  <section class="grid" aria-hidden="true">${Array.from({ length: 8 }, () => `
    <div class="producto esqueleto"><div class="foto"></div><div class="linea"></div><div class="linea corta"></div></div>`).join("")}</section>`;
