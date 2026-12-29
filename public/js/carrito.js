import { precioPublico } from "./ui.js";

// Venta en curso del vendedor: solo guarda ids y cantidades; los precios salen siempre del catálogo.

const CLAVE = "bisnea:carrito";
const EVENTO = "carrito:cambio";
export const MAX_CANTIDAD = 20;
export const MAX_LINEAS = 30;

const esLinea = (i) => typeof i?.id === "string" && Number.isInteger(i.cantidad) && i.cantidad >= 1 && i.cantidad <= MAX_CANTIDAD;

export function leerCarrito() {
  try {
    const items = JSON.parse(localStorage.getItem(CLAVE) || "[]");
    return Array.isArray(items) ? items.filter(esLinea).slice(0, MAX_LINEAS) : [];
  } catch {
    // Contenido dañado: se empieza con el carrito vacío.
    return [];
  }
}

function guardar(items) {
  localStorage.setItem(CLAVE, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: items }));
}

/** Suma unidades. Devuelve false si el carrito ya no admite otro producto. */
export function agregar(id, cantidad = 1) {
  const items = leerCarrito();
  const actual = items.find((i) => i.id === id);
  if (actual) {
    cambiarCantidad(id, actual.cantidad + cantidad);
    return true;
  }
  if (items.length >= MAX_LINEAS) return false;
  guardar([...items, { id, cantidad: Math.min(MAX_CANTIDAD, Math.max(1, cantidad)) }]);
  return true;
}

export function cambiarCantidad(id, cantidad) {
  if (cantidad < 1) return quitar(id);
  const nueva = Math.min(MAX_CANTIDAD, cantidad);
  guardar(leerCarrito().map((i) => (i.id === id ? { ...i, cantidad: nueva } : i)));
}

export function quitar(id) {
  guardar(leerCarrito().filter((i) => i.id !== id));
}

export function vaciar() {
  guardar([]);
}

export const contarUnidades = (items) => items.reduce((suma, i) => suma + i.cantidad, 0);

/** Une el carrito con el catálogo; omite productos que ya no están disponibles. */
export function detallar(items, productos) {
  return items.flatMap(({ id, cantidad }) => {
    const producto = productos.find((p) => p.id === id);
    return producto ? [{ producto, cantidad, subtotal: precioPublico(producto) * cantidad }] : [];
  });
}

/** Lo que gana el vendedor si se concreta la venta. */
export const ganancia = (lineas) => lineas.reduce((suma, l) => suma + Number(l.producto.comision) * l.cantidad, 0);

export const total = (lineas) => lineas.reduce((suma, l) => suma + l.subtotal, 0);
