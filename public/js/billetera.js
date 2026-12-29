import { supabase } from "./supabase.js";
import { esc, dinero, mensajeError } from "./ui.js";
import { tablaLista } from "./acceso.js";
import { agruparCompras, gananciaDe } from "./compras.js";
import { lunes, fechaCorta } from "./semana.js";
import { ESTADOS } from "./ventas-vistas.js";

// Billetera del vendedor: cuánto gana esta semana, cuánto lleva y de qué ventas viene.

const LIMITE_LINEAS = 100;
const SEMANAS_VISIBLES = 8;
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

const saldo = (semana, cuenta) => `
  <div class="saldo"><span>Ganás esta semana</span><strong data-contar="${Number(semana?.ganancia ?? 0)}">${dinero(semana?.ganancia ?? 0)}</strong>
    <span>Se paga el lunes ${fechaCorta(lunes(new Date(), 1))}${cuenta ? ` · ${esc(cuenta.banco)} •••• ${esc(cuenta.numero_cuenta.slice(-DIGITOS_VISIBLES))}` : ""}</span></div>`;

const filaVenta = (v) => `
  <li><span><strong>${esc(v.lineas[0].productos?.nombre || "Producto")}${v.lineas.length > 1 ? ` y ${v.lineas.length - 1} más` : ""}</strong>
    <span class="small muted">${esc(v.cliente_nombre)} · ${ESTADOS[v.estado].texto}</span></span>
    <strong class="gana num">+${dinero(gananciaDe(v.lineas))}</strong></li>`;

const filaSemana = (s) => `
  <li><span><strong>Semana del ${fechaCorta(s.semana)}</strong><span class="small muted">${s.pedidos} ${s.pedidos === 1 ? "venta" : "ventas"}</span></span>
    <strong class="num">${dinero(s.ganancia)}</strong></li>`;

export async function renderBilletera(vista, vendedor) {
  vista.innerHTML = `<p class="vacio">Cargando billetera…</p>`;
  let datos;
  try {
    datos = await cargar(vendedor.id);
  } catch (error) {
    vista.innerHTML = `<p class="vacio">${esc(mensajeError(error))}</p>`;
    return null;
  }
  const { semanas, ventas, porEntregar, cuenta } = datos;
  const total = semanas.reduce((suma, s) => suma + Number(s.ganancia), 0);
  vista.innerHTML = `
    <section class="billetera">
      ${saldo(semanas.find((s) => s.semana === lunes()), cuenta)}
      <div class="ganancias">
        <div><span>Ganado en total</span><strong data-contar="${total}">${dinero(total)}</strong></div>
        <div><span>De ventas por entregar</span><strong data-contar="${porEntregar}">${dinero(porEntregar)}</strong></div>
      </div>
      ${ventas.length ? `
        <h2>Últimas ganancias</h2><ul class="movimientos">${ventas.map(filaVenta).join("")}</ul>
        <h2>Por semana</h2><ul class="movimientos">${semanas.slice(0, SEMANAS_VISIBLES).map(filaSemana).join("")}</ul>`
    : `<div class="vacio"><h3>Todavía no hay ganancias</h3><p>Cuando registrés una venta, aparece aquí lo que ganás.</p><a class="btn" href="/" data-link>Ir a vender</a></div>`}
    </section>`;
  return null;
}
