// Líquido: unas gotas crecen desde el botón y desde los bordes, se unen y llenan el espacio.
// El contorno se calcula en una cuadrícula y se dibuja como una sola figura, sin filtros:
// los filtros SVG a pantalla completa se traban en iPhone.

import { SIN_MOVIMIENTO } from "./transiciones.js";

const CELDA_PX = 9;
const MAX_ESCALA = 2;
// Qué tan lejos empiezan a unirse dos gotas.
const UNION_PX = 46;
const MARGEN_FRAME_MS = 60;

// Gotas que entran por los bordes: lugar (en proporción al espacio), tamaño final y cuándo salen.
const GOTAS = [
  { x: -0.1, y: 0.5, tamaño: 0.75, sale: 0.14 },
  { x: 1.08, y: 0.72, tamaño: 0.6, sale: 0.22 },
  { x: 0.95, y: -0.06, tamaño: 0.62, sale: 0.2 },
];

const limitar = (n) => Math.min(1, Math.max(0, n));
const suavizar = (n) => n * n * (3 - 2 * n);

/** Une dos distancias con un cuello redondeado, como dos gotas que se tocan. */
function unir(a, b) {
  const h = Math.max(UNION_PX - Math.abs(a - b), 0) / UNION_PX;
  return Math.min(a, b) - h * h * UNION_PX * 0.25;
}

/** Centros y radios en el momento `t` (0 = solo el botón, 1 = todo lleno). */
function gotasEn(t, { ancho, alto, origen }) {
  if (t <= 0) return [];
  const diagonal = Math.hypot(ancho, alto);
  const lejos = Math.hypot(Math.max(origen.x, ancho - origen.x), Math.max(origen.y, alto - origen.y));
  const bordes = GOTAS.filter(({ sale }) => t > sale).map(({ x, y, tamaño, sale }) => (
    { x: x * ancho, y: y * alto, r: suavizar((t - sale) / (1 - sale)) * tamaño * diagonal }));
  // Primero el botón se hincha un poco y después se suelta.
  return [{ x: origen.x, y: origen.y, r: origen.r + (lejos + UNION_PX - origen.r) * t ** 2.2 }, ...bordes];
}

const distancia = (x, y, gotas) => gotas.reduce((d, g) => unir(d, Math.hypot(x - g.x, y - g.y) - g.r), Infinity);

/** Esquinas y cruces de una celda, en orden, para cerrar la figura. */
function trazarCelda(ctx, esquinas) {
  let empezado = false;
  const punto = (x, y) => {
    if (empezado) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
    empezado = true;
  };
  esquinas.forEach(([x, y, d], i) => {
    const [x2, y2, d2] = esquinas[(i + 1) % esquinas.length];
    if (d < 0) punto(x, y);
    if (d < 0 !== d2 < 0) { const k = d / (d - d2); punto(x + (x2 - x) * k, y + (y2 - y) * k); }
  });
  ctx.closePath();
}

function dibujarCapa(ctx, gotas, { ancho, alto, celda = CELDA_PX }) {
  const columnas = Math.ceil(ancho / celda);
  const filas = Math.ceil(alto / celda);
  const filaDe = (j) => Float32Array.from({ length: columnas + 1 }, (_, i) => distancia(i * celda, j * celda, gotas));
  ctx.beginPath();
  let arriba = filaDe(0);
  for (let j = 0; j < filas; j += 1) {
    const abajo = filaDe(j + 1);
    const y = j * celda;
    let desde = -1; // las celdas llenas seguidas se dibujan como un solo rectángulo
    for (let i = 0; i <= columnas; i += 1) {
      const x = i * celda;
      const dentro = i < columnas ? [arriba[i], arriba[i + 1], abajo[i + 1], abajo[i]].filter((d) => d < 0).length : 0;
      if (dentro === 4) { if (desde < 0) desde = i; continue; }
      if (desde >= 0) { ctx.rect(desde * celda, y, x - desde * celda, celda); desde = -1; }
      if (dentro) {
        trazarCelda(ctx, [[x, y, arriba[i]], [x + celda, y, arriba[i + 1]], [x + celda, y + celda, abajo[i + 1]], [x, y + celda, abajo[i]]]);
      }
    }
    arriba = abajo;
  }
  ctx.fill();
}

