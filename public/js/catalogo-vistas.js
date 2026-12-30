import { ICONO_BUSCANDO } from "./indicadores.js";
import { esc, dinero, fotoProducto, precioPublico } from "./ui.js";
import { aparecer } from "./transiciones.js";
import { esqueletoCategorias } from "./categorias.js";
import { ORDENES } from "./catalogo-filtros.js";
import { ICONO_BUSCAR, ICONO_CERRAR, ICONO_CHECK } from "./iconos.js";

// Plantillas HTML del catálogo de la tienda.

/** Menú de tres puntos: lo que no se usa en cada venta. */
export const menuCatalogo = ({ vendedor, esAdmin, orden }) => `
  <p class="menu-titulo">${vendedor ? esc(vendedor.nombre) : "Venta directa"}</p>
  ${esAdmin ? `<a href="/admin" data-link>Administración</a>` : ""}
  <p class="menu-titulo separado" id="menu-orden">Ordenar por</p>
  <div role="group" aria-labelledby="menu-orden">${ORDENES.map((o) => `
    <button type="button" data-orden="${o.clave}" aria-pressed="${o.clave === orden}">${o.texto}${o.clave === orden ? ICONO_CHECK : ""}</button>`).join("")}</div>
  ${vendedor ? "" : `<button type="button" class="separado" data-salir>Salir</button>`}`;

export const botonLupa = (abierta) => `
  <button type="button" class="boton-redondo" data-lupa aria-label="Buscar" aria-expanded="${abierta}" aria-controls="busqueda-slot">${ICONO_BUSCAR}</button>`;

export const buscador = (texto) => `
  <form class="buscador" role="search" id="form-buscar">
    ${ICONO_BUSCAR}
    <input type="search" id="buscar" name="q" placeholder="Buscar productos" aria-label="Buscar productos" autocomplete="off" enterkeyhint="search" value="${esc(texto)}">
    <button type="button" class="borrar" data-borrar-busqueda aria-label="Borrar búsqueda" ${texto ? "" : "hidden"}>${ICONO_CERRAR}</button>
  </form>`;

export const botonCarrito = (unidades) => `
  <button type="button" class="carrito-boton" data-abrir-carrito aria-label="Vender, ${unidades} ${unidades === 1 ? "producto" : "productos"}">
    Vender${unidades ? `<span class="carrito-cuenta" aria-hidden="true">${unidades}</span>` : ""}
  </button>`;

/** Encabezado del catálogo: la inicial del vendedor lleva a su perfil. */
export const avatar = (vendedor) => `
  <a href="/perfil" class="avatar-perfil" data-link aria-label="Mi perfil">${esc(vendedor.nombre.trim().charAt(0).toUpperCase() || "B")}</a>`;

export function cabeceraResultados({ grupo, busqueda, cantidad }) {
  const titulo = busqueda.trim() ? `Resultados para “${esc(busqueda.trim())}”` : esc(grupo);
  return `<h2>${titulo}</h2><p>${cantidad} ${cantidad === 1 ? "producto" : "productos"}</p>`;
}

/** Cuántas unidades del producto ya están en la venta; sin ninguna, no se muestra nada. */
export const marcaCarrito = (boton, unidades) => {
  boton.innerHTML = unidades ? `<span class="en-venta" aria-hidden="true">${unidades}</span>` : "";
  boton.setAttribute("aria-label", `Ver ${boton.dataset.nombre}${unidades ? `, ${unidades} en esta venta` : ""}`);
};

const MAX_PUNTOS = 4;

/** Los primeros colores del modelo; si el que se muestra no está entre ellos, ocupa el último lugar. */
function coloresALaVista(colores, elegidoId) {
  const primeros = colores.slice(0, MAX_PUNTOS);
  if (primeros.some((c) => c.producto.id === elegidoId)) return primeros;
  return [...primeros.slice(0, -1), colores.find((c) => c.producto.id === elegidoId)];
}

/** Colores del modelo al pie de la tarjeta: al tocar uno, la tarjeta cambia. "+N" abre la ficha con todos. */
const puntosColor = (colores, elegidoId) => `
  <div class="chip-vidrio" role="group" aria-label="Colores">${coloresALaVista(colores, elegidoId).map((c) => `
    <button type="button" data-color-tarjeta="${esc(c.producto.id)}" aria-pressed="${c.producto.id === elegidoId}" aria-label="${esc(c.etiqueta)}"><i
      style="background:linear-gradient(135deg, ${c.principal} 50%, ${c.secundario} 50%)"></i></button>`).join("")}${
    colores.length > MAX_PUNTOS ? `<b>+${colores.length - MAX_PUNTOS}</b>` : ""}</div>`;

const etiquetaDe = (p, modelo) => modelo.colores.find((c) => c.producto.id === p.id).etiqueta;

/** `modelo`: variantes del producto (o null). `unidades`: las que ya están en la venta, de cualquier color. */
export const tarjeta = (p, modelo = null, unidades = 0) => `
  <article class="producto">
    <button type="button" class="abrir-producto" data-producto="${esc(p.id)}" data-nombre="${esc(p.nombre)}" aria-haspopup="dialog"
      aria-label="Ver ${esc(p.nombre)}${unidades ? `, ${unidades} en esta venta` : ""}">${unidades ? `<span class="en-venta" aria-hidden="true">${unidades}</span>` : ""}</button>
    <div class="foto">${fotoProducto(p, "")}</div>
    <h3>${esc(modelo?.nombre ?? p.nombre)}</h3>
    ${modelo ? `<p class="producto-tipo solo-lectores">${esc(etiquetaDe(p, modelo))}</p>` : ""}
    <p class="precio">${dinero(precioPublico(p))}</p>
    <p class="producto-gana">Ganás ${dinero(p.comision)}</p>
    <div class="producto-colores">${modelo ? puntosColor(modelo.colores, p.id) : ""}</div>
  </article>`;

/** Pone otro color en una tarjeta ya pintada, sin redibujarla: conserva el foco y los puntitos. */
export function cambiarColor(tarjetaEl, p, modelo) {
  const foto = document.createRange().createContextualFragment(fotoProducto(p, "")).firstElementChild;
  tarjetaEl.querySelector(".foto").firstElementChild.replaceWith(foto);
  aparecer(foto);
  tarjetaEl.querySelector(".precio").textContent = dinero(precioPublico(p));
  tarjetaEl.querySelector(".producto-tipo").textContent = etiquetaDe(p, modelo);
  tarjetaEl.querySelector(".producto-gana").textContent = `Ganás ${dinero(p.comision)}`;
  tarjetaEl.querySelectorAll("[data-color-tarjeta]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.colorTarjeta === p.id)));
  Object.assign(tarjetaEl.querySelector("[data-producto]").dataset, { producto: p.id, nombre: p.nombre });
}

export function sinResultados({ busqueda }) {
  const que = busqueda.trim() ? `No encontramos “${esc(busqueda.trim())}”.` : "No hay productos en esta categoría.";
  return `<div class="vacio">${ICONO_BUSCANDO}<h3>Sin resultados</h3><p>${que}</p><button type="button" class="btn btn-ghost" data-limpiar>Limpiar búsqueda</button></div>`;
}

export const esqueleto = () => `
  <p class="solo-lectores" role="status">Cargando catálogo</p>
${esqueletoCategorias(4)}
  <section class="grid" aria-hidden="true">${Array.from({ length: 8 }, () => `
    <div class="producto esqueleto"><div class="foto"></div><div class="linea"></div><div class="linea corta"></div></div>`).join("")}</section>`;
