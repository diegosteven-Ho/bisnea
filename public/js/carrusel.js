import { SIN_MOVIMIENTO } from "./transiciones.js";

// Carrusel de fotos de la ficha: se desliza con el dedo, con las flechas o tocando un color.

const FOTOS_EN_PANTALLA = 3;
const VIAJE_MS = 620;
const SOLTAR_MS = 420;
const ARRASTRE_MINIMO_PX = 6;
// Con este impulso (fotos por milisegundo) pasa a la siguiente aunque no llegue a la mitad.
const IMPULSO_MINIMO = 0.0009;
// Las fotos vecinas esperan fuera de la vista y un poco más chicas.
const ENCOGER = 0.14;

const limitar = (n) => Math.min(1, Math.max(0, n));
const entrarYSalir = (n) => (n < 0.5 ? 4 * n ** 3 : 1 - (2 - 2 * n) ** 3 / 2);
const frenar = (n) => 1 - (1 - n) ** 3;
const enCirculo = (i, total) => ((i % total) + total) % total;

/**
 * Monta el carrusel en `contenedor`. `foto(i)` da la ruta de la foto de cada producto.
 * `alMover(d)` recibe qué tan lejos está la foto más cercana (-0.5 a 0.5) y `alCambiar(i)` avisa cuál quedó más cerca del centro.
 */
export function montarCarrusel(contenedor, { total, inicial, foto, alMover, alCambiar }) {
  contenedor.innerHTML = `${`<img class="carrusel-foto" alt="" draggable="false">`.repeat(FOTOS_EN_PANTALLA)}
    <button type="button" class="carrusel-paso anterior" aria-label="Zapato anterior">‹</button>
    <button type="button" class="carrusel-paso siguiente" aria-label="Zapato siguiente">›</button>`;
  const fotos = [...contenedor.querySelectorAll(".carrusel-foto")];
  let posicion = inicial;
  let cercana = inicial;
  let destino = inicial; // a dónde va: los toques rápidos se suman
  let separacion = 1;
  let salto = null; // { lugar, producto }: una foto vecina muestra un producto que no sigue en la fila
  let turno = 0;
  let desmontado = false;

  const productoEn = (lugar) => (salto?.lugar === lugar ? salto.producto : enCirculo(lugar, total));

  const pintar = () => {
    const centro = Math.round(posicion);
    for (let k = -1; k <= 1; k += 1) {
      const lugar = centro + k;
      const img = fotos[enCirculo(lugar, FOTOS_EN_PANTALLA)];
      const lejos = lugar - posicion;
      const ruta = foto(productoEn(lugar));
      if (img.getAttribute("src") !== ruta) img.src = ruta;
      img.style.transform = `translate3d(${lejos * separacion}px, 0, 0) scale(${1 - Math.min(1, Math.abs(lejos)) * ENCOGER})`;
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
    return animar(ms, curva, (n) => { posicion = desde + (hasta - desde) * n; });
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
    // Ya en el centro: se renombra el lugar. Las vecinas están fuera de la vista, así que no se nota.
    asentar();
    pintar();
  };

  const medir = () => {
    if (!contenedor.clientWidth) return; // oculto mientras se ve en 3D
    separacion = contenedor.clientWidth;
    pintar();
  };

  let toque = null;
  const alTocar = (e) => {
    if (e.button || e.target.closest(".carrusel-paso")) return;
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
    if (!movido) return;
    const origen = Math.round(desde);
    const conImpulso = Math.abs(impulso) > IMPULSO_MINIMO ? origen + Math.sign(impulso) : Math.round(posicion);
    viajar(Math.min(origen + 1, Math.max(origen - 1, conImpulso)), SOLTAR_MS, frenar);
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

  return { irA, quitar: () => { desmontado = true; observador.disconnect(); } };
}