/** Centro y radio de `elemento` medidos dentro de `caja`; si queda afuera, se usa el borde más cercano. */
export function origenEn(elemento, caja) {
  const e = elemento.getBoundingClientRect();
  return {
    x: Math.min(caja.width, Math.max(0, e.left + e.width / 2 - caja.left)),
    y: Math.min(caja.height, Math.max(0, e.top + e.height / 2 - caja.top)),
    r: Math.min(e.width, e.height) / 2,
  };
}

/**
 * Prepara el líquido dentro de `contenedor`. `capas` va de atrás hacia adelante: { color, retraso (0 a 1) }.
 * `mover(hasta, ms)` llena (1) o vacía (0) desde donde esté y avisa al terminar.
 */
export function crearLiquido(contenedor, { ancho, alto, origen, capas }) {
  const lienzo = document.createElement("canvas");
  const escala = Math.min(MAX_ESCALA, window.devicePixelRatio || 1);
  lienzo.className = "liquido";
  lienzo.setAttribute("aria-hidden", "true");
  lienzo.width = Math.round(ancho * escala);
  lienzo.height = Math.round(alto * escala);
  contenedor.prepend(lienzo);
  const ctx = lienzo.getContext("2d");
  const medidas = { ancho, alto, origen };
  let actual = 0;
  let turno = 0;

  const dibujar = (t) => {
    actual = t;
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    ctx.clearRect(0, 0, ancho, alto);
    capas.forEach(({ color, retraso }) => {
      const avance = limitar((t - retraso) / (1 - retraso));
      ctx.fillStyle = color;
      if (avance >= 1) ctx.fillRect(0, 0, ancho, alto);
      else if (avance > 0) dibujarCapa(ctx, gotasEn(avance, medidas), medidas);
    });
  };

  const mover = (hasta, ms) => new Promise((listo) => {
    turno += 1;
    const miTurno = turno;
    const desde = actual;
    let inicio = null;
    const cuadro = (ahora) => {
      if (miTurno !== turno) return;
      inicio ??= ahora;
      const parte = limitar((ahora - inicio) / ms);
      dibujar(desde + (hasta - desde) * parte);
      if (parte < 1) requestAnimationFrame(cuadro);
    };
    requestAnimationFrame(cuadro);
    // Termina a tiempo aunque el teléfono se salte cuadros.
    setTimeout(() => {
      if (miTurno === turno) { turno += 1; dibujar(hasta); }
      listo();
    }, ms + MARGEN_FRAME_MS);
  });
  return { mover, quitar: () => { turno += 1; lienzo.remove(); } };
}

// Gota viva de la bienvenida: una gota grande con otras que le asoman por dentro, muy despacio.
const GOTA = { lado: 280, radio: 84, celda: 4, color: "#7055ec" };
const SATELITES = [
  { radio: 52, vuelta: 19000, cerca: 26, lejos: 48, pulso: 9000, inicio: 0.6 },
  { radio: 44, vuelta: -26000, cerca: 30, lejos: 56, pulso: 7000, inicio: 2.9 },
  { radio: 58, vuelta: 33000, cerca: 20, lejos: 40, pulso: 11000, inicio: 4.4 },
];

function gotasVivas(ms) {
  const centro = GOTA.lado / 2;
  const chicas = SATELITES.map(({ radio, vuelta, cerca, lejos, pulso, inicio }) => {
    const angulo = inicio + (ms / vuelta) * Math.PI * 2;
    const salida = (1 - Math.cos(inicio + (ms / pulso) * Math.PI * 2)) / 2;
    const largo = cerca + (lejos - cerca) * salida;
    return { x: centro + Math.cos(angulo) * largo, y: centro + Math.sin(angulo) * largo, r: radio };
  });
  return [{ x: centro, y: centro, r: GOTA.radio }, ...chicas];
}

/** Pone la gota dentro de `contenedor` y la mantiene en movimiento mientras esté en pantalla. */
export function crearGota(contenedor) {
  const { lado, color, celda } = GOTA;
  const lienzo = document.createElement("canvas");
  const escala = Math.min(3, window.devicePixelRatio || 1);
  lienzo.setAttribute("aria-hidden", "true");
  lienzo.width = lado * escala;
  lienzo.height = lado * escala;
  contenedor.prepend(lienzo);
  const ctx = lienzo.getContext("2d");
  const pintar = (ms) => {
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    ctx.clearRect(0, 0, lado, lado);
    ctx.fillStyle = color;
    dibujarCapa(ctx, gotasVivas(ms), { ancho: lado, alto: lado, celda });
    if (!SIN_MOVIMIENTO && lienzo.isConnected) requestAnimationFrame(pintar);
  };
  pintar(performance.now());
}
