// Botón "deslizar para agregar". También funciona con un toque, Enter o Espacio.

const AVANCE_PARA_ACTIVAR = 0.6;
const MOVIMIENTO_MINIMO = 6;
const DURACION_LISTO_MS = 1400;

export const botonDeslizar = (icono) => `
  <button type="button" class="deslizar" id="agregar-ficha">
    <span class="deslizar-perilla" aria-hidden="true">${icono}</span>
    <span class="deslizar-flechas" aria-hidden="true"><i></i><i></i><i></i></span>
    <span class="deslizar-texto">Agregar al carrito</span>
  </button>`;

/** `alActivar` devuelve true si se agregó. */
export function activarDeslizar(boton, alActivar) {
  const perilla = boton.querySelector(".deslizar-perilla");
  const texto = boton.querySelector(".deslizar-texto");
  const original = texto.textContent;
  let inicio = null;
  let arrastro = false;
  let reloj;

  const recorrido = () => boton.clientWidth - perilla.offsetWidth - perilla.offsetLeft * 2;
  const mover = (x) => boton.style.setProperty("--avance", `${x}px`);
  const reiniciar = () => { boton.classList.remove("listo"); texto.textContent = original; mover(0); };
  const activar = () => {
    if (!alActivar()) return mover(0);
    clearTimeout(reloj);
    boton.classList.add("listo");
    texto.textContent = "Agregado";
    mover(recorrido());
    reloj = setTimeout(reiniciar, DURACION_LISTO_MS);
  };

  boton.addEventListener("pointerdown", (e) => {
    if (boton.classList.contains("listo")) return;
    inicio = e.clientX;
    arrastro = false;
    boton.setPointerCapture(e.pointerId);
  });
  boton.addEventListener("pointermove", (e) => {
    if (inicio === null) return;
    const x = Math.min(recorrido(), Math.max(0, e.clientX - inicio));
    if (!arrastro && Math.abs(e.clientX - inicio) < MOVIMIENTO_MINIMO) return;
    arrastro = true;
    boton.classList.add("arrastrando");
    mover(x);
  });
  const soltar = (e) => {
    if (inicio === null) return;
    const avance = (e.clientX - inicio) / recorrido();
    inicio = null;
    boton.classList.remove("arrastrando");
    if (!arrastro) return; // un toque simple lo atiende "click"
    if (e.type === "pointerup" && avance >= AVANCE_PARA_ACTIVAR) activar();
    else mover(0);
  };
  boton.addEventListener("pointerup", soltar);
  boton.addEventListener("pointercancel", soltar);
  boton.addEventListener("click", () => {
    if (arrastro) { arrastro = false; return; }
    if (!boton.classList.contains("listo")) activar();
  });
}
