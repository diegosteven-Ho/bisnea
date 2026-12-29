import { esc, dinero, fotoProducto, precioPublico } from "./ui.js";
import { archivoDe, variantesDe } from "./variantes.js";

// Portada del catálogo: un afiche con el producto destacado de la categoría y las categorías con su foto.

// Archivo de la foto que representa a cada categoría. Si ese producto ya no está activo, se usa otro.
const ELEGIDOS = {
  Zapatos: { afiche: "zg-085", miniatura: "zg-074" },
  Gorras: { afiche: "zg-137", miniatura: "zg-186" },
  "Ropa deportiva": { afiche: "active-top", miniatura: "active-camiseta" },
  Hogar: { afiche: "hogar-freidora", miniatura: "hogar-licuadora" },
};

function elegido(productos, grupo, lugar) {
  const delGrupo = productos.filter((p) => p.grupo === grupo);
  return delGrupo.find((p) => archivoDe(p) === ELEGIDOS[grupo]?.[lugar]) ?? delGrupo[0];
}

/** Afiche: la palabra gigante va detrás del producto. Tocarlo abre su ficha. */
export function afiche(productos, grupo) {
  const producto = elegido(productos, grupo, "afiche");
  if (!producto) return "";
  const palabra = grupo.split(" ")[0];
  return `<button type="button" class="afiche" style="--letras:${palabra.length}" data-producto="${esc(producto.id)}" aria-haspopup="dialog"
      aria-label="Destacado: ${esc(producto.nombre)}, ${dinero(precioPublico(producto))}">
    <span class="afiche-palabra" aria-hidden="true">${esc(palabra)}</span>
    <span class="afiche-foto">${fotoProducto(producto, "").replace('loading="lazy"', 'fetchpriority="high"')}</span>
    <span class="afiche-pie"><span><small>Destacado</small><strong>${esc(variantesDe(producto, productos)?.nombre ?? producto.nombre)}</strong></span>
      <span class="afiche-ver">Ver · ${dinero(precioPublico(producto))}</span></span>
  </button>`;
}

/** Categorías con foto: la elegida lleva el borde morado. */
export const categorias = (lista, productos, actual) => `<nav class="secciones" aria-label="Categorías">${lista.map(({ grupo }) => `
  <button type="button" class="seccion" data-grupo="${esc(grupo)}" aria-pressed="${grupo === actual}">
    <span class="seccion-foto">${fotoProducto(elegido(productos, grupo, "miniatura"), "")}</span>
    <span class="seccion-nombre">${esc(grupo)}</span>
  </button>`).join("")}</nav>`;

export const esqueletoPortada = (cantidad) => `
  <div class="afiche afiche-esqueleto" aria-hidden="true"></div>
  <div class="secciones" aria-hidden="true">${Array.from({ length: cantidad }, () => `<span class="seccion"><span class="seccion-foto"></span></span>`).join("")}</div>`;
