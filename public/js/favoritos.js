// Favoritos del vendedor: se guardan solo en este dispositivo. Un modelo con varios colores cuenta como uno.

const CLAVE = "bisnea:favoritos";

export const claveFavorito = (producto, modelo) => modelo?.nombre ?? producto.id;

export function leerFavoritos() {
  try {
    const guardados = JSON.parse(localStorage.getItem(CLAVE) ?? "[]");
    return new Set(Array.isArray(guardados) ? guardados : []);
  } catch (error) {
    console.error("No se pudieron leer los favoritos", error);
    return new Set();
  }
}

/** Agrega o quita. Devuelve la lista nueva; lanza un error si el navegador no deja guardar. */
export function alternarFavorito(clave) {
  const antes = leerFavoritos();
  const ahora = new Set(antes.has(clave) ? [...antes].filter((c) => c !== clave) : [...antes, clave]);
  localStorage.setItem(CLAVE, JSON.stringify([...ahora]));
  return ahora;
}
