import { esc, fotoProducto } from "./ui.js";
import { archivoDe } from "./variantes.js";

// Categorías del catálogo, cada una con la foto de uno de sus productos.

// Archivo de la foto que representa a cada categoría. Si ese producto ya no está activo, se usa el primero.
const MINIATURAS = { Zapatos: "zg-074", Gorras: "zg-186", "Ropa deportiva": "active-camiseta", Hogar: "hogar-licuadora" };

function representante(productos, grupo) {
  const delGrupo = productos.filter((p) => p.grupo === grupo);
  return delGrupo.find((p) => archivoDe(p) === MINIATURAS[grupo]) ?? delGrupo[0];
}

/** Categorías con foto: la elegida lleva el borde morado. */
export const categorias = (lista, productos, actual) => `<nav class="secciones" aria-label="Categorías">${lista.map(({ grupo }) => `
  <button type="button" class="seccion" data-grupo="${esc(grupo)}" aria-pressed="${grupo === actual}">
    <span class="seccion-foto">${fotoProducto(representante(productos, grupo), "")}</span>
    <span class="seccion-nombre">${esc(grupo)}</span>
  </button>`).join("")}</nav>`;

export const esqueletoCategorias = (cantidad) => `
  <div class="secciones" aria-hidden="true">${Array.from({ length: cantidad }, () => `<span class="seccion"><span class="seccion-foto"></span></span>`).join("")}</div>`;
