import { cargarProductos } from "./catalogo.js";
import { agruparCategorias } from "./catalogo-filtros.js";
import { crearCatalogoPdf, descargarArchivo, sePuedeCompartir } from "./catalogo-pdf.js";
import { esc, toast, mensajeError } from "./ui.js";

// Catálogos en PDF, uno por categoría, con el nombre y WhatsApp del vendedor.

const fila = ({ grupo, cantidad }) => `
  <li class="pdf-fila">
    <span><strong>${esc(grupo)}</strong><span class="small muted">${cantidad} productos</span></span>
    <span class="fila">
      <button type="button" class="btn btn-ghost btn-small" data-compartir="${esc(grupo)}" hidden>Compartir</button>
      <button type="button" class="btn btn-small" data-pdf="${esc(grupo)}">Descargar PDF</button>
    </span>
  </li>`;

export async function renderCompartir(vista, tienda) {
  vista.innerHTML = `<p class="vacio">Cargando catálogos…</p>`;
  let productos;
  try {
    productos = await cargarProductos();
  } catch (error) {
    vista.innerHTML = `<p class="vacio">${esc(mensajeError(error))}</p>`;
    return null;
  }
  const archivos = new Map();
  vista.innerHTML = `
    <section class="billetera">
      <h1 class="titulo-pantalla">Catálogos en PDF</h1>
      <p class="muted">Mandáselos a tus clientes. Llevan tu nombre y tu WhatsApp, y no muestran cuánto ganás.</p>
      <ul class="pdf-lista">${agruparCategorias(productos).map(fila).join("")}</ul>
    </section>`;

  const descargar = async (boton) => {
    const grupo = boton.dataset.pdf;
    boton.disabled = true;
    boton.textContent = "Creando…";
    try {
      const archivo = archivos.get(grupo)
        ?? await crearCatalogoPdf({ titulo: grupo, productos: productos.filter((p) => p.grupo === grupo), vendedor: tienda });
      archivos.set(grupo, archivo);
      descargarArchivo(archivo);
      boton.previousElementSibling.hidden = !sePuedeCompartir(archivo);
    } catch (error) {
      console.error(error);
      toast("No se pudo crear el PDF. Probá de nuevo.", "error");
    }
    boton.disabled = false;
    boton.textContent = "Descargar PDF";
  };
  const compartir = async (grupo) => {
    try {
      await navigator.share({ files: [archivos.get(grupo)], title: `Catálogo ${grupo}` });
    } catch (error) {
      if (error.name !== "AbortError") toast("No se pudo compartir. Descargalo y mandalo por WhatsApp.", "error");
    }
  };
  vista.querySelector(".pdf-lista").addEventListener("click", (e) => {
    const pdf = e.target.closest("[data-pdf]");
    if (pdf) return descargar(pdf);
    const boton = e.target.closest("[data-compartir]");
    if (boton) compartir(boton.dataset.compartir);
  });
  return null;
}
