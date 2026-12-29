// Semanas de pago: van de lunes a domingo en UTC, igual que date_trunc('week') en la base.

const DIAS_SEMANA = 7;
const iso = (fecha) => fecha.toISOString().slice(0, 10);

/** Lunes de la semana de `hoy`, movido `semanas` hacia adelante, como AAAA-MM-DD. */
export function lunes(hoy = new Date(), semanas = 0) {
  const desdeLunes = (hoy.getUTCDay() + 6) % DIAS_SEMANA;
  return iso(new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate() - desdeLunes + semanas * DIAS_SEMANA)));
}

export const fechaCorta = (dia) => new Date(`${dia}T12:00:00Z`).toLocaleDateString("es-SV", { day: "numeric", month: "short", timeZone: "UTC" });
