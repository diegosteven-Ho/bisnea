import { supabase } from "./supabase.js";
import { abrirFicha } from "./ficha.js";
import { abrirCarrito } from "./carrito-panel.js";
import { leerCarrito, contarUnidades, detallar } from "./carrito.js";
import { vendedorActual } from "./vendedor.js";
import { variantesDe } from "./variantes.js";
import { esc, mensajeError } from "./ui.js";
import { TODOS, agruparCategorias, filtrarProductos, ordenarProductos } from "./catalogo-filtros.js";
import { franja, botonLupa, marcaCarrito, buscador, botonCarrito, categorias, cabeceraResultados, tarjeta, sinResultados, esqueleto } from "./catalogo-vistas.js";

// Portada: el catálogo único de Bisnea.

// Este catálogo es el más grande, por eso se separa en sus categorías.
const CATALOGO_POR_CATEGORIA = "zapatos-gorras";
const ESPERA_ANUNCIO_MS = 400;
// Desde cuántos píxeles de scroll el título se compacta.
const SCROLL_COMPACTO = 24;

export async function cargarProductos() {
  const { data, error } = await supabase.from("productos")
    .select("id, nombre, categoria, precio_base, comision, imagen_url, catalogos(slug, nombre)")
    .eq("activo", true)
    .order("categoria", { ascending: false }).order("nombre");
  if (error) throw error;
  return data.map((p) => ({
    ...p, grupo: p.catalogos.slug === CATALOGO_POR_CATEGORIA ? p.categoria : p.catalogos.nombre,
  }));
}

const franjaEl = () => document.getElementById("franja");
const buscadorEl = () => document.getElementById("busqueda-slot");
const carritoEl = () => document.getElementById("carrito-slot");
const lupaEl = () => document.getElementById("lupa-slot");

function limpiarCabecera() {
  [franjaEl(), buscadorEl(), carritoEl(), lupaEl()].forEach((el) => { if (el) el.innerHTML = ""; });
  document.querySelector(".topbar")?.classList.remove("compacta");
}

