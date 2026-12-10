// Utilidades de interfaz compartidas.

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function esc(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

export function dinero(valor) {
  return `$${Number(valor).toFixed(2)}`;
}

let toastTimer;
export function toast(mensaje, tipo = "ok") {
  const el = document.getElementById("toast");
  el.textContent = mensaje;
  el.className = `show ${tipo === "error" ? "error" : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = ""), 3500);
}

export function mensajeError(error) {
  const texto = error?.message || String(error);
  if (texto.includes("duplicate key") && texto.includes("slug")) return "Ese link ya está en uso, probá otro.";
  if (texto.includes("Invalid login credentials")) return "Correo o contraseña incorrectos.";
  if (texto.includes("User already registered")) return "Ese correo ya tiene cuenta, entrá con tu contraseña.";
  if (texto.includes("check constraint")) return "Revisá los datos: algún campo no tiene el formato correcto.";
  return texto;
}

export function fotoProducto(p) {
  if (p.imagen_url) return `<img src="${esc(p.imagen_url)}" alt="${esc(p.nombre)}" loading="lazy">`;
  return `<span aria-hidden="true">${esc(p.emoji || "🛍️")}</span>`;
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
