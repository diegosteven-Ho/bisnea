import { cargarProductos } from "./catalogo.js";
import { esc, dinero, mensajeError, fotoProducto, precioPublico } from "./ui.js";

// Catálogo visto por el vendedor: mismo precio público y cuánto gana por unidad.

function tarjeta(p) {
  return `
    <article class="producto">
      <div class="foto">${fotoProducto(p, "")}</div>
      <div class="info">
        <h3>${esc(p.nombre)}</h3>
        <div class="compra"><span class="precio">${dinero(precioPublico(p))}</span>
        <span class="small acento">Ganás ${dinero(p.comision)}</span></div>
      </div>
    </article>`;
}

export async function renderProductos(vista) {
  vista.innerHTML = `<p class="vacio">Cargando catálogo…</p>`;
  try {
    const productos = await cargarProductos();
    vista.innerHTML = `<section class="grid">${productos.map(tarjeta).join("")}</section>`;
  } catch (error) {
    vista.innerHTML = `<p class="vacio">${esc(mensajeError(error))}</p>`;
  }
  return null;
}
