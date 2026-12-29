import { SIN_MOVIMIENTO } from "./transiciones.js";

// Iconos que explican qué está pasando: un anillo y un punto que se mueven según el momento.
// Solo aparecen cuando la app de verdad espera, envía o busca algo.

const svg = (clase, dibujo, caja = "0 0 48 48") => `<svg class="ind ${clase}" viewBox="${caja}" aria-hidden="true">${dibujo}</svg>`;

const PENSANDO = svg("ind-pensando", `<circle class="anillo" cx="24" cy="24" r="15"/><circle class="punto" cx="24" cy="24" r="5"/>`);
const ENVIANDO = svg("ind-enviando", `<circle class="anillo tenue" cx="12" cy="12" r="8"/><circle class="anillo" cx="40" cy="12" r="8"/><circle class="punto" cx="12" cy="12" r="3.500"/>`, "0 0 52 24");
const AVANCE = svg("ind-avance", `<circle class="anillo tenue" cx="24" cy="24" r="17"/><circle class="anillo lleno" cx="24" cy="24" r="17" pathLength="1"/><circle class="punto" cx="24" cy="24" r="5"/>`);
const LISTO = svg("ind-listo", `<circle class="anillo" cx="24" cy="24" r="17"/><path class="trazo" d="M16 24.500l5.500 5.500L32 18.500" pathLength="1"/>`);

const COLUMNAS = [8, 22, 36, 50, 64];
const FILAS = [8, 22, 36];
/** Un anillo recorre los puntos y se queda en el centro: buscamos y no apareció. */
export const ICONO_BUSCANDO = svg("ind-grande ind-buscando", `${FILAS.flatMap((y) => COLUMNAS.map((x) => `<circle class="punto tenue" cx="${x}" cy="${y}" r="2"/>`)).join("")}
  <g class="lupa"><circle class="fondo" cx="36" cy="22" r="9"/><circle class="anillo" cx="36" cy="22" r="8"/><circle class="punto" cx="36" cy="22" r="3"/></g>`, "0 0 72 44");
/** El punto cae dentro del anillo: aquí va a llegar algo. */
export const ICONO_ESPERANDO = svg("ind-grande ind-esperando", `<circle class="anillo" cx="24" cy="32" r="12"/><circle class="punto" cx="24" cy="32" r="4.500"/>`);

export const pantallaCargando = (texto) => `<div class="vacio cargando" role="status">${PENSANDO}<p>${texto}</p></div>`;
export const cargandoEnBoton = (texto) => `${PENSANDO}<span>${texto}</span>`;

// Si la respuesta llega antes, el botón no cambia: así no parpadea.
const ESPERA_PARA_MOSTRAR_MS = 220;
const LISTO_MS = 1500;

/** Desactiva el botón y, si tarda, muestra que está enviando. Devuelve la función que lo deja como estaba. */
export function ocupar(boton, texto) {
  const original = boton.innerHTML;
  boton.disabled = true;
  const espera = setTimeout(() => {
    boton.classList.add("ocupado");
    boton.innerHTML = `${ENVIANDO}<span>${texto}</span>`;
  }, ESPERA_PARA_MOSTRAR_MS);
  return () => {
    clearTimeout(espera);
    boton.classList.remove("ocupado");
    boton.innerHTML = original;
    boton.disabled = false;
  };
}

/** Botón con avance real: `avanzar(0..1)` llena el anillo; `terminar(bien)` muestra la palomita y vuelve al texto. */
export function mostrarAvance(boton, texto) {
  const original = boton.innerHTML;
  boton.style.minWidth = `${boton.offsetWidth}px`;
  boton.disabled = true;
  boton.classList.add("ocupado");
  boton.innerHTML = `${AVANCE}<span>${texto}</span>`;
  const restaurar = () => {
    boton.classList.remove("ocupado");
    boton.innerHTML = original;
  };
  return {
    avanzar: (parte) => boton.style.setProperty("--avance", parte),
    terminar: (bien) => {
      boton.disabled = false;
      boton.style.removeProperty("--avance");
      if (!bien) return restaurar();
      boton.innerHTML = `${LISTO}<span>Listo</span>`;
      setTimeout(() => { if (!boton.disabled) restaurar(); }, LISTO_MS);
    },
  };
}

const GIRO_MS = 380;
const enPantalla = new WeakMap(); // elemento → { texto, turno }

/** Cambia un monto haciendo girar solo los dígitos distintos: hacia arriba si sube, hacia abajo si baja. */
export function rodarMonto(el, nuevo, anterior = enPantalla.get(el)?.texto ?? el.textContent) {
  const turno = (enPantalla.get(el)?.turno ?? 0) + 1;
  enPantalla.set(el, { texto: nuevo, turno });
  if (SIN_MOVIMIENTO || !anterior || anterior === nuevo) {
    if (anterior === nuevo && el.childElementCount) return; // sigue girando hacia ese mismo monto
    el.textContent = nuevo;
    return;
  }
  const numero = (texto) => Number(texto.replace(/[^\d.]/g, ""));
  const lado = numero(nuevo) > numero(anterior) ? 1 : -1;
  const viejos = anterior.padStart(nuevo.length).slice(-nuevo.length);
  const cifras = [...nuevo].map((cifra, i) => {
    const caja = document.createElement("span");
    caja.className = "cifra";
    caja.textContent = cifra;
    return { caja, cifra, vieja: viejos[i] };
  });
  const lector = Object.assign(document.createElement("span"), { className: "solo-lectores", textContent: nuevo });
  const visual = document.createElement("span");
  visual.setAttribute("aria-hidden", "true");
  visual.append(...cifras.map(({ caja }) => caja));
  el.replaceChildren(lector, visual);
  const opciones = { duration: GIRO_MS, easing: "cubic-bezier(.3, 1.15, .5, 1)" };
  cifras.filter(({ cifra, vieja }) => cifra !== vieja).forEach(({ caja, cifra, vieja }) => {
    const entra = Object.assign(document.createElement("span"), { className: "cifra-entra", textContent: cifra });
    const sale = Object.assign(document.createElement("span"), { className: "cifra-sale", textContent: vieja });
    caja.replaceChildren(entra, sale);
    entra.animate([{ transform: `translateY(${100 * lado}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], opciones);
    sale.animate([{ transform: "none", opacity: 1 }, { transform: `translateY(${-100 * lado}%)`, opacity: 0 }], { ...opciones, fill: "forwards" });
  });
  setTimeout(() => { if (enPantalla.get(el).turno === turno) el.textContent = nuevo; }, GIRO_MS);
}

/** Saltito del contador cuando cambia. */
export function saltito(el) {
  if (!SIN_MOVIMIENTO) el.animate([{ transform: "scale(1)" }, { transform: "scale(1.3)" }, { transform: "scale(1)" }], { duration: 320, easing: "ease-out" });
}
