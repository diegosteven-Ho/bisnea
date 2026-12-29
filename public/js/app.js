import { renderCatalogo } from "./catalogo.js";
import { renderVentas } from "./ventas.js";
import { renderBilletera } from "./billetera.js";
import { renderCompartir } from "./panel-compartir.js";
import { mostrarBarra, ocultarBarra, lugarEnBarra } from "./barra.js";
import { deslizarPantalla, animarEntrada } from "./transiciones.js";
import { renderAdmin } from "./admin.js";
import { resolverAcceso, renderAuth, renderErrorAcceso } from "./acceso.js";
import { renderRegistro, renderEnRevision } from "./registro.js";
import { hayDialogoAbierto } from "./dialogo.js";

const app = document.getElementById("app");
const PANTALLAS = { "/ventas": renderVentas, "/billetera": renderBilletera, "/pdf": renderCompartir };
let limpiarVista = null;
let accesoAprobado = null; // evita volver a consultar la cuenta en cada cambio de pestaña
let turno = 0;
let vistaActual = null; // { vista, ruta } en pantalla
// Cuánto se espera a que cargue una pestaña antes de deslizarla con su aviso de carga.
const ESPERA_CARGA_MS = 250;
const esperar = (ms) => new Promise((listo) => { setTimeout(listo, ms); });

/** Todo lo que no es admin exige entrar con una cuenta de vendedor. */
async function renderPrivado(vista, ruta) {
  let acceso;
  try {
    acceso = accesoAprobado ?? await resolverAcceso();
  } catch (error) {
    renderErrorAcceso(vista, error);
    return null;
  }
  const { sesion, vendedor, esAdmin, registro } = acceso;
  if (!sesion) return renderAuth(vista, router);
  if (!esAdmin && registro === "pendiente") return renderEnRevision(vista, vendedor);
  if (!esAdmin && registro !== "aprobado") return renderRegistro(vista, { sesion, vendedor, rechazado: registro === "rechazado", alEnviar: router });
  accesoAprobado = acceso;
  // La venta directa del dueño no tiene ventas propias ni billetera: solo usa el catálogo.
  const pantalla = vendedor && PANTALLAS[ruta];
  if (vendedor) mostrarBarra(pantalla ? ruta : "/");
  return pantalla ? pantalla(vista, vendedor) : renderCatalogo(vista, { vendedor, esAdmin });
}

async function router() {
  turno += 1;
  const miTurno = turno;
  if (typeof limpiarVista === "function") limpiarVista();
  limpiarVista = null;
  if (location.pathname === "/panel") history.replaceState({}, "", "/ventas"); // dirección anterior
  const ruta = location.pathname;
  const vista = document.createElement("div");
  // Entre pestañas, la pantalla anterior sigue a la vista hasta que la nueva está lista para entrar.
  const entrePestañas = Boolean(accesoAprobado && vistaActual && lugarEnBarra(ruta) >= 0 && lugarEnBarra(vistaActual.ruta) >= 0);
  const mostrar = (direccion) => {
    deslizarPantalla(app, vistaActual?.vista, vista, direccion);
    vistaActual = { vista, ruta };
  };
  if (!entrePestañas) mostrar(0);
  // Admin también abre escribiendo /login (o /admin) en el link.
  const esRutaAdmin = ruta.startsWith("/admin") || ruta === "/login";
  if (esRutaAdmin) ocultarBarra();
  const pintado = esRutaAdmin ? renderAdmin(vista) : renderPrivado(vista, ruta);
  if (entrePestañas) {
    await Promise.race([pintado, esperar(ESPERA_CARGA_MS)]);
    if (miTurno === turno) mostrar(Math.sign(lugarEnBarra(ruta) - lugarEnBarra(vistaActual.ruta)));
  }
  const limpiar = await pintado;
  // Si mientras cargaba se cambió de pestaña, esta vista ya no se muestra: se apaga.
  if (miTurno !== turno) {
    if (typeof limpiar === "function") limpiar();
    return;
  }
  limpiarVista = limpiar;
  animarEntrada(vista);
}

export function navegar(ruta) {
  history.pushState({}, "", ruta);
  router();
}

document.addEventListener("click", (e) => {
  const link = e.target.closest("a[data-link]");
  if (!link || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  const destino = link.getAttribute("href");
  if (destino === location.pathname) return window.scrollTo({ top: 0, behavior: "smooth" });
  navegar(destino);
});
window.addEventListener("popstate", () => { if (!hayDialogoAbierto()) router(); });
router();

