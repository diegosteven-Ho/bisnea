import { esc } from "./ui.js";
import { SIN_MOVIMIENTO } from "./transiciones.js";

// Confirmación a pantalla completa: un círculo morado crece desde el botón y muestra el resultado.

const DURACION_CIRCULO_MS = 520;
const DURACION_SALIDA_MS = 320;
const VISIBLE_MS = 1950;

/** Se cierra sola o al tocarla. `alCubrir` corre cuando el color ya tapa la pantalla. */
export function confirmarEnGrande(origen, { monto, texto, alCubrir }) {
  const r = origen.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const radio = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const capa = document.createElement("div");
  capa.className = "confirmacion-total";
  capa.setAttribute("role", "status");
  capa.innerHTML = `<div><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" pathLength="1"/><path d="M15 24.500l6.500 6.500L33.500 18" pathLength="1"/></svg>
    <strong class="num">${esc(monto)}</strong><span>${esc(texto)}</span></div>`;
  document.body.append(capa);

  let cerrada = false;
  const cerrar = async () => {
    if (cerrada) return;
    cerrada = true;
    if (!SIN_MOVIMIENTO) await capa.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DURACION_SALIDA_MS, easing: "ease", fill: "forwards" }).finished;
    capa.remove();
  };
  setTimeout(cerrar, VISIBLE_MS);
  if (SIN_MOVIMIENTO) { capa.addEventListener("click", cerrar); alCubrir?.(); return; }
  capa.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${radio}px at ${x}px ${y}px)` }],
    { duration: DURACION_CIRCULO_MS, easing: "cubic-bezier(.5, 0, .2, 1)" });
  setTimeout(() => { capa.addEventListener("click", cerrar); alCubrir?.(); }, DURACION_CIRCULO_MS);
}
