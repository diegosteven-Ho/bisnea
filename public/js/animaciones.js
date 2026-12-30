import { esc } from "./ui.js";
import { SIN_MOVIMIENTO } from "./transiciones.js";
import { crearLiquido, origenEn } from "./liquido.js";

// Momentos importantes con el líquido morado: abrir la venta, confirmarla y entrar a la cuenta.

const LLENAR_MS = 620;
const VACIAR_MS = 480;
const VISIBLE_MS = 2050;
const ESPERA_MAXIMA_MS = 1500;
const MORADO = "#7055ec"; // --accion
const MORADO_CLARO = "#b9acf5";
const CAPAS_MORADAS = [{ color: MORADO_CLARO, retraso: 0 }, { color: MORADO, retraso: 0.1 }];
const CAPAS_HOJA = [{ color: MORADO, retraso: 0 }, { color: "#fff", retraso: 0.27 }];

function capaCompleta(origen, clase, html = "") {
  const capa = document.createElement("div");
  capa.className = clase;
  capa.innerHTML = html;
  document.body.append(capa);
  const caja = capa.getBoundingClientRect();
  const liquido = crearLiquido(capa, { ancho: caja.width, alto: caja.height, origen: origenEn(origen, caja), capas: CAPAS_MORADAS });
  return { capa, liquido };
}

/** Confirmación a pantalla completa. Se cierra sola o al tocarla. `alCubrir` corre cuando el color ya tapa todo. */
export function confirmarEnGrande(origen, { monto, texto, alCubrir }) {
  const { capa, liquido } = capaCompleta(origen, "confirmacion-total", `<div role="status"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" pathLength="1"/><path d="M15 24.500l6.500 6.500L33.500 18" pathLength="1"/></svg>
    <strong class="num">${esc(monto)}</strong><span>${esc(texto)}</span></div>`);
  let cerrada = false;
  const cerrar = async () => {
    if (cerrada) return;
    cerrada = true;
    capa.classList.add("saliendo");
    if (!SIN_MOVIMIENTO) await liquido.mover(0, VACIAR_MS);
    capa.remove();
  };
  const cubierta = () => { capa.addEventListener("click", cerrar); alCubrir?.(); };
  setTimeout(cerrar, VISIBLE_MS);
  if (SIN_MOVIMIENTO) { liquido.mover(1, 0); cubierta(); return; }
  liquido.mover(1, LLENAR_MS).then(cubierta);
}

/** Tapa la pantalla, hace `cambio` por debajo y la descubre. */
export async function cambiarBajoLiquido(origen, cambio) {
  if (SIN_MOVIMIENTO) { await cambio(); return; }
  const { capa, liquido } = capaCompleta(origen, "cubierta");
  try {
    await liquido.mover(1, LLENAR_MS);
    await Promise.race([cambio(), new Promise((listo) => { setTimeout(listo, ESPERA_MAXIMA_MS); })]);
    await liquido.mover(0, VACIAR_MS);
  } finally {
    capa.remove();
  }
}

/** La hoja se llena desde `origen`. Devuelve la función que la vacía de vuelta y dura `VACIAR_MS`. */
export function llenarHoja(panel, origen) {
  // offsetWidth y no el rectángulo: no depende de otras animaciones en curso.
  const caja = panel.getBoundingClientRect();
  const liquido = crearLiquido(panel, { ancho: panel.offsetWidth, alto: panel.offsetHeight, origen: origenEn(origen, caja), capas: CAPAS_HOJA });
  let vaciando = false;
  panel.classList.add("llenando");
  liquido.mover(1, LLENAR_MS).then(() => { if (!vaciando) panel.classList.remove("llenando"); });
  return () => {
    vaciando = true;
    panel.classList.add("llenando", "vaciando");
    liquido.mover(0, VACIAR_MS);
    return VACIAR_MS;
  };
}
