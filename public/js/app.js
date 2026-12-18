import { renderCatalogo } from "./catalogo.js";
import { renderPanel } from "./panel.js";
import { renderAdmin } from "./admin.js";
import { hayDialogoAbierto } from "./dialogo.js";

const app = document.getElementById("app");
let limpiarVista = null;

async function router() {
  if (typeof limpiarVista === "function") limpiarVista();
  limpiarVista = null;
  const ruta = location.pathname;
  // Los links viejos de tienda (/t/codigo) abren el catálogo con ese vendedor.
  const linkViejo = ruta.match(/^\/t\/([a-z0-9-]{3,30})\/?$/);
  if (linkViejo) history.replaceState({}, "", `/?v=${linkViejo[1]}`);
  // Admin no tiene botón: se entra escribiendo /login (o /admin) en el link.
  if (ruta.startsWith("/admin") || ruta === "/login") {
    limpiarVista = await renderAdmin(app);
  } else if (ruta.startsWith("/panel")) {
    limpiarVista = await renderPanel(app);
  } else {
    limpiarVista = await renderCatalogo(app);
  }
  window.scrollTo(0, 0);
}

export function navegar(ruta) {
  history.pushState({}, "", ruta);
  router();
}

document.addEventListener("click", (e) => {
  const link = e.target.closest("a[data-link]");
  if (!link || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  navegar(link.getAttribute("href"));
});
window.addEventListener("popstate", () => { if (!hayDialogoAbierto()) router(); });
router();

