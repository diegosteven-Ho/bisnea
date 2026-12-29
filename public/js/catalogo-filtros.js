import { precioPublico } from "./ui.js";

// Búsqueda, categorías y orden del catálogo. Son funciones puras: nunca modifican el arreglo recibido.

export const ORDENES = [
  { clave: "relevancia", texto: "Relevancia" },
  { clave: "menor", texto: "Menor precio" },
  { clave: "mayor", texto: "Mayor precio" },
];
// Zapatos y Gorras van juntos; cualquier categoría nueva queda al final.
const ORDEN_CATEGORIAS = ["Zapatos", "Gorras", "Ropa deportiva", "Hogar"];

export const normalizar = (texto) =>
  String(texto ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

const posicion = (grupo) => {
  const i = ORDEN_CATEGORIAS.indexOf(grupo);
  return i === -1 ? ORDEN_CATEGORIAS.length : i;
};

/** Categorías con su cantidad, en el orden de la tienda. */
export function agruparCategorias(productos) {
  const nombres = [...new Set(productos.map((p) => p.grupo))].sort((a, b) => posicion(a) - posicion(b) || a.localeCompare(b));
  return nombres.map((grupo) => {
    const lista = productos.filter((p) => p.grupo === grupo);
    return { grupo, cantidad: lista.length };
  });
}

/** Productos de la categoría. Al buscar se revisa todo el catálogo: nombres con todas las palabras, sin tildes ni mayúsculas. */
export function filtrarProductos(productos, { grupo, busqueda = "" }) {
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  if (!palabras.length) return productos.filter((p) => p.grupo === grupo);
  return productos.filter((p) => {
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
