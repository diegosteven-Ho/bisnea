import { pantallaCargando, ICONO_ESPERANDO } from "./indicadores.js";
import { supabase } from "./supabase.js";
import { esc, dinero, mensajeError } from "./ui.js";
import { tablaLista } from "./acceso.js";
import { agruparCompras, gananciaDe } from "./compras.js";
import { lunes, fechaCorta } from "./semana.js";
import { ESTADOS } from "./ventas-vistas.js";
import { graficaSemanas, elegirSemana } from "./grafica-semanas.js";
import { gananciasVisibles, EVENTO_GANANCIAS } from "./privacidad.js";
import { contarMontos } from "./transiciones.js";

// Billetera del vendedor: cuánto gana esta semana, cuánto lleva y de qué ventas viene.

const LIMITE_LINEAS = 100;
const DIGITOS_VISIBLES = 4;
const POR_ENTREGAR = ["pendiente", "confirmado", "en_camino"];

async function cargar(tiendaId) {
  const [semanas, movimientos, abiertos, cuenta] = await Promise.all([
    supabase.from("liquidacion_semanal").select("semana, pedidos, ganancia").eq("tienda_id", tiendaId).order("semana", { ascending: false }),
    supabase.from("pedidos").select("compra_id, cantidad, margen_unitario, total, estado, cliente_nombre, created_at, productos(nombre)")
      .eq("tienda_id", tiendaId).neq("estado", "cancelado").order("created_at", { ascending: false }).order("compra_id").limit(LIMITE_LINEAS),
    supabase.from("pedidos").select("cantidad, margen_unitario").eq("tienda_id", tiendaId).in("estado", POR_ENTREGAR),
    supabase.from("vendedores_datos").select("banco, numero_cuenta").eq("tienda_id", tiendaId).maybeSingle(),
  ]);
  for (const r of [semanas, movimientos, abiertos]) if (r.error) throw r.error;
  return {
    semanas: semanas.data,
    ventas: agruparCompras(movimientos.data, LIMITE_LINEAS),
    porEntregar: gananciaDe(abiertos.data),
    cuenta: tablaLista(cuenta.error) ? cuenta.data : null,
  };
}

const MONTO_OCULTO = `<span class="oculto"><span aria-hidden="true">••••</span><span class="solo-lectores">Monto oculto</span></span>`;
const monto = (valor, signo = "") => (gananciasVisibles() ? `${signo}${dinero(valor)}` : MONTO_OCULTO);
/** Monto grande: además sube desde cero al mostrarse. */
const montoGrande = (valor) => `<strong ${gananciasVisibles() ? `data-contar="${Number(valor)}"` : ""}>${monto(valor)}</strong>`;

const saldo = (semana, cuenta) => `
  <div class="saldo ${Number(semana?.ganancia) > 0 ? "con-ganancia" : ""}"><span>Ganás esta semana</span>${montoGrande(semana?.ganancia ?? 0)}
    <dl class="saldo-datos">
      <div><dt>Se paga el lunes</dt><dd>${fechaCorta(lunes(new Date(), 1))}</dd></div>
      ${cuenta ? `<div><dt class="saldo-banco">${esc(cuenta.banco)}</dt><dd>•••• ${esc(cuenta.numero_cuenta.slice(-DIGITOS_VISIBLES))}</dd></div>` : ""}
    </dl></div>`;

// Morado: ya entregado y cobrado. Gris: todavía falta entregarlo.
const filaVenta = (v) => `
  <li><span><strong>${esc(v.lineas[0].productos?.nombre || "Producto")}${v.lineas.length > 1 ? ` y ${v.lineas.length - 1} más` : ""}</strong>
    <span class="small muted">${esc(v.cliente_nombre)} <span class="estado ${ESTADOS[v.estado].clase}">${ESTADOS[v.estado].texto}</span></span></span>
    <strong class="num ${v.estado === "entregado" ? "gana" : "por-cobrar"}">${monto(gananciaDe(v.lineas), "+")}</strong></li>`;

function contenido({ semanas, ventas, porEntregar, cuenta }) {
  const total = semanas.reduce((suma, s) => suma + Number(s.ganancia), 0);
  return `
    <section class="billetera">
      ${saldo(semanas.find((s) => s.semana === lunes()), cuenta)}
      <div class="ganancias">
        <div class="${total > 0 ? "tono-ganado" : ""}"><span>Ganado en total</span>${montoGrande(total)}</div>
        <div><span>De ventas por entregar</span>${montoGrande(porEntregar)}</div>
      </div>
      ${gananciasVisibles() ? graficaSemanas(semanas) : ""}
      ${ventas.length ? `
        <h2>Últimas ganancias</h2><ul class="movimientos">${ventas.map(filaVenta).join("")}</ul>`
    : `<div class="vacio">${ICONO_ESPERANDO}<h3>Todavía no hay ganancias</h3><p>Cuando registrés una venta, aparece aquí lo que ganás.</p><a class="btn" href="/" data-link>Ir a vender</a></div>`}
    </section>`;
}

export async function renderBilletera(vista, vendedor) {
  vista.innerHTML = pantallaCargando("Cargando billetera…");
  let datos;
  try {
    datos = await cargar(vendedor.id);
  } catch (error) {
    vista.innerHTML = `<p class="vacio">${esc(mensajeError(error))}</p>`;
    return null;
  }
  vista.innerHTML = contenido(datos);
  const repintar = () => {
    vista.innerHTML = contenido(datos);
    contarMontos(vista);
  };
  const alTocar = (e) => {
    const boton = e.target.closest("[data-semana]");
    if (boton) elegirSemana(boton.closest(".semanas"), boton, datos.semanas);
  };
  vista.addEventListener("click", alTocar);
  window.addEventListener(EVENTO_GANANCIAS, repintar);
  return () => {
    vista.removeEventListener("click", alTocar);
    window.removeEventListener(EVENTO_GANANCIAS, repintar);
  };
}
