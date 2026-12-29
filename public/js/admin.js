import { pantallaCargando } from "./indicadores.js";
import { supabase } from "./supabase.js";
import { esc, toast, mensajeError } from "./ui.js";
import { renderGestion } from "./admin-gestion.js";
import { salir } from "./acceso.js";
import { agruparCompras } from "./compras.js";
import { kpis, graficaDiaria, graficaCatalogos, tablaVendedores, tablaPedidos, csvPedidos } from "./admin-vistas.js";

// Panel de administrador: vendedores, tiendas, registro de ventas y métricas.

const DIAS_GRAFICA = 14;
const LIMITE_REGISTRO = 300;
const EMPRESA_DIRECTA = "xpress";

async function rpc(nombre, args) {
  const { data, error } = await supabase.rpc(nombre, args);
  if (error) throw error;
  return data;
}

async function cargar() {
  const [vendedores, directas, dias, catalogos, pedidos] = await Promise.all([
    rpc("admin_vendedores"),
    rpc("admin_ventas_directas"),
    rpc("admin_ventas_diarias", { p_dias: DIAS_GRAFICA }),
    rpc("admin_ventas_catalogo"),
    rpc("admin_pedidos", { p_tienda: null, p_limite: LIMITE_REGISTRO }),
  ]);
  return { vendedores, directas: directas[0], dias, catalogos, pedidos };
}

function descargar(nombre, contenido) {
  const url = URL.createObjectURL(new Blob([contenido], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nombre });
  a.click();
  URL.revokeObjectURL(url);
}

/** Entrada propia de Admin: solo iniciar sesión, sin registro. */
function renderEntrada(app) {
  app.innerHTML = `
    <section class="card auth">
      <h1>Administración</h1>
      <form id="form-admin">
        <label>Correo <input name="email" type="email" required autocomplete="email"></label>
        <label>Contraseña <input name="password" type="password" required autocomplete="current-password"></label>
        <p class="error-campo" id="error-admin" role="alert"></p>
        <button class="btn" type="submit">Entrar</button>
      </form>
    </section>`;
  const form = app.querySelector("#form-admin");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const { email, password } = Object.fromEntries(new FormData(form));
    const boton = form.querySelector("button");
    boton.disabled = true;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    boton.disabled = false;
    if (error) {
      app.querySelector("#error-admin").textContent = mensajeError(error);
      return;
    }
    if (location.pathname === "/login") history.replaceState({}, "", "/admin");
    renderAdmin(app);
  });
}

export async function renderAdmin(app) {
  app.innerHTML = pantallaCargando("Cargando administración…");
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    renderEntrada(app);
    return null;
  }
  const { data: esAdmin } = await supabase.rpc("es_admin");
  if (!esAdmin) {
    app.innerHTML = `<div class="vacio"><h2>Esta sección es solo para administradores</h2><button type="button" class="btn btn-ghost" data-salir>Salir de esta cuenta</button></div>`;
    app.querySelector("[data-salir]").addEventListener("click", async () => { await supabase.auth.signOut(); renderAdmin(app); });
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

  const pedidosVisibles = () => (ui.tienda ? datos.pedidos.filter((p) => p.slug === ui.tienda.slug) : datos.pedidos);
  const tituloRegistro = () => (ui.tienda ? `Ventas de ${ui.tienda.tienda}` : "Registro de ventas");

  app.innerHTML = `<div class="panel admin">
    <div class="fila entre panel-head"><div><h1>Administración</h1>
      <span class="small muted">Bisnea · vendedores y ventas en tiempo real</span></div>
      <div class="fila"><a class="btn btn-ghost btn-small" href="/" data-link>Catálogo</a>
        <button type="button" class="btn btn-ghost btn-small" id="refrescar">Actualizar</button>
        <button type="button" class="btn btn-ghost btn-small" id="salir">Salir</button></div></div>
    <div id="kpis">${kpis(datos.vendedores, datos.directas)}</div>
    <div class="graficas">${graficaDiaria(datos.dias)}${graficaCatalogos(datos.catalogos)}</div>
    <div class="gestion" id="gestion"></div>
    <div id="vendedores">${tablaVendedores(datos.vendedores, null)}</div>
    <div id="pedidos">${tablaPedidos(agruparCompras(pedidosVisibles(), LIMITE_REGISTRO), tituloRegistro(), ui.filtro)}</div>
  </div>`;

  app.querySelector("#salir").addEventListener("click", salir);
  const gestion = app.querySelector("#gestion");
  renderGestion(gestion);

  const pintarTablas = () => {
    app.querySelector("#vendedores").innerHTML = tablaVendedores(datos.vendedores, ui.tienda?.tienda_id);
    const foco = document.activeElement?.id;
    app.querySelector("#pedidos").innerHTML = tablaPedidos(agruparCompras(pedidosVisibles(), LIMITE_REGISTRO), tituloRegistro(), ui.filtro);
    if (foco === "f-texto") {
      const caja = app.querySelector("#f-texto");
      caja.focus();
      caja.setSelectionRange(caja.value.length, caja.value.length);
    }
  };

  const recargar = async () => {
    try {
      datos = await cargar();
      app.querySelector("#kpis").innerHTML = kpis(datos.vendedores, datos.directas);
      app.querySelector(".graficas").innerHTML = graficaDiaria(datos.dias) + graficaCatalogos(datos.catalogos);
      pintarTablas();
    } catch (error) {
      toast(mensajeError(error), "error");
    }
  };

  // Las ventas directas no tienen vendedor: el administrador las confirma, despacha y cierra.
  const avanzarDirecta = async (boton) => {
    const { id, compra, accion } = boton.dataset;
    boton.disabled = true;
    const { error } = accion === "en_camino"
      ? await supabase.rpc("enviar_pedido", { p_pedido: id, p_empresa: EMPRESA_DIRECTA })
      : await supabase.from("pedidos").update({ estado: accion }).eq("compra_id", compra);
    boton.disabled = false;
    if (error) return toast(mensajeError(error), "error");
    await recargar();
  };

  const alClick = (e) => {
    if (gestion.contains(e.target)) return;
    const directa = e.target.closest("[data-accion]");
    if (directa) return avanzarDirecta(directa);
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
