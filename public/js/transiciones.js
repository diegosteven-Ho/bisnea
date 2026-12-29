import { dinero } from "./ui.js";

// Movimiento de la app: pantallas que se deslizan, tarjetas que se despliegan y montos que suben.
// Solo se animan transform y opacity, para que vaya fluido en el teléfono.

export const SIN_MOVIMIENTO = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const CURVA = "cubic-bezier(.32, .72, 0, 1)";
const REBOTE = "cubic-bezier(.3, 1.25, .5, 1)";
const DURACION_PANTALLA_MS = 460;
const DURACION_TARJETA_MS = 560;
const DURACION_MONTO_MS = 750;
const PAUSA_ENTRE_TARJETAS_MS = 28;
const MAX_TARJETAS = 14;
// Qué tan juntas empiezan las tarjetas: 1 es una encima de otra.
const JUNTAS = 0.6;
const ANCHO_ESCRITORIO = 641;
const DESPLAZAMIENTO_ESCRITORIO_PX = 90;

/** Cambia `anterior` por `nueva` empujándola hacia el lado de la pestaña elegida (1 derecha, -1 izquierda). */
export function deslizarPantalla(contenedor, anterior, nueva, direccion) {
  if (SIN_MOVIMIENTO || !anterior || !direccion) {
    contenedor.replaceChildren(nueva);
    window.scrollTo(0, 0);
    return;
  }
  const { top, left, width } = anterior.getBoundingClientRect();
  // La pantalla que sale queda quieta donde estaba, aunque el scroll vuelva arriba.
  Object.assign(anterior.style, { position: "fixed", top: `${top}px`, left: `${left}px`, width: `${width}px`, pointerEvents: "none" });
  anterior.inert = true;
  contenedor.replaceChildren(anterior, nueva);
  contenedor.classList.add("deslizando");
  window.scrollTo(0, 0);

  const escritorio = window.innerWidth >= ANCHO_ESCRITORIO;
  const paso = (escritorio ? DESPLAZAMIENTO_ESCRITORIO_PX : window.innerWidth) * direccion;
  const opacidad = escritorio ? 0 : 1;
  const opciones = { duration: DURACION_PANTALLA_MS, easing: CURVA, fill: "backwards" };
  anterior.animate([{ transform: "none", opacity: 1 }, { transform: `translateX(${-paso}px)`, opacity: opacidad }], { ...opciones, fill: "both" });
  nueva.animate([{ transform: `translateX(${paso}px)`, opacity: opacidad }, { transform: "none", opacity: 1 }], opciones)
    .finished.catch(() => {}).then(() => { // se cancela si se cambia de pestaña a mitad del movimiento
      anterior.remove();
      if (nueva.isConnected && contenedor.children.length === 1) contenedor.classList.remove("deslizando");
    });
}

/** Las tarjetas salen de un montón, desde la primera, hasta su lugar. */
export function desplegar(tarjetas) {
  if (SIN_MOVIMIENTO) return;
  const visibles = [...tarjetas].slice(0, MAX_TARJETAS)
    .map((el) => ({ el, r: el.getBoundingClientRect() })).filter(({ r }) => r.width && r.top < window.innerHeight);
  if (!visibles.length) return;
  const origen = visibles[0].r;
  visibles.forEach(({ el, r }, i) => {
    const x = (origen.left - r.left) * JUNTAS;
    const y = (origen.top - r.top) * JUNTAS;
    el.animate([{ transform: `translate(${x}px, ${y}px) scale(.92)`, opacity: 0 }, { opacity: 1, offset: 0.45 }, { transform: "none", opacity: 1 }],
      { duration: DURACION_TARJETA_MS, delay: i * PAUSA_ENTRE_TARJETAS_MS, easing: REBOTE, fill: "backwards" });
  });
}

/** El monto sube desde cero hasta `data-contar`. */
function contar(el) {
  const final = Number(el.dataset.contar);
  if (!final) return;
  let inicio = null;
  let terminado = false;
  const cuadro = (ahora) => {
    if (terminado) return;
    inicio ??= ahora;
    const avance = Math.min(1, (ahora - inicio) / DURACION_MONTO_MS);
    el.textContent = dinero(final * (1 - (1 - avance) ** 4));
    requestAnimationFrame(cuadro);
  };
  requestAnimationFrame(cuadro);
  // El monto real queda puesto a tiempo aunque el teléfono se salte cuadros.
  setTimeout(() => { terminado = true; el.textContent = dinero(final); }, DURACION_MONTO_MS);
}

/** Entrada del contenido de una pantalla recién mostrada. */
export function animarEntrada(vista) {
  if (SIN_MOVIMIENTO) return;
  desplegar(vista.querySelectorAll(".producto:not(.esqueleto), .venta, .movimientos li"));
  contarMontos(vista);
}

/** Hace subir desde cero los montos marcados con `data-contar`. */
export function contarMontos(vista) {
  if (!SIN_MOVIMIENTO) vista.querySelectorAll("[data-contar]").forEach(contar);
}

/** Paso siguiente (1) o anterior (-1) dentro de una misma hoja. */
export function deslizarPaso(contenedor, direccion) {
  if (SIN_MOVIMIENTO) return;
  contenedor.animate([{ transform: `translateX(${60 * direccion}px)`, opacity: 0 }, { transform: "none", opacity: 1 }],
    { duration: 380, easing: CURVA });
}

/** Una foto nueva entra suave en cuanto termina de cargar. */
export function aparecer(foto) {
  if (SIN_MOVIMIENTO || !(foto instanceof HTMLImageElement)) return;
  const entrar = () => foto.animate([{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: CURVA });
  if (foto.complete) entrar();
  else foto.addEventListener("load", entrar, { once: true });
}

/** Cambia el afiche de la portada: la palabra sube y el producto entra desde la derecha. */
export function cambiarAfiche(contenedor, html) {
  contenedor.innerHTML = html;
  if (SIN_MOVIMIENTO) return;
  contenedor.querySelector(".afiche-palabra")?.animate([{ transform: "translateY(35%)", opacity: 0 }, { transform: "none", opacity: 1 }],
    { duration: 420, easing: CURVA });
  contenedor.querySelector(".afiche-foto")?.animate([{ transform: "translateX(45%)", opacity: 0 }, { transform: "none", opacity: 1 }],
    { duration: 620, easing: REBOTE });
}
