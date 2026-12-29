// Producto en 3D a partir de su foto sin fondo: se le da volumen según la distancia al borde de la silueta.
// La parte de atrás es la misma foto en espejo, porque solo hay una foto por producto.

const THREE_URL = "https://esm.sh/three@0.170.0";
const CONTROLES_URL = "https://esm.sh/three@0.170.0/examples/jsm/controls/OrbitControls.js";
const COLUMNAS = 280;
const PROFUNDIDAD = 0.17; // mitad del grosor, respecto al ancho del producto
const PASADAS_SUAVIZADO = 8;
const ALFA_MINIMO = 128;
const DIAGONAL = Math.SQRT2;
const MARGEN_COLOR = 7; // el costado toma el color de unos puntos más adentro, para no estirar el borde de la foto

/** Solo es fondo lo que se alcanza desde afuera: los huecos internos del recorte cuentan como producto. */
function rellenarHuecos(solido, filas) {
  const fondo = new Uint8Array(solido.length);
  const pendientes = [];
  const visitar = (x, y) => {
    const i = y * COLUMNAS + x;
    if (x < 0 || y < 0 || x >= COLUMNAS || y >= filas || solido[i] || fondo[i]) return;
    fondo[i] = 1;
    pendientes.push([x, y]);
  };
  for (let x = 0; x < COLUMNAS; x += 1) { visitar(x, 0); visitar(x, filas - 1); }
  for (let y = 0; y < filas; y += 1) { visitar(0, y); visitar(COLUMNAS - 1, y); }
  while (pendientes.length) {
    const [x, y] = pendientes.pop();
    visitar(x - 1, y); visitar(x + 1, y); visitar(x, y - 1); visitar(x, y + 1);
  }
  return fondo.map((esFondo) => (esFondo ? 0 : 1));
}

/** La foto sobre blanco, para que ningún punto transparente tiña el modelo. */
function fotoSobreBlanco(img) {
  const lienzo = Object.assign(document.createElement("canvas"), { width: img.naturalWidth, height: img.naturalHeight });
  const ctx = lienzo.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.drawImage(img, 0, 0);
  return lienzo;
}

function leerSilueta(img) {
  const filas = Math.max(2, Math.round((COLUMNAS * img.naturalHeight) / img.naturalWidth));
  const lienzo = Object.assign(document.createElement("canvas"), { width: COLUMNAS, height: filas });
  const ctx = lienzo.getContext("2d");
  ctx.drawImage(img, 0, 0, COLUMNAS, filas);
  const { data } = ctx.getImageData(0, 0, COLUMNAS, filas);
  const solido = Uint8Array.from({ length: COLUMNAS * filas }, (_, i) => (data[i * 4 + 3] >= ALFA_MINIMO ? 1 : 0));
  return { filas, dentro: rellenarHuecos(solido, filas) };
}

/** `relieve`: altura (0 a 1) de cada punto, cero en el borde y redondeada al centro. `color`: punto del que toma el color. */
function calcularRelieve({ filas, dentro }) {
  const en = (mapa, x, y) => (x < 0 || y < 0 || x >= COLUMNAS || y >= filas ? 0 : mapa[y * COLUMNAS + x]);
  const distancia = Float32Array.from(dentro, (d) => (d ? Infinity : 0));
  const relajar = (x, y, s) => {
    const i = y * COLUMNAS + x;
    if (!distancia[i]) return;
    distancia[i] = Math.min(distancia[i], en(distancia, x - s, y) + 1, en(distancia, x, y - s) + 1,
      en(distancia, x - s, y - s) + DIAGONAL, en(distancia, x + s, y - s) + DIAGONAL);
  };
  for (let y = 0; y < filas; y += 1) for (let x = 0; x < COLUMNAS; x += 1) relajar(x, y, 1);
  for (let y = filas - 1; y >= 0; y -= 1) for (let x = COLUMNAS - 1; x >= 0; x -= 1) relajar(x, y, -1);
  // Desde cada punto cercano al borde se camina hacia adentro, siempre al vecino más lejano del borde.
  const color = Uint32Array.from(distancia, (_, inicio) => {
    let i = inicio;
    for (let paso = 0; paso < MARGEN_COLOR * 2 && distancia[i] < MARGEN_COLOR; paso += 1) {
      const x = i % COLUMNAS;
      const y = Math.floor(i / COLUMNAS);
      let mejor = i;
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        if (en(distancia, x + dx, y + dy) > distancia[mejor]) mejor = (y + dy) * COLUMNAS + x + dx;
      }
      if (mejor === i) break;
      i = mejor;
    }
    return i;
  });
  const maxima = distancia.reduce((a, b) => Math.max(a, b), 1);
  let relieve = distancia.map((d) => (d <= DIAGONAL ? 0 : Math.sqrt(1 - (1 - d / maxima) ** 2)));
  for (let n = 0; n < PASADAS_SUAVIZADO; n += 1) {
    const previo = relieve;
    relieve = previo.map((valor, i) => {
      if (distancia[i] <= DIAGONAL) return 0; // el contorno queda en cero: ahí se unen las dos caras
      const x = i % COLUMNAS;
      const y = Math.floor(i / COLUMNAS);
      return (valor * 2 + en(previo, x - 1, y) + en(previo, x + 1, y) + en(previo, x, y - 1) + en(previo, x, y + 1)) / 6;
    });
  }
  return { relieve, color };
}

