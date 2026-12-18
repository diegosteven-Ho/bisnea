// Confeti del tablero del vendedor. La tienda del cliente no usa animaciones de entrada.

const SIN_MOVIMIENTO = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const COLORES_CONFETI = ["#6346e0", "#16161a", "#8d8c93", "#cfcfcb"];
const PIEZAS_CONFETI = 22;

/** Pequeña explosión de confeti desde un elemento (al crear una guía o vender). */
export function celebrar(el) {
  if (SIN_MOVIMIENTO || !el) return;
  const r = el.getBoundingClientRect();
  for (let i = 0; i < PIEZAS_CONFETI; i += 1) {
    const pieza = document.createElement("span");
    pieza.className = "confeti";
    pieza.style.left = `${r.left + r.width / 2}px`;
    pieza.style.top = `${r.top + r.height / 2}px`;
    pieza.style.background = COLORES_CONFETI[i % COLORES_CONFETI.length];
    document.body.appendChild(pieza);
    const angulo = (Math.PI * 2 * i) / PIEZAS_CONFETI + Math.random() * 0.4;
    const distancia = 70 + Math.random() * 90;
    const dx = Math.cos(angulo) * distancia;
    const dy = Math.sin(angulo) * distancia - 60;
    pieza.animate([
      { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
      { transform: `translate(${dx}px, ${dy + 120}px) rotate(${Math.random() * 540}deg)`, opacity: 0 },
    ], { duration: 900, easing: "cubic-bezier(.2,.8,.3,1)" }).finished.then(() => pieza.remove());
  }
}
