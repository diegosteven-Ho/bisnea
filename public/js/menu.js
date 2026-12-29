import { ICONO_MENU } from "./iconos.js";

// Menú de tres puntos. El contenido se arma al abrirlo, así siempre refleja el estado actual.

/** Devuelve la función para desmontarlo. `alElegir` recibe el botón tocado; los enlaces navegan solos. */
export function montarMenu(contenedor, { contenido, alElegir }) {
  contenedor.innerHTML = `<div class="menu">
    <button type="button" class="boton-redondo" data-abrir-menu aria-label="Más opciones" aria-expanded="false" aria-controls="menu-hoja">${ICONO_MENU}</button>
    <div class="menu-hoja" id="menu-hoja" hidden></div></div>`;
  const boton = contenedor.querySelector("[data-abrir-menu]");
  const hoja = contenedor.querySelector(".menu-hoja");
  const mostrar = (abierto) => {
    if (abierto) hoja.innerHTML = contenido();
    hoja.hidden = !abierto;
    boton.setAttribute("aria-expanded", String(abierto));
  };
  const alClick = (e) => {
    if (e.target.closest("[data-abrir-menu]") === boton) return mostrar(hoja.hidden);
    if (hoja.hidden) return;
    const opcion = hoja.contains(e.target) ? e.target.closest("button, a") : null;
    if (!opcion && hoja.contains(e.target)) return;
    mostrar(false);
    if (opcion?.matches("button")) { boton.focus(); alElegir(opcion); }
  };
  const alTeclear = (e) => { if (e.key === "Escape" && !hoja.hidden) { mostrar(false); boton.focus(); } };
  document.addEventListener("click", alClick);
  document.addEventListener("keydown", alTeclear);
  return () => {
    document.removeEventListener("click", alClick);
    document.removeEventListener("keydown", alTeclear);
    contenedor.innerHTML = "";
  };
}