/** Una cara del producto; `lado` es 1 para el frente y -1 para atrás. */
function crearCara(THREE, { filas, dentro }, { relieve, color }, lado) {
  const alto = filas / COLUMNAS;
  const posiciones = [];
  const uvsColor = [];
  const indices = [];
  for (let y = 0; y < filas; y += 1) {
    for (let x = 0; x < COLUMNAS; x += 1) {
      const u = x / (COLUMNAS - 1);
      const v = 1 - y / (filas - 1);
      posiciones.push(u - 0.5, (v - 0.5) * alto, lado * PROFUNDIDAD * relieve[y * COLUMNAS + x]);
      const origen = color[y * COLUMNAS + x];
      uvsColor.push((origen % COLUMNAS) / (COLUMNAS - 1), 1 - Math.floor(origen / COLUMNAS) / (filas - 1));
      if (x === COLUMNAS - 1 || y === filas - 1) continue;
      const a = y * COLUMNAS + x;
      const [b, c, d] = [a + 1, a + COLUMNAS, a + COLUMNAS + 1];
      const triangulos = lado > 0 ? [[a, c, b], [b, c, d]] : [[a, b, c], [b, d, c]];
      triangulos.filter((t) => t.every((i) => dentro[i])).forEach((t) => indices.push(...t));
    }
  }
  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute("position", new THREE.Float32BufferAttribute(posiciones, 3));
  geometria.setAttribute("uv1", new THREE.Float32BufferAttribute(uvsColor, 2));
  geometria.setIndex(indices);
  geometria.computeVertexNormals();
  return geometria;
}

/** Monta el visor en `contenedor` y devuelve cómo apagarlo, o null si al terminar de cargar ya no hace falta. */
export async function montar3D(contenedor, src, sigueVigente) {
  const img = Object.assign(new Image(), { src });
  const [THREE, { OrbitControls }] = await Promise.all([import(THREE_URL), import(CONTROLES_URL), img.decode()]);
  if (!sigueVigente()) return null;
  const silueta = leerSilueta(img);
  const relieve = calcularRelieve(silueta);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  const escena = new THREE.Scene();
  escena.add(new THREE.AmbientLight(0xffffff, 2.3));
  const luz = new THREE.DirectionalLight(0xffffff, 1.3);
  const camara = new THREE.PerspectiveCamera(28, 1, 0.1, 10);
  luz.position.set(0.4, 0.9, 1);
  camara.add(luz);
  escena.add(camara);

  const textura = new THREE.CanvasTexture(fotoSobreBlanco(img));
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 4;
  textura.channel = 1; // usa "uv1", el color corrido hacia adentro
  const material = new THREE.MeshStandardMaterial({ map: textura, roughness: 0.75 });
  const caras = [1, -1].map((lado) => crearCara(THREE, silueta, relieve, lado));
  caras.forEach((cara) => escena.add(new THREE.Mesh(cara, material)));

  const lienzo = renderer.domElement;
  lienzo.className = "lienzo-3d";
  lienzo.setAttribute("role", "img");
  lienzo.setAttribute("aria-label", "Producto en 3D. Arrastrá para girarlo.");
  contenedor.replaceChildren(lienzo);

  const controles = new OrbitControls(camara, lienzo);
  Object.assign(controles, { enablePan: false, enableDamping: true, minPolarAngle: Math.PI * 0.3, maxPolarAngle: Math.PI * 0.65, autoRotateSpeed: 2.5,
    autoRotate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches });
  controles.addEventListener("start", () => { controles.autoRotate = false; });

  const ajustar = () => {
    const { clientWidth: ancho, clientHeight: alto } = contenedor;
    if (!ancho || !alto) return;
    renderer.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    // Que quepa el producto entero, por ancho o por alto.
    const mitad = Math.max(0.53 / camara.aspect, (silueta.filas / COLUMNAS) * 0.6);
    const distancia = mitad / Math.tan(THREE.MathUtils.degToRad(camara.fov / 2)) + PROFUNDIDAD;
    controles.minDistance = distancia * 0.6;
    controles.maxDistance = distancia * 1.3;
    if (camara.position.lengthSq() === 0) camara.position.set(0, 0, 1);
    camara.position.setLength(distancia);
    camara.updateProjectionMatrix();
  };
  const observador = new ResizeObserver(ajustar);
  observador.observe(contenedor);
  ajustar();
  renderer.setAnimationLoop(() => { controles.update(); renderer.render(escena, camara); });

  return () => {
    renderer.setAnimationLoop(null);
    observador.disconnect();
    controles.dispose();
    caras.forEach((cara) => cara.dispose());
    material.dispose();
    textura.dispose();
    renderer.dispose();
    lienzo.remove();
  };
}
