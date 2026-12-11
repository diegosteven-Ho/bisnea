// Animaciones de Bisnea: aparición al hacer scroll, contadores y chat en secuencia.
// Sin librerías; respeta "reducir movimiento" del sistema.

const SIN_MOVIMIENTO = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const PASO_STAGGER_MS = 70;
const MAX_STAGGER_MS = 560;
const DURACION_CONTADOR_MS = 1400;

let observador = null;

function alEntrar(entradas) {
  entradas.forEach((entrada) => {
    if (!entrada.isIntersecting) return;
    const el = entrada.target;
    el.classList.add("visible");
    if (el.dataset.contar !== undefined) contar(el);
    observador.unobserve(el);
  });
}

/** Marca los elementos de `raiz` para que aparezcan al entrar en pantalla. */
export function animarEntrada(raiz) {
  const selector = ".card, .hero, .tienda-head, [data-reveal], [data-contar]";
  const elementos = [...raiz.querySelectorAll(selector)].filter((el) => !el.classList.contains("visible") && !el.closest(".tablero"));
  if (SIN_MOVIMIENTO || !("IntersectionObserver" in window)) {
    elementos.forEach((el) => { el.classList.add("visible"); if (el.dataset.contar !== undefined) contar(el); });
    return;
  }
  observador ??= new IntersectionObserver(alEntrar, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
  // Escalonado por grupo de hermanos, como en las grillas.
  elementos.forEach((el) => {
    const indice = [...el.parentElement.children].indexOf(el);
    el.style.setProperty("--delay", `${Math.min(indice * PASO_STAGGER_MS, MAX_STAGGER_MS)}ms`);
    el.classList.add("reveal");
    observador.observe(el);
  });
}

function contar(el) {
  const meta = Number(el.dataset.contar);
  const prefijo = el.dataset.prefijo || "";
  if (SIN_MOVIMIENTO) { el.textContent = `${prefijo}${meta}`; return; }
  const inicio = performance.now();
  const paso = (ahora) => {
    const t = Math.min(1, (ahora - inicio) / DURACION_CONTADOR_MS);
    const suave = 1 - Math.pow(1 - t, 3);
    el.textContent = `${prefijo}${Math.round(meta * suave)}`;
    if (t < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

function burbuja({ lado, texto }) {
  const b = document.createElement("div");
  b.className = `burbuja ${lado}`;
  b.textContent = texto;
  return b;
}

/** Muestra los mensajes del chat uno por uno y repite. Devuelve una función para detenerlo. */
export function chatEnSecuencia(contenedor, mensajes, pausaMs = 1300) {
  if (SIN_MOVIMIENTO) {
    mensajes.forEach((m) => contenedor.appendChild(burbuja(m)));
    return () => {};
  }
  let indice = 0;
  let timer;
  const siguiente = () => {
    if (indice >= mensajes.length) {
      timer = setTimeout(() => { contenedor.replaceChildren(); indice = 0; siguiente(); }, pausaMs * 2.5);
      return;
    }
    contenedor.appendChild(burbuja(mensajes[indice]));
    indice += 1;
    timer = setTimeout(siguiente, pausaMs);
  };
  siguiente();
  return () => clearTimeout(timer);
}

const COLORES_CONFETI = ["#7c5cf5", "#f07a45", "#30d158", "#ffd60a", "#a58bff"];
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
    ], { duration: 900 + Math.random() * 400, easing: "cubic-bezier(.2,.8,.3,1)" }).finished.then(() => pieza.remove());
  }
}
