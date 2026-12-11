import { supabase } from "./supabase.js";
import { esc, toast, mensajeError } from "./ui.js";
import { kpis, graficaDiaria, graficaCatalogos, tablaVendedores, tablaPedidos, csvPedidos } from "./admin-vistas.js";

// Panel de administrador: vendedores, tiendas, registro de ventas y métricas.

const DIAS_GRAFICA = 14;
const LIMITE_REGISTRO = 300;

async function rpc(nombre, args) {
  const { data, error } = await supabase.rpc(nombre, args);
  if (error) throw error;
  return data;
}

async function cargar() {
  const [vendedores, dias, catalogos, pedidos] = await Promise.all([
    rpc("admin_vendedores"),
    rpc("admin_ventas_diarias", { p_dias: DIAS_GRAFICA }),
    rpc("admin_ventas_catalogo"),
    rpc("admin_pedidos", { p_tienda: null, p_limite: LIMITE_REGISTRO }),
  ]);
  return { vendedores, dias, catalogos, pedidos };
}

function descargar(nombre, contenido) {
  const url = URL.createObjectURL(new Blob([contenido], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nombre });
  a.click();
  URL.revokeObjectURL(url);
}

export async function renderAdmin(app) {
  app.innerHTML = `<p class="vacio">Cargando administración…</p>`;
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    app.innerHTML = `<div class="vacio"><h2>Entrá con tu cuenta de administrador</h2><a class="btn" href="/panel" data-link>Iniciar sesión</a></div>`;
    return null;
  }
  const { data: esAdmin } = await supabase.rpc("es_admin");
  if (!esAdmin) {
    app.innerHTML = `<div class="vacio"><h2>Esta sección es solo para administradores</h2><a class="btn" href="/panel" data-link>Ir a mi tienda</a></div>`;
    return null;
  }

  let datos;
  try {
    datos = await cargar();
  } catch (error) {
    app.innerHTML = `<p class="vacio">${esc(mensajeError(error))}</p>`;
    return null;
  }
  let ui = { tienda: null, filtro: { texto: "", estado: "" } };

  const pedidosVisibles = () => (ui.tienda ? datos.pedidos.filter((p) => p.tienda === ui.tienda.tienda) : datos.pedidos);
  const tituloRegistro = () => (ui.tienda ? `Ventas de ${ui.tienda.tienda}` : "Registro de ventas · todas las tiendas");

  app.innerHTML = `<div class="panel admin">
    <div class="fila entre panel-head"><div><h1>Administración</h1>
      <span class="small muted">Bisnea · vendedores, tiendas y ventas en tiempo real</span></div>
      <button class="btn btn-ghost btn-small" id="refrescar">Actualizar</button></div>
    <div id="kpis">${kpis(datos.vendedores)}</div>
    <div class="graficas">${graficaDiaria(datos.dias)}${graficaCatalogos(datos.catalogos)}</div>
    <div id="vendedores">${tablaVendedores(datos.vendedores, null)}</div>
    <div id="pedidos">${tablaPedidos(pedidosVisibles(), tituloRegistro(), ui.filtro)}</div>
  </div>`;

  const pintarTablas = () => {
    app.querySelector("#vendedores").innerHTML = tablaVendedores(datos.vendedores, ui.tienda?.tienda_id);
    const foco = document.activeElement?.id;
    app.querySelector("#pedidos").innerHTML = tablaPedidos(pedidosVisibles(), tituloRegistro(), ui.filtro);
    if (foco === "f-texto") {
      const caja = app.querySelector("#f-texto");
      caja.focus();
      caja.setSelectionRange(caja.value.length, caja.value.length);
    }
  };

  const recargar = async () => {
    try {
      datos = await cargar();
      app.querySelector("#kpis").innerHTML = kpis(datos.vendedores);
      app.querySelector(".graficas").innerHTML = graficaDiaria(datos.dias) + graficaCatalogos(datos.catalogos);
      pintarTablas();
    } catch (error) {
      toast(mensajeError(error), "error");
    }
  };

  const alClick = (e) => {
    if (e.target.closest("#refrescar")) { recargar(); toast("Datos actualizados"); return; }
    if (e.target.closest("#exportar")) {
      descargar(`bisnea-ventas-${new Date().toISOString().slice(0, 10)}.csv`, csvPedidos(pedidosVisibles()));
      return;
    }
    if (e.target.closest("a")) return;
    const fila = e.target.closest("tr[data-tienda]");
    if (!fila) return;
    const elegida = datos.vendedores.find((v) => v.tienda_id === fila.dataset.tienda);
    ui = { ...ui, tienda: ui.tienda?.tienda_id === elegida?.tienda_id ? null : elegida };
    pintarTablas();
    app.querySelector("#registro")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const alFiltrar = (e) => {
    if (e.target.id === "f-texto") ui = { ...ui, filtro: { ...ui.filtro, texto: e.target.value } };
    else if (e.target.id === "f-estado") ui = { ...ui, filtro: { ...ui.filtro, estado: e.target.value } };
    else return;
    pintarTablas();
  };

  // Realtime: los pedidos nuevos de cualquier tienda actualizan el panel.
  const canal = supabase.channel("admin:pedidos")
    .on("postgres_changes", { event: "*", schema: "public", table: "pedidos" }, () => recargar())
    .subscribe();

  app.addEventListener("click", alClick);
  app.addEventListener("input", alFiltrar);
  return () => {
    app.removeEventListener("click", alClick);
    app.removeEventListener("input", alFiltrar);
    supabase.removeChannel(canal);
  };
}
