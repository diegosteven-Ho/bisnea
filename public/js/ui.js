// Utilidades de interfaz compartidas.

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function esc(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

export function dinero(valor) {
  return `$${Number(valor).toFixed(2)}`;
}

// Precio único del catálogo: lo que paga el cliente, venga o no con un vendedor.
export function precioPublico(producto) {
  return Number(producto.precio_base) + Number(producto.comision);
}

let toastTimer;
export function toast(mensaje, tipo = "ok") {
  const el = document.getElementById("toast");
  el.textContent = mensaje;
  el.className = `show ${tipo === "error" ? "error" : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = ""), 3500);
}

export function ocultarToast() {
  clearTimeout(toastTimer);
  document.getElementById("toast").className = "";
}

export function mensajeError(error) {
  const texto = error?.message || String(error);
  if (texto.includes("duplicate key") && texto.includes("slug")) return "Ese código ya está en uso, probá otro.";
  if (texto.includes("Invalid login credentials")) return "Correo o contraseña incorrectos.";
  if (texto.includes("User already registered")) return "Ese correo ya tiene cuenta, entrá con tu contraseña.";
  if (texto.includes("check constraint")) return "Revisá los datos: algún campo no tiene el formato correcto.";
  return texto;
}

/** Ruta de la versión sin fondo de una foto del catálogo. */
export const rutaRecorte = (url) => url.replace(/^\/img\/(?:zg|productos)\/(.+)\.\w+$/, "/img/recortes/$1.webp");

// `alt` vacío cuando el nombre ya está escrito al lado.
export function fotoProducto(p, alt = p.nombre) {
  if (p.imagen_url) {
    // Versión sin fondo; si no existe para ese producto, queda la foto original.
    const original = esc(p.imagen_url);
    const recorte = rutaRecorte(original);
    return `<img src="${recorte}" alt="${esc(alt)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${original}'">`;
  }
  return `<span class="sin-foto" aria-hidden="true"></span>`;
}

export function soloDigitos(valor) {
  return String(valor || "").replace(/\D/g, "");
}

// Agrega el código de El Salvador (503) si el número tiene 8 dígitos.
export function whatsappInternacional(valor) {
  const d = soloDigitos(valor);
  return d.length === 8 ? `503${d}` : d;
}

export function slugify(texto) {
  return String(texto || "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);
}
