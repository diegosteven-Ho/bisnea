import { dinero } from "./ui.js";
import { lunes, fechaCorta } from "./semana.js";

// Gráfica de la billetera: lo ganado en cada una de las últimas semanas. Al tocar una barra se lee su detalle.

const SEMANAS = 8;
const ALTO_MINIMO = 4; // % para que una semana con poca ganancia todavía se vea

/** Últimas semanas en orden, con cero donde no hubo ventas. */
function ultimasSemanas(semanas, hoy = new Date()) {
  const porFecha = new Map(semanas.map((s) => [s.semana, s]));
  return Array.from({ length: SEMANAS }, (_, i) => {
    const semana = lunes(hoy, i + 1 - SEMANAS);
    const datos = porFecha.get(semana);
    return { semana, ganancia: Number(datos?.ganancia ?? 0), pedidos: datos?.pedidos ?? 0 };
  });
}

const ventasTexto = (cantidad) => `${cantidad} ${cantidad === 1 ? "venta" : "ventas"}`;
const nombreSemana = (semana) => (semana === lunes() ? "Esta semana" : `Semana del ${fechaCorta(semana)}`);
const detalle = (s) => `<span>${nombreSemana(s.semana)}</span><strong>${dinero(s.ganancia)}</strong><span>${ventasTexto(s.pedidos)}</span>`;

const barra = (s, mayor, elegida) => {
  const alto = s.ganancia > 0 ? Math.max(ALTO_MINIMO, (s.ganancia / mayor) * 100) : 0;
  const [dia, mes] = fechaCorta(s.semana).split(" ");
  return `<button type="button" data-semana="${s.semana}" aria-pressed="${elegida}"
    aria-label="${nombreSemana(s.semana)}: ${dinero(s.ganancia)}, ${ventasTexto(s.pedidos)}">
    <span class="barra-zona"><i style="height:${alto}%"></i></span><span class="barra-dia">${dia}<br>${mes ?? ""}</span></button>`;
};

/** Devuelve "" si no hubo ganancias en estas semanas. */
export function graficaSemanas(semanas) {
  const lista = ultimasSemanas(semanas);
  const mayor = Math.max(...lista.map((s) => s.ganancia));
  if (mayor <= 0) return "";
  const elegida = lista.at(-1);
  return `<section class="semanas" aria-labelledby="titulo-grafica">
    <h2 id="titulo-grafica">Ganancias por semana</h2>
    <p class="semanas-detalle" role="status">${detalle(elegida)}</p>
    <div class="semanas-barras" role="group" aria-labelledby="titulo-grafica">${lista.map((s) => barra(s, mayor, s === elegida)).join("")}</div>
  </section>`;
}

/** Marca la barra tocada y muestra su detalle. */
export function elegirSemana(grafica, boton, semanas) {
  const elegida = ultimasSemanas(semanas).find((s) => s.semana === boton.dataset.semana);
  if (!elegida) return;
  grafica.querySelectorAll("[data-semana]").forEach((b) => b.setAttribute("aria-pressed", String(b === boton)));
  grafica.querySelector(".semanas-detalle").innerHTML = detalle(elegida);
}
