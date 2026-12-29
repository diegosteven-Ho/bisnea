import { supabase } from "./supabase.js";
import { abrirFicha } from "./ficha.js";
import { abrirCarrito } from "./carrito-panel.js";
import { leerCarrito, contarUnidades, detallar } from "./carrito.js";
import { variantesDe, agruparModelos } from "./variantes.js";
import { esc, mensajeError } from "./ui.js";
import { agruparCategorias, filtrarProductos, ordenarProductos } from "./catalogo-filtros.js";
import { afiche, categorias } from "./portada.js";
import { montarMenu } from "./menu.js";
import { desplegar, cambiarAfiche } from "./transiciones.js";
import { salir } from "./acceso.js";
import { menuCatalogo, botonLupa, marcaCarrito, buscador, botonCarrito, cabeceraResultados, tarjeta, cambiarColor, sinResultados, esqueleto } from "./catalogo-vistas.js";

// Portada: el catálogo privado, visto por el vendedor.

// Este catálogo es el más grande, por eso se separa en sus categorías.
const CATALOGO_POR_CATEGORIA = "zapatos-gorras";
const NOMBRES_CATALOGO = { activewear: "Ropa deportiva" };
const ESPERA_ANUNCIO_MS = 400;

let ultimos = null;
/** Los productos ya cargados; solo los pide si todavía no hay. */
export const productosCargados = async () => ultimos ?? cargarProductos();

export async function cargarProductos() {
  const { data, error } = await supabase.from("productos")
    .select("id, nombre, categoria, precio_base, comision, imagen_url, catalogos(slug, nombre)")
    .eq("activo", true)
    .order("categoria", { ascending: false }).order("nombre");
  if (error) throw error;
  ultimos = data.map((p) => ({
    ...p, grupo: p.catalogos.slug === CATALOGO_POR_CATEGORIA ? p.categoria : NOMBRES_CATALOGO[p.catalogos.slug] ?? p.catalogos.nombre,
  }));
  return ultimos;
}

const buscadorEl = () => document.getElementById("busqueda-slot");
const carritoEl = () => document.getElementById("carrito-slot");
const lupaEl = () => document.getElementById("lupa-slot");
const menuEl = () => document.getElementById("menu-slot");

function limpiarCabecera() {
  [buscadorEl(), carritoEl(), lupaEl()].forEach((el) => { if (el) el.innerHTML = ""; });
  document.querySelector(".topbar")?.classList.remove("compacta");
}

