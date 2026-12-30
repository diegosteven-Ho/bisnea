import { SIN_MOVIMIENTO } from "./transiciones.js";

// Carrusel de cajas de zapatos en 3D. Una sola posición mueve todo: la caja del centro está abierta
// y la tapa se cierra a medida que se aleja, igual con el dedo que con un toque.

const CAJAS_EN_PANTALLA = 3;
const TAPA_ABIERTA_GRADOS = 112;
// A qué distancia del centro (en cajas) la tapa ya está cerrada.
const DISTANCIA_CERRADA = 0.85;
const VIAJE_MS = 880;
const SOLTAR_MS = 520;
const ABRIR_MS = 700;
const ESPERA_ABRIR_MS = 260;
const ARRASTRE_MINIMO_PX = 6;
// Con este impulso (cajas por milisegundo) pasa a la siguiente aunque no llegue a la mitad.
const IMPULSO_MINIMO = 0.0009;
// Medidas: ancho de la caja según el espacio, y distancia entre cajas según su ancho.
const ANCHO_MAXIMO = 0.6;
const ALTO_TOTAL = 1.5;
const SEPARACION = 1.36;

const limitar = (n) => Math.min(1, Math.max(0, n));
const entrarYSalir = (n) => (n < 0.5 ? 4 * n ** 3 : 1 - (2 - 2 * n) ** 3 / 2);
const frenar = (n) => 1 - (1 - n) ** 3;
const enCirculo = (i, total) => ((i % total) + total) % total;

const LOGO = `<svg viewBox="70 122 270 214" aria-hidden="true"><path d="M157 205C151 166 190 141 236 142C296 144 336 200 324 268C262 241 170 222 85 227C142 234 152 291 216 290C268 288 291 236 279 185"/><path d="M141 286C170 325 240 329 271 297"/></svg>`;
const HTML_CAJA = `
  <div class="caja"><i class="caja-sombra"></i>
    <i class="caja-piso"></i><i class="cara fondo"></i><i class="cara izq"></i><i class="cara der"></i>
    <img class="par arriba" alt="" draggable="false"><img class="par abajo" alt="" draggable="false">
    <i class="cara frente"></i>
    <div class="tapa"><i class="tapa-dentro"></i><i class="tapa-fuera">${LOGO}<b>Bisnea</b></i><i class="aleta izq"></i><i class="aleta der"></i><i class="aleta frente"></i></div>
  </div>`;

/**
 * Monta el carrusel en `contenedor`. `foto(i)` da la ruta de la foto de cada producto.
 * `alMover(d)` recibe qué tan lejos está la caja más cercana (-0.5 a 0.5) y `alCambiar(i)` avisa cuál quedó más cerca del centro.
 */
