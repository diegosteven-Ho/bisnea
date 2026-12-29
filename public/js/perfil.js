import { pantallaCargando, mostrarAvance } from "./indicadores.js";
import { supabase } from "./supabase.js";
import { productosCargados } from "./catalogo.js";
import { tablaLista, salir } from "./acceso.js";
import { agruparCategorias } from "./catalogo-filtros.js";
import { crearCatalogoPdf, descargarArchivo, sePuedeCompartir } from "./catalogo-pdf.js";
import { esc, toast, mensajeError } from "./ui.js";

// Perfil del vendedor: sus datos básicos y sus catálogos en PDF, uno por categoría.

const DIGITOS_VISIBLES = 4;
const LARGO_LOCAL = 8;

/** "50370000000" → "+503 7000 0000". */
function telefonoLegible(telefono) {
  const local = telefono.slice(-LARGO_LOCAL);
  return `+${telefono.slice(0, -LARGO_LOCAL)} ${local.slice(0, 4)} ${local.slice(4)}`;
}

/** DUI y cuenta van casi tapados: el vendedor suele mostrarle la pantalla al cliente. */
const tapar = (texto) => `•••• ${texto.slice(-DIGITOS_VISIBLES)}`;

async function cargarDatos(tiendaId) {
  const { data, error } = await supabase.from("vendedores_datos").select("dui, banco, numero_cuenta").eq("tienda_id", tiendaId).maybeSingle();
  return tablaLista(error) ? data : null;
}

const dato = ([nombre, valor]) => `<div><dt>${nombre}</dt><dd>${esc(valor)}</dd></div>`;

const ficha = (vendedor, correo, datos) => `
  <header class="perfil-cab"><span class="perfil-inicial" aria-hidden="true">${esc(vendedor.nombre.trim().charAt(0).toUpperCase())}</span>
    <div><h1>${esc(vendedor.nombre)}</h1><p class="muted">Vendedor de Bisnea</p></div></header>
  <dl class="perfil-datos">${[
    ["WhatsApp", telefonoLegible(vendedor.whatsapp)],
    ["Correo", correo],
    // Los vendedores de antes del registro con DUI no tienen estos dos.
    ...(datos ? [["DUI", tapar(datos.dui)], [datos.banco, tapar(datos.numero_cuenta)]] : []),
  ].map(dato).join("")}</dl>`;

const fila = ({ grupo, cantidad }) => `
  <li class="pdf-fila">
    <span><strong>${esc(grupo)}</strong><span class="small muted">${cantidad} productos</span></span>
    <span class="fila">
      <button type="button" class="btn btn-ghost btn-small" data-compartir="${esc(grupo)}" hidden>Compartir</button>
      <button type="button" class="btn btn-suave btn-small" data-pdf="${esc(grupo)}">Descargar PDF</button>
    </span>
  </li>`;

export async function renderPerfil(vista, tienda, sesion) {
  vista.innerHTML = pantallaCargando("Cargando perfil…");
  let productos;
  let datos;
  try {
    [productos, datos] = await Promise.all([productosCargados(), cargarDatos(tienda.id)]);
  } catch (error) {
    vista.innerHTML = `<p class="vacio">${esc(mensajeError(error))}</p>`;
    return null;
  }
  const archivos = new Map();
  vista.innerHTML = `
    <section class="billetera">
      ${ficha(tienda, sesion.user.email, datos)}
      <h2>Catálogos en PDF</h2>
      <p class="muted">Mandáselos a tus clientes. Llevan tu nombre y tu WhatsApp, y no muestran cuánto ganás.</p>
      <ul class="pdf-lista">${agruparCategorias(productos).map(fila).join("")}</ul>
      <button type="button" class="btn btn-ghost btn-grande perfil-salir" data-salir>Salir de mi cuenta</button>
    </section>`;
  vista.querySelector("[data-salir]").addEventListener("click", salir);

  const descargar = async (boton) => {
    const grupo = boton.dataset.pdf;
    const avance = mostrarAvance(boton, "Creando");
    let bien = false;
    try {
      const archivo = archivos.get(grupo)
        ?? await crearCatalogoPdf({ titulo: grupo, productos: productos.filter((p) => p.grupo === grupo), vendedor: tienda, alAvanzar: avance.avanzar });
      archivos.set(grupo, archivo);
      descargarArchivo(archivo);
      boton.previousElementSibling.hidden = !sePuedeCompartir(archivo);
      bien = true;
    } catch (error) {
      console.error(error);
      toast("No se pudo crear el PDF. Probá de nuevo.", "error");
    }
    avance.terminar(bien);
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
