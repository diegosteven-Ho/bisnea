import { saltito } from "./indicadores.js";
import { ICONO_CATALOGO, ICONO_VENTAS, ICONO_BILLETERA, ICONO_PERFIL, ICONO_VENDER } from "./iconos.js";
import { leerCarrito, contarUnidades } from "./carrito.js";

// Barra inferior del vendedor: cambia entre sus cuatro pantallas y, al centro, abre la venta en curso.

const PESTAÑAS = [
  ["/", "Catálogo", ICONO_CATALOGO],
  ["/ventas", "Ventas", ICONO_VENTAS],
  ["/billetera", "Billetera", ICONO_BILLETERA],
  ["/perfil", "Perfil", ICONO_PERFIL],
];

// El botón Vender ocupa la columna del centro, entre la segunda y la tercera pestaña.
const ANTES_DE_VENDER = 2;

const barra = document.getElementById("barra");

/** Lugar de la pestaña en la barra; -1 si la ruta no está en ella. */
export const lugarEnBarra = (ruta) => PESTAÑAS.findIndex(([destino]) => destino === ruta);

const enlace = ([destino, texto, icono]) => `<a href="${destino}" data-link>${icono}<span>${texto}</span></a>`;

function pintarCuenta() {
  const boton = barra.querySelector("[data-vender]");
  if (!boton) return;
  const unidades = contarUnidades(leerCarrito());
  const cuenta = boton.querySelector(".carrito-cuenta");
  const cambio = cuenta.textContent !== String(unidades);
  cuenta.textContent = unidades;
  cuenta.hidden = !unidades;
  if (cambio && unidades) saltito(cuenta);
  boton.setAttribute("aria-label", `Vender, ${unidades} ${unidades === 1 ? "producto" : "productos"}`);
}
window.addEventListener("carrito:cambio", pintarCuenta);

export function mostrarBarra(ruta) {
  // Se pinta una sola vez: así la pastilla se desliza de una pestaña a otra.
  if (!barra.childElementCount) {
    barra.innerHTML = `<i class="pastilla" aria-hidden="true"></i>${PESTAÑAS.slice(0, ANTES_DE_VENDER).map(enlace).join("")}
      <button type="button" class="vender" data-vender>${ICONO_VENDER}<span>Vender</span><span class="carrito-cuenta" aria-hidden="true" hidden></span></button>
      ${PESTAÑAS.slice(ANTES_DE_VENDER).map(enlace).join("")}`;
    pintarCuenta();
  }
  const lugar = lugarEnBarra(ruta);
  barra.style.setProperty("--lugar", lugar);
  barra.style.setProperty("--pasa-vender", lugar < ANTES_DE_VENDER ? 0 : 1);
  barra.querySelectorAll("a").forEach((a) => {
    if (a.getAttribute("href") === ruta) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  barra.hidden = false;
}

export function ocultarBarra() {
  barra.hidden = true;
}
