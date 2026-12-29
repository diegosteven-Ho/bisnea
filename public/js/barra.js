import { ICONO_CATALOGO, ICONO_VENTAS, ICONO_BILLETERA, ICONO_PDF } from "./iconos.js";

// Barra inferior del vendedor: cambia entre sus cuatro pantallas.

const PESTAÑAS = [
  ["/", "Catálogo", ICONO_CATALOGO],
  ["/ventas", "Ventas", ICONO_VENTAS],
  ["/billetera", "Billetera", ICONO_BILLETERA],
  ["/pdf", "PDF", ICONO_PDF],
];

const barra = document.getElementById("barra");

/** Lugar de la pestaña en la barra; -1 si la ruta no está en ella. */
export const lugarEnBarra = (ruta) => PESTAÑAS.findIndex(([destino]) => destino === ruta);

export function mostrarBarra(ruta) {
  // Se pinta una sola vez: así la pastilla se desliza de una pestaña a otra.
  if (!barra.childElementCount) {
    barra.innerHTML = `<i class="pastilla" aria-hidden="true"></i>${PESTAÑAS.map(([destino, texto, icono]) =>
      `<a href="${destino}" data-link>${icono}<span>${texto}</span></a>`).join("")}`;
  }
  barra.style.setProperty("--lugar", lugarEnBarra(ruta));
  barra.querySelectorAll("a").forEach((a) => {
    if (a.getAttribute("href") === ruta) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  barra.hidden = false;
}

export function ocultarBarra() {
  barra.hidden = true;
}
