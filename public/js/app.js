import { renderLanding } from "./landing.js";
import { renderPanel } from "./panel.js";
import { renderTienda } from "./tienda.js";
import { animarEntrada } from "./animaciones.js";
import { renderAdmin } from "./admin.js";
import { supabase } from "./supabase.js";

const app = document.getElementById("app");
let limpiarVista = null;

async function router() {
  if (typeof limpiarVista === "function") limpiarVista();
  limpiarVista = null;
  const ruta = location.pathname;
  const tienda = ruta.match(/^\/t\/([a-z0-9-]{3,30})\/?$/);
  if (tienda) {
    limpiarVista = await renderTienda(app, tienda[1]);
  } else if (ruta.startsWith("/admin")) {
    limpiarVista = await renderAdmin(app);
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

// Muestra el acceso "Admin" en la barra solo a administradores.
async function mostrarAccesoAdmin() {
  const nav = document.querySelector(".topbar nav");
  const { data: { session } } = await supabase.auth.getSession();
  const { data: esAdmin } = session ? await supabase.rpc("es_admin") : { data: false };
  // Se revisa después de las consultas: varios eventos de sesión pueden llegar a la vez.
  nav.querySelectorAll("[data-admin]").forEach((el) => el.remove());
  if (!esAdmin) return;
  nav.insertAdjacentHTML("afterbegin", '<a href="/admin" class="btn btn-ghost btn-small" data-link data-admin>Admin</a>');
}
supabase.auth.onAuthStateChange(() => { mostrarAccesoAdmin(); });