export function montarCajas(contenedor, { total, inicial, foto, alMover, alCambiar }) {
  contenedor.innerHTML = `<div class="cajas-escena">${HTML_CAJA.repeat(CAJAS_EN_PANTALLA)}</div>
    <button type="button" class="cajas-paso anterior" aria-label="Zapato anterior">‹</button>
    <button type="button" class="cajas-paso siguiente" aria-label="Zapato siguiente">›</button>`;
  const escena = contenedor.querySelector(".cajas-escena");
  const cajas = [...escena.querySelectorAll(".caja")].map((el) => ({ el, fotos: el.querySelectorAll("img"), tapa: el.querySelector(".tapa"), puesta: "" }));
  let posicion = inicial;
  let cercana = inicial;
  let destino = inicial; // a dónde va: los toques rápidos se suman
  let apertura = SIN_MOVIMIENTO ? 1 : 0;
  let separacion = 1;
  let ancho = 1;
  let salto = null; // { lugar, producto }: una caja vecina muestra un producto que no sigue en la fila
  let turno = 0;
  let desmontado = false;

  const productoEn = (lugar) => (salto?.lugar === lugar ? salto.producto : enCirculo(lugar, total));

  const ponerFoto = (caja, producto) => {
    const ruta = foto(producto);
    if (caja.puesta === ruta) return;
    caja.puesta = ruta;
    caja.fotos.forEach((img) => { img.src = ruta; });
  };

  const pintar = () => {
    const centro = Math.round(posicion);
    for (let k = -1; k <= 1; k += 1) {
      const lugar = centro + k;
      const caja = cajas[enCirculo(lugar, CAJAS_EN_PANTALLA)];
      const lejos = lugar - posicion;
      const abierta = apertura * (1 - limitar(Math.abs(lejos) / DISTANCIA_CERRADA)) ** 1.5;
      ponerFoto(caja, productoEn(lugar));
      caja.el.style.transform = `translate3d(${lejos * separacion}px, 0, 0)`;
      caja.tapa.style.transform = `rotateX(${abierta * TAPA_ABIERTA_GRADOS}deg)`;
      caja.el.classList.toggle("cerrada", abierta === 0);
    }
    if (centro !== cercana) { cercana = centro; alCambiar(productoEn(centro)); }
    alMover(centro - posicion);
  };

  /** Anima un valor cuadro por cuadro; el arrastre o un viaje nuevo lo interrumpen. */
  const animar = (ms, curva, poner) => new Promise((listo) => {
    turno += 1;
    const miTurno = turno;
    let inicio = null;
    const cuadro = (ahora) => {
      if (miTurno !== turno || desmontado) return;
      inicio ??= ahora;
      const parte = limitar((ahora - inicio) / ms);
      poner(curva(parte));
      pintar();
      if (parte < 1) requestAnimationFrame(cuadro);
      else listo();
    };
    requestAnimationFrame(cuadro);
  });

  /** Si un salto quedó a medias, la fila sigue desde el producto que ya está en el centro. */
  const asentar = () => {
    if (!salto) return;
    const lugar = Math.round(posicion);
    if (lugar === salto.lugar) posicion += salto.producto - lugar;
    salto = null;
    cercana = Math.round(posicion);
    destino = cercana;
  };

  const viajar = (hasta, ms, curva) => {
    destino = hasta;
    if (SIN_MOVIMIENTO) { posicion = hasta; pintar(); return Promise.resolve(); }
    const desde = posicion;
    const abierto = apertura;
    return animar(ms, curva, (n) => { posicion = desde + (hasta - desde) * n; apertura = abierto + (1 - abierto) * n; });
  };
  const paso = (direccion) => {
    asentar();
    return viajar(destino + direccion, VIAJE_MS, entrarYSalir);
  };

  /** Lleva al centro un producto cualquiera en un solo movimiento, aunque esté lejos en la fila. */
  const irA = async (producto) => {
    asentar();
    const aqui = Math.round(posicion);
    if (productoEn(aqui) === producto) return;
    const direccion = producto > productoEn(aqui) ? 1 : -1;
    salto = { lugar: aqui + direccion, producto };
    await viajar(aqui + direccion, VIAJE_MS, entrarYSalir);
    // Ya en el centro: se renombra el lugar. Las vecinas están cerradas, así que no se nota.
    asentar();
    pintar();
  };

  const medir = () => {
    const { clientWidth, clientHeight } = contenedor;
    if (!clientWidth) return; // oculto mientras se ve en 3D
    ancho = Math.min(clientWidth * ANCHO_MAXIMO, clientHeight / ALTO_TOTAL);
    separacion = Math.max(ancho * SEPARACION, clientWidth * 0.7);
    contenedor.style.setProperty("--w", `${ancho}px`);
    pintar();
  };

  let toque = null;
  const alTocar = (e) => {
    if (e.button || e.target.closest(".cajas-paso")) return;
    toque = { id: e.pointerId, x: e.clientX, desde: posicion, movido: false, antes: { x: e.clientX, t: e.timeStamp }, impulso: 0 };
  };
  const alArrastrar = (e) => {
    if (toque?.id !== e.pointerId) return;
    const recorrido = e.clientX - toque.x;
    if (!toque.movido) {
      if (Math.abs(recorrido) < ARRASTRE_MINIMO_PX) return;
      toque.movido = true;
      turno += 1; // detiene el movimiento en curso
      asentar();
      apertura = 1;
      toque.desde = posicion;
      toque.x = e.clientX;
      contenedor.setPointerCapture(e.pointerId);
      return;
    }
    const tiempo = Math.max(1, e.timeStamp - toque.antes.t);
    toque.impulso = -(e.clientX - toque.antes.x) / separacion / tiempo;
    toque.antes = { x: e.clientX, t: e.timeStamp };
    posicion = toque.desde - Math.min(1, Math.max(-1, recorrido / separacion));
    pintar();
  };
  const alSoltar = (e) => {
    if (toque?.id !== e.pointerId) return;
    const { movido, impulso, desde } = toque;
    toque = null;
    if (movido) {
      const origen = Math.round(desde);
      const conImpulso = Math.abs(impulso) > IMPULSO_MINIMO ? origen + Math.sign(impulso) : Math.round(posicion);
      return viajar(Math.min(origen + 1, Math.max(origen - 1, conImpulso)), SOLTAR_MS, frenar);
    }
    if (e.type !== "pointerup") return;
    // Tocar una caja vecina la trae al centro.
    const caja = contenedor.getBoundingClientRect();
    const lado = e.clientX - caja.left - caja.width / 2;
    if (Math.abs(lado) > ancho * 0.62) paso(Math.sign(lado));
  };
  const alTeclear = (e) => {
    const direccion = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (direccion) { e.preventDefault(); paso(direccion); }
  };

  contenedor.querySelector(".anterior").addEventListener("click", () => paso(-1));
  contenedor.querySelector(".siguiente").addEventListener("click", () => paso(1));
  contenedor.addEventListener("pointerdown", alTocar);
  contenedor.addEventListener("pointermove", alArrastrar);
  contenedor.addEventListener("pointerup", alSoltar);
  contenedor.addEventListener("pointercancel", alSoltar);
  contenedor.addEventListener("keydown", alTeclear);
  const observador = new ResizeObserver(medir);
  observador.observe(contenedor);
  medir();
  // La primera caja se abre cuando la ficha ya llegó a su lugar.
  const abrir = setTimeout(() => {
    if (!SIN_MOVIMIENTO && turno === 0) animar(ABRIR_MS, frenar, (n) => { apertura = n; });
  }, ESPERA_ABRIR_MS);

  return { irA, quitar: () => { desmontado = true; clearTimeout(abrir); observador.disconnect(); } };
}
