import { precioPublico, dinero, rutaRecorte } from "./ui.js";

// Catálogo en PDF para mandarle al cliente: foto, nombre y precio. Nunca incluye la ganancia del vendedor.

const JSPDF = "https://esm.sh/jspdf@2.5.2";
const HOJA = { ancho: 210, alto: 297, margen: 12, cabecera: 30, pie: 12 }; // A4, en mm
const COLUMNAS = 3;
const FILAS = 4;
const ESPACIO = 5;
const LADO_FOTO_PX = 480;
const CALIDAD_JPEG = 0.86;
const FOTOS_A_LA_VEZ = 8;
const TINTA = [29, 29, 31];
const GRIS = [110, 110, 115];

const cargarImagen = (src) => new Promise((resolver, rechazar) => {
  const img = new Image();
  img.onload = () => resolver(img);
  img.onerror = () => rechazar(new Error(`No se pudo cargar ${src}`));
  img.src = src;
});

/** Foto sobre blanco en JPEG cuadrado. Si no hay versión sin fondo usa la original; null si ninguna carga. */
async function fotoJpeg(producto) {
  if (!producto.imagen_url) return null;
  const img = await cargarImagen(rutaRecorte(producto.imagen_url))
    .catch(() => cargarImagen(producto.imagen_url))
    .catch((error) => { console.warn(error.message); return null; });
  if (!img) return null;
  const lienzo = Object.assign(document.createElement("canvas"), { width: LADO_FOTO_PX, height: LADO_FOTO_PX });
  const ctx = lienzo.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, LADO_FOTO_PX, LADO_FOTO_PX);
  const escala = Math.min(LADO_FOTO_PX / img.naturalWidth, LADO_FOTO_PX / img.naturalHeight);
  const ancho = img.naturalWidth * escala;
  const alto = img.naturalHeight * escala;
  ctx.drawImage(img, (LADO_FOTO_PX - ancho) / 2, (LADO_FOTO_PX - alto) / 2, ancho, alto);
  return lienzo.toDataURL("image/jpeg", CALIDAD_JPEG);
}

/** Carga las fotos por tandas para no saturar el teléfono. */
async function cargarFotos(productos, alAvanzar) {
  let fotos = [];
  for (let i = 0; i < productos.length; i += FOTOS_A_LA_VEZ) {
    fotos = [...fotos, ...await Promise.all(productos.slice(i, i + FOTOS_A_LA_VEZ).map(fotoJpeg))];
    alAvanzar?.(fotos.length / productos.length);
  }
  return fotos;
}

function pintarMarco(doc, { titulo, vendedor, pagina, paginas }) {
  const derecha = HOJA.ancho - HOJA.margen;
  doc.setTextColor(...TINTA).setFont("helvetica", "bold").setFontSize(20).text(titulo, HOJA.margen, 19);
  doc.setFontSize(10).text(vendedor?.nombre ?? "Bisnea", derecha, 15, { align: "right" });
  doc.setFont("helvetica", "normal").setTextColor(...GRIS);
  if (vendedor) doc.text(`WhatsApp +${vendedor.whatsapp}`, derecha, 20, { align: "right" });
  doc.setFontSize(8.5).text("Bisnea · Pagás al recibir", HOJA.margen, HOJA.alto - 8);
  doc.text(`${pagina} / ${paginas}`, derecha, HOJA.alto - 8, { align: "right" });
}

function pintarProducto(doc, producto, foto, posicion) {
  const ancho = (HOJA.ancho - HOJA.margen * 2 - ESPACIO * (COLUMNAS - 1)) / COLUMNAS;
  const alto = (HOJA.alto - HOJA.cabecera - HOJA.pie - ESPACIO * FILAS) / FILAS;
  const x = HOJA.margen + (posicion % COLUMNAS) * (ancho + ESPACIO);
  const y = HOJA.cabecera + Math.floor(posicion / COLUMNAS) * (alto + ESPACIO);
  const lado = Math.min(ancho, alto - 16);
  if (foto) doc.addImage(foto, "JPEG", x + (ancho - lado) / 2, y, lado, lado);
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...TINTA);
  doc.text(doc.splitTextToSize(producto.nombre, ancho).slice(0, 2), x, y + lado + 4);
  doc.setFont("helvetica", "bold").setFontSize(11).text(dinero(precioPublico(producto)), x, y + lado + 13);
}

/** Devuelve un File listo para descargar o compartir. `alAvanzar` recibe de 0 a 1 mientras cargan las fotos. */
export async function crearCatalogoPdf({ titulo, productos, vendedor, alAvanzar }) {
  const [{ jsPDF }, fotos] = await Promise.all([import(JSPDF), cargarFotos(productos, alAvanzar)]);
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  doc.setProperties({ title: `Catálogo ${titulo}` });
  const porPagina = COLUMNAS * FILAS;
  const paginas = Math.ceil(productos.length / porPagina);
  productos.forEach((producto, i) => {
    const posicion = i % porPagina;
    if (posicion === 0) {
      if (i > 0) doc.addPage();
      pintarMarco(doc, { titulo, vendedor, pagina: i / porPagina + 1, paginas });
    }
    pintarProducto(doc, producto, fotos[i], posicion);
  });
  const nombre = `catalogo-${titulo.toLowerCase().replace(/\s+/g, "-")}.pdf`;
  return new File([doc.output("blob")], nombre, { type: "application/pdf" });
}

export function descargarArchivo(archivo) {
  const url = URL.createObjectURL(archivo);
  Object.assign(document.createElement("a"), { href: url, download: archivo.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const sePuedeCompartir = (archivo) => Boolean(navigator.canShare?.({ files: [archivo] }));
