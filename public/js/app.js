import { renderLanding } from "./landing.js";
import { renderPanel } from "./panel.js";
import { renderTienda } from "./tienda.js";
import { animarEntrada } from "./animaciones.js";

const app = document.getElementById("app");
let limpiarVista = null;

async function router() {
  if (typeof limpiarVista === "function") limpiarVista();
  limpiarVista = null;
  const ruta = location.pathname;
  const tienda = ruta.match(/^\/t\/([a-z0-9-]{3,30})\/?$/);
  if (tienda) {
    limpiarVista = await renderTienda(app, tienda[1]);
  } else if (ruta.startsWith("/panel")) {
    limpiarVista = await renderPanel(app);
  } else {
    limpiarVista = renderLanding(app);
  }
  window.scrollTo(0, 0);
  animarEntrada(app);
}

// Las vistas que pintan contenido después (pestañas, pedidos nuevos) también se animan.
new MutationObserver(() => animarEntrada(app)).observe(app, { childList: true, subtree: true });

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
window.addEventListener("popstate", router);
router();