export async function renderCatalogo(app, { vendedor, esAdmin }) {
  app.innerHTML = esqueleto();
  let productos;
  try {
    productos = await cargarProductos();
  } catch (error) {
    app.innerHTML = `<div class="vacio"><h2>No pudimos cargar el catálogo</h2><p>${esc(mensajeError(error))}</p>
      <button type="button" class="btn" onclick="location.reload()">Reintentar</button></div>`;
    return null;
  }

  const lista = agruparCategorias(productos);
  let estado = { grupo: lista[0]?.grupo, busqueda: "", orden: "relevancia" };

  // En la venta directa nadie gana comisión: se ocultan los "Ganás".
  document.body.classList.toggle("venta-directa", !vendedor);
  buscadorEl().innerHTML = buscador("");
  buscadorEl().hidden = true;
  lupaEl().innerHTML = botonLupa(false);
  const campo = buscadorEl().querySelector("#buscar");
  const botonBorrar = buscadorEl().querySelector("[data-borrar-busqueda]");

  const unidades = () => contarUnidades(detallar(leerCarrito(), productos).map((l) => ({ cantidad: l.cantidad })));
  /** Cuenta las unidades en la venta de un producto, sumando todos los colores de su modelo. */
  const contadorDeVenta = () => {
    const enVenta = new Map(leerCarrito().map((l) => [l.id, l.cantidad]));
    return (producto, modelo) => (modelo ? modelo.colores.map((c) => c.producto) : [producto])
      .reduce((suma, p) => suma + (enVenta.get(p.id) ?? 0), 0);
  };
  const productoDe = (id) => productos.find((p) => p.id === id);
  const marcar = (boton, unidadesDe) => {
    const producto = productoDe(boton.dataset.producto);
    marcaCarrito(boton, unidadesDe(producto, variantesDe(producto, productos)));
  };
  const pintarCarrito = () => {
    // El vendedor tiene "Vender" en la barra de abajo; la venta directa del dueño no lleva barra.
    if (!vendedor) carritoEl().innerHTML = botonCarrito(unidades());
    const unidadesDe = contadorDeVenta();
    app.querySelectorAll("#productos [data-producto]").forEach((b) => marcar(b, unidadesDe));
  };
  pintarCarrito();

  app.innerHTML = `
    <h1 class="solo-lectores">Catálogo de Bisnea</h1>
    <div id="afiche">${afiche(productos, estado.grupo)}</div>
    <div id="categorias">${categorias(lista, productos, estado.grupo)}</div>
    <div class="resultados" id="resultados"></div>
    <p class="solo-lectores" role="status" id="anuncio"></p>
    <section class="grid" id="productos" aria-label="Productos"></section>`;

  // La fila de categorías no se repinta: conserva el foco y su desplazamiento.
  // Al buscar se revisa todo el catálogo, así que ninguna queda marcada.
  const marcarCategoria = () => app.querySelectorAll("[data-grupo]").forEach((b) => {
    const elegida = !estado.busqueda.trim() && b.dataset.grupo === estado.grupo;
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
  const modelosVisibles = () => agruparModelos(ordenarProductos(filtrarProductos(productos, estado), estado.orden), productos);
  const pintar = () => {
    const visibles = modelosVisibles();
    app.querySelector("#resultados").innerHTML = cabeceraResultados({ ...estado, cantidad: visibles.length });
    const unidadesDe = contadorDeVenta();
    app.querySelector("#productos").innerHTML = visibles.length
      ? visibles.map(({ producto, modelo }) => tarjeta(producto, modelo, unidadesDe(producto, modelo))).join("")
      : sinResultados(estado);
    // Al buscar, los resultados van primero.
    app.querySelector("#afiche").hidden = Boolean(estado.busqueda.trim());
    botonBorrar.hidden = !estado.busqueda;
  };
  const cambiar = (cambios) => {
    const grupoAnterior = estado.grupo;
    estado = { ...estado, ...cambios };
    pintar();
    marcarCategoria();
    if (estado.grupo !== grupoAnterior) {
      cambiarAfiche(app.querySelector("#afiche"), afiche(productos, estado.grupo));
      desplegar(app.querySelectorAll("#productos .producto"));
    }
    anunciar(modelosVisibles().length);
  };
  pintar();

  const alEscribir = () => cambiar({ busqueda: campo.value });
  const alBorrar = () => { campo.value = ""; cambiar({ busqueda: "" }); campo.focus(); };
  const alEnviarBusqueda = (e) => { e.preventDefault(); campo.blur(); };
  campo.addEventListener("input", alEscribir);
  botonBorrar.addEventListener("click", alBorrar);
  buscadorEl().querySelector("form").addEventListener("submit", alEnviarBusqueda);

  const desmontarMenu = montarMenu(menuEl(), {
    contenido: () => menuCatalogo({ vendedor, esAdmin, orden: estado.orden }),
    alElegir: (opcion) => {
      if (opcion.matches("[data-orden]")) return cambiar({ orden: opcion.dataset.orden });
      if (opcion.matches("[data-salir]")) salir();
    },
  });
  const alClick = (e) => {
    const filtro = e.target.closest("[data-grupo]");
    if (filtro) { campo.value = ""; return cambiar({ grupo: filtro.dataset.grupo, busqueda: "" }); }
    if (e.target.closest("[data-limpiar]")) { campo.value = ""; return cambiar({ busqueda: "" }); }
    const color = e.target.closest("[data-color-tarjeta]");
    if (color) {
      const elegido = productoDe(color.dataset.colorTarjeta);
      const tarjetaEl = color.closest(".producto");
      if (color.getAttribute("aria-pressed") === "true") return;
      cambiarColor(tarjetaEl, elegido, variantesDe(elegido, productos));
      return marcar(tarjetaEl.querySelector("[data-producto]"), contadorDeVenta());
    }
    // Toda la tarjeta abre el producto.
    const boton = e.target.closest("[data-producto]") ?? e.target.closest(".producto")?.querySelector("[data-producto]");
    const producto = boton && productoDe(boton.dataset.producto);
    if (producto) abrirFicha(producto, { productos, alVerCarrito: () => abrirCarrito(productos, vendedor) });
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
  lupa.addEventListener("click", alLupa);
  app.addEventListener("click", alClick);
  carritoEl().addEventListener("click", alClickCabecera);
  window.addEventListener("carrito:cambio", pintarCarrito);

  return () => {
    clearTimeout(anuncio);
    app.removeEventListener("click", alClick);
    desmontarMenu();
    carritoEl()?.removeEventListener("click", alClickCabecera);
    window.removeEventListener("carrito:cambio", pintarCarrito);
    lupa.removeEventListener("click", alLupa);
    buscadorEl().hidden = false;
    limpiarCabecera();
  };
}
