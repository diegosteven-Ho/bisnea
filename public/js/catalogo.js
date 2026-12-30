import { supabase } from "./supabase.js";
import { abrirFicha } from "./ficha.js";
import { abrirCarrito } from "./carrito-panel.js";
import { leerCarrito, contarUnidades, detallar } from "./carrito.js";
import { variantesDe, agruparModelos } from "./variantes.js";
import { esc, mensajeError, toast } from "./ui.js";
import { leerFavoritos, alternarFavorito, claveFavorito } from "./favoritos.js";
import { agruparCategorias, filtrarProductos, ordenarProductos } from "./catalogo-filtros.js";
import { categorias } from "./categorias.js";
import { montarMenu } from "./menu.js";
import { desplegar } from "./transiciones.js";
import { salir } from "./acceso.js";
import { menuCatalogo, botonLupa, marcaCarrito, buscador, botonCarrito, cabeceraResultados, avatar, botonFavoritos, tarjeta, cambiarColor, sinResultados, esqueleto } from "./catalogo-vistas.js";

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
const avatarEl = () => document.getElementById("avatar-slot");

function limpiarCabecera() {
  [buscadorEl(), carritoEl(), lupaEl(), avatarEl()].forEach((el) => { if (el) el.innerHTML = ""; });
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
  let estado = { grupo: lista[0]?.grupo, busqueda: "", orden: "relevancia", favoritos: false };
  let guardados = leerFavoritos();

  // En la venta directa nadie gana comisión: se ocultan los "Ganás".
  document.body.classList.toggle("venta-directa", !vendedor);
  buscadorEl().innerHTML = buscador("");
  buscadorEl().hidden = true;
  lupaEl().innerHTML = botonLupa(false);
  avatarEl().innerHTML = vendedor ? avatar(vendedor) : "";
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
    <div class="vitrina" hidden></div>
    <div id="categorias">${categorias(lista, productos, estado.grupo)}</div>
    <div class="barra-resultados"><div class="resultados" id="resultados"></div>${botonFavoritos(false)}<div id="menu-catalogo"></div></div>
    <p class="solo-lectores" role="status" id="anuncio"></p>
    <section class="grid" id="productos" aria-label="Productos"></section>`;

  // La fila de categorías no se repinta: conserva el foco y su desplazamiento.
  // Al buscar se revisa todo el catálogo, así que ninguna queda marcada.
  const marcarCategoria = () => app.querySelectorAll("[data-grupo]").forEach((b) => {
    const elegida = !estado.favoritos && !estado.busqueda.trim() && b.dataset.grupo === estado.grupo;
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
  const esFavorito = (producto, modelo) => guardados.has(claveFavorito(producto, modelo));
  const modelosVisibles = () => {
    const base = estado.favoritos && !estado.busqueda.trim() ? productos : filtrarProductos(productos, estado);
    const modelos = agruparModelos(ordenarProductos(base, estado.orden), productos);
    return estado.favoritos ? modelos.filter(({ producto, modelo }) => esFavorito(producto, modelo)) : modelos;
  };
  const pintar = () => {
    const visibles = modelosVisibles();
    app.querySelector("#resultados").innerHTML = cabeceraResultados({ ...estado, cantidad: visibles.length });
    const unidadesDe = contadorDeVenta();
    app.querySelector("#productos").innerHTML = visibles.length
      ? visibles.map(({ producto, modelo }) => tarjeta(producto, modelo, { unidades: unidadesDe(producto, modelo), favorito: esFavorito(producto, modelo) })).join("")
      : sinResultados(estado);
    botonBorrar.hidden = !estado.busqueda;
  };
  const cambiar = (cambios) => {
    const antes = estado;
    estado = { ...estado, ...cambios };
    pintar();
    marcarCategoria();
    app.querySelector("[data-favoritos]").setAttribute("aria-pressed", String(estado.favoritos));
    if (estado.grupo !== antes.grupo || estado.favoritos !== antes.favoritos) {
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

  const desmontarMenu = montarMenu(app.querySelector("#menu-catalogo"), {
    contenido: () => menuCatalogo({ vendedor, esAdmin, orden: estado.orden }),
    alElegir: (opcion) => {
      if (opcion.matches("[data-orden]")) return cambiar({ orden: opcion.dataset.orden });
      if (opcion.matches("[data-salir]")) salir();
    },
  });
  const guardarFavorito = (boton) => {
    try {
      guardados = alternarFavorito(boton.dataset.favorito);
    } catch (error) {
      console.error(error);
      return toast("Este navegador no deja guardar favoritos.", "error");
    }
    if (estado.favoritos) return cambiar({});
    boton.setAttribute("aria-pressed", String(guardados.has(boton.dataset.favorito)));
  };
  const alClick = (e) => {
    const corazon = e.target.closest("[data-favorito]");
    if (corazon) return guardarFavorito(corazon);
    if (e.target.closest("[data-favoritos]")) return cambiar({ favoritos: !estado.favoritos });
    if (e.target.closest("#menu-catalogo")) return;
    const filtro = e.target.closest("[data-grupo]");
    if (filtro) { campo.value = ""; return cambiar({ grupo: filtro.dataset.grupo, busqueda: "", favoritos: false }); }
    if (e.target.closest("[data-limpiar]")) { campo.value = ""; return cambiar({ busqueda: "", favoritos: false }); }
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
