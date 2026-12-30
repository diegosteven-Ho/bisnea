// Diálogo accesible: atrapa el foco, se cierra con Escape o tocando fuera y devuelve el foco a quien lo abrió.

import { ocultarToast } from "./ui.js";
import { SIN_MOVIMIENTO } from "./transiciones.js";
import { llenarHoja } from "./animaciones.js";

const FOCALIZABLES = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

// Igual que la animación de salida en glass.css.
const SALIDA_MS = 320;

let abiertos = 0;
/** El router no debe repintar la tienda mientras un diálogo se cierra con el botón Atrás. */
export const hayDialogoAbierto = () => abiertos > 0;

/** Con una hoja abierta, la pantalla de atrás se encoge un poco, como en iOS. */
function encogerFondo(encoger) {
  const main = document.querySelector("main");
  if (encoger) main.style.transformOrigin = `50% ${window.scrollY - main.offsetTop}px`;
  document.documentElement.classList.toggle("hoja-abierta", encoger);
}

/** `html` debe incluir un elemento [role="dialog"] con tabindex="-1". Con `desde`, la hoja se llena desde ese botón. */
export function abrirDialogo({ clase = "", html, alCerrar, desde = null }) {
  ocultarToast(); // un aviso anterior taparía el título de la hoja
  const origen = document.activeElement;
  const fondo = document.createElement("div");
  const conLiquido = Boolean(desde) && !SIN_MOVIMIENTO;
  fondo.className = `modal ${clase} ${conLiquido ? "con-liquido" : ""}`.trim();
  fondo.innerHTML = html;
  document.body.append(fondo);
  const desbordePrevio = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  const panel = fondo.querySelector('[role="dialog"]');
  const vaciar = conLiquido ? llenarHoja(panel, desde) : null;
  let abierto = true;
  let cerrando = false;
  // El botón Atrás del teléfono cierra la hoja: se agrega una entrada al historial mientras está abierta.
  history.pushState({ dialogo: true }, "");
  abiertos += 1;
  encogerFondo(true);

  const visibles = () => [...panel.querySelectorAll(FOCALIZABLES)].filter((el) => el.offsetParent !== null);
  function cerrar() {
    if (!abierto || cerrando) return;
    cerrando = true;
    if (history.state?.dialogo) history.back(); // termina en terminar(), al llegar popstate
    else terminar();
  }
  function terminar() {
    if (!abierto) return;
    abierto = false;
    window.removeEventListener("popstate", terminar);
    document.removeEventListener("keydown", alTeclear);
    setTimeout(() => { abiertos -= 1; });
    fondo.inert = true;
    fondo.classList.add("saliendo");
    const salida = vaciar ? vaciar() : SALIDA_MS;
    setTimeout(() => fondo.remove(), SIN_MOVIMIENTO ? 0 : salida);
    encogerFondo(false);
    document.body.style.overflow = desbordePrevio;
    if (origen?.isConnected) origen.focus();
    if (alCerrar) alCerrar();
  }
  function alTeclear(e) {
    if (e.key === "Escape") return cerrar();
    if (e.key !== "Tab") return;
    const lista = visibles();
    if (!lista.length) return e.preventDefault();
    const primero = lista[0];
    const ultimo = lista[lista.length - 1];
    const enPanel = document.activeElement === panel;
    if (e.shiftKey && (enPanel || document.activeElement === primero)) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    else if (!panel.contains(document.activeElement)) { e.preventDefault(); primero.focus(); }
  }
  fondo.addEventListener("click", (e) => {
    if (e.target === fondo || e.target.closest("[data-cerrar]")) cerrar();
  });
  document.addEventListener("keydown", alTeclear);
  window.addEventListener("popstate", terminar);
  panel.focus();
  return { fondo, panel, cerrar };
}
