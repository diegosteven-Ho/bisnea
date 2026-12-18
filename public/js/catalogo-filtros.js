import { precioPublico } from "./ui.js";

// Búsqueda, categorías y orden del catálogo. Son funciones puras: nunca modifican el arreglo recibido.

export const TODOS = "Todos";
export const ORDENES = [
  { clave: "relevancia", texto: "Relevancia" },
  { clave: "menor", texto: "Menor precio" },
  { clave: "mayor", texto: "Mayor precio" },
];
// Zapatos y Gorras van juntos; cualquier categoría nueva queda al final.
const ORDEN_CATEGORIAS = ["Zapatos", "Gorras", "Activewear", "Hogar"];

export const normalizar = (texto) =>
  String(texto ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

const posicion = (grupo) => {
  const i = ORDEN_CATEGORIAS.indexOf(grupo);
  return i === -1 ? ORDEN_CATEGORIAS.length : i;
};

/** Categorías con su cantidad, empezando por "Todos". */
export function agruparCategorias(productos) {
  const nombres = [...new Set(productos.map((p) => p.grupo))].sort((a, b) => posicion(a) - posicion(b) || a.localeCompare(b));
  const categorias = nombres.map((grupo) => {
    const lista = productos.filter((p) => p.grupo === grupo);
    return { grupo, cantidad: lista.length };
  });
  return [{ grupo: TODOS, cantidad: productos.length }, ...categorias];
}

/** Productos de la categoría cuyo nombre contiene todas las palabras buscadas (sin tildes ni mayúsculas). */
export function filtrarProductos(productos, { grupo = TODOS, busqueda = "" } = {}) {
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  return productos.filter((p) => {
    if (grupo !== TODOS && p.grupo !== grupo) return false;
    const nombre = normalizar(p.nombre);
    return palabras.every((palabra) => nombre.includes(palabra));
  });
}

/** Copia ordenada; "relevancia" conserva el orden del catálogo. */
export function ordenarProductos(productos, orden = "relevancia") {
  if (orden === "menor") return [...productos].sort((a, b) => precioPublico(a) - precioPublico(b));
  if (orden === "mayor") return [...productos].sort((a, b) => precioPublico(b) - precioPublico(a));
  return [...productos];
}