export async function renderCatalogo(app) {
  app.innerHTML = esqueleto();
  let productos;
  let vendedor;
  try {
    [productos, vendedor] = await Promise.all([cargarProductos(), vendedorActual()]);
  } catch (error) {
    app.innerHTML = `<div class="vacio"><h2>No pudimos cargar el catálogo</h2><p>${esc(mensajeError(error))}</p>
      <button type="button" class="btn" onclick="location.reload()">Reintentar</button></div>`;
    return null;
  }

  const lista = agruparCategorias(productos);
  let estado = { grupo: TODOS, busqueda: "", orden: "relevancia" };

  franjaEl().innerHTML = franja(vendedor);
  buscadorEl().innerHTML = buscador("");
  buscadorEl().hidden = true;
  lupaEl().innerHTML = botonLupa(false);
  const campo = buscadorEl().querySelector("#buscar");
  const botonBorrar = buscadorEl().querySelector("[data-borrar-busqueda]");

  const unidades = () => contarUnidades(detallar(leerCarrito(), productos).map((l) => ({ cantidad: l.cantidad })));
  const unidadesPorProducto = () => new Map(leerCarrito().map((l) => [l.id, l.cantidad]));
  const pintarCarrito = () => {
    carritoEl().innerHTML = botonCarrito(unidades());
    const porProducto = unidadesPorProducto();
    app.querySelectorAll("#productos [data-producto]").forEach((b) => marcaCarrito(b, porProducto.get(b.dataset.producto) ?? 0));
  };
  pintarCarrito();

  app.innerHTML = `
    <h1 class="solo-lectores">Catálogo de Bisnea</h1>
    <div id="categorias">${categorias(lista, estado.grupo)}</div>
    <div class="resultados" id="resultados"></div>
    <p class="solo-lectores" role="status" id="anuncio"></p>
    <section class="grid" id="productos" aria-label="Productos"></section>`;

  // La fila de categorías no se repinta: conserva el foco y su desplazamiento.
  const marcarCategoria = () => app.querySelectorAll("[data-grupo]").forEach((b) => {
    const elegida = b.dataset.grupo === estado.grupo;
    b.setAttribute("aria-pressed", String(elegida));
    if (elegida) b.scrollIntoView({ block: "nearest", inline: "nearest" });
  });
  let anuncio;
  const anunciar = (cantidad) => {
    clearTimeout(anuncio);
    anuncio = setTimeout(() => {
      const el = app.querySelector("#anuncio");
      if (el) el.textContent = `${cantidad} ${cantidad === 1 ? "producto" : "productos"}`;
    }, ESPERA_ANUNCIO_MS);
  };
  const pintar = () => {
    const enOrden = document.activeElement?.id === "orden";
    const visibles = ordenarProductos(filtrarProductos(productos, estado), estado.orden);
    app.querySelector("#resultados").innerHTML = cabeceraResultados({ ...estado, cantidad: visibles.length });
    const porProducto = unidadesPorProducto();
    app.querySelector("#productos").innerHTML = visibles.length
      ? visibles.map((p) => tarjeta(p, variantesDe(p, productos), porProducto.get(p.id) ?? 0)).join("")
      : sinResultados(estado);
    botonBorrar.hidden = !estado.busqueda;
    if (enOrden) app.querySelector("#orden").focus();
  };
  const cambiar = (cambios) => {
    const grupoAnterior = estado.grupo;
    estado = { ...estado, ...cambios };
    pintar();
    if (estado.grupo !== grupoAnterior) marcarCategoria();
    anunciar(filtrarProductos(productos, estado).length);
  };
  pintar();

  const alEscribir = () => cambiar({ busqueda: campo.value });
  const alBorrar = () => { campo.value = ""; cambiar({ busqueda: "" }); campo.focus(); };
  const alEnviarBusqueda = (e) => { e.preventDefault(); campo.blur(); };
  campo.addEventListener("input", alEscribir);
  botonBorrar.addEventListener("click", alBorrar);
  buscadorEl().querySelector("form").addEventListener("submit", alEnviarBusqueda);

  const alCambiarOrden = (e) => { if (e.target.id === "orden") cambiar({ orden: e.target.value }); };
  const alClick = (e) => {
    const filtro = e.target.closest("[data-grupo]");
    if (filtro) return cambiar({ grupo: filtro.dataset.grupo });
    if (e.target.closest("[data-limpiar]")) { campo.value = ""; return cambiar({ grupo: TODOS, busqueda: "" }); }
    // Toda la tarjeta abre el producto.
    const boton = e.target.closest("[data-producto]") ?? e.target.closest(".producto")?.querySelector("[data-producto]");
    const producto = boton && productos.find((p) => p.id === boton.dataset.producto);
    if (producto) abrirFicha(producto, { productos, vendedor, alVerCarrito: () => abrirCarrito(productos, vendedor) });
  };
  const alClickCabecera = (e) => {
    if (e.target.closest("[data-abrir-carrito]")) abrirCarrito(productos, vendedor);
  };
  const lupa = lupaEl().querySelector("[data-lupa]");
  const alLupa = () => {
    const abrir = buscadorEl().hidden;
    buscadorEl().hidden = !abrir;
    lupa.setAttribute("aria-expanded", String(abrir));
    if (abrir) return campo.focus();
    if (campo.value) alBorrar();
    lupa.focus();
  };
  const topbar = document.querySelector(".topbar");
  let pendiente = false;
  const alScroll = () => {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => { topbar.classList.toggle("compacta", window.scrollY > SCROLL_COMPACTO); pendiente = false; });
  };
  lupa.addEventListener("click", alLupa);
  window.addEventListener("scroll", alScroll, { passive: true });
  app.addEventListener("click", alClick);
  app.addEventListener("change", alCambiarOrden);
  carritoEl().addEventListener("click", alClickCabecera);
  window.addEventListener("carrito:cambio", pintarCarrito);

  return () => {
    clearTimeout(anuncio);
    app.removeEventListener("click", alClick);
    app.removeEventListener("change", alCambiarOrden);
    carritoEl()?.removeEventListener("click", alClickCabecera);
    window.removeEventListener("carrito:cambio", pintarCarrito);
    window.removeEventListener("scroll", alScroll);
    lupa.removeEventListener("click", alLupa);
    buscadorEl().hidden = false;
    limpiarCabecera();
  };
}
