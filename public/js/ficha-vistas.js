import { esc, dinero, fotoProducto, precioPublico } from "./ui.js";
import { ICONO_CARRITO, ICONO_CHECK } from "./iconos.js";
import { stepper } from "./carrito-vistas.js";
import { describir } from "./descripciones.js";

// Plantillas de la ficha: "clasica" para productos únicos y "colores" para un modelo con variantes.

const cabeceraFicha = `
  <header class="ficha-cab">
    <button type="button" class="ficha-icono" data-cerrar aria-label="Volver al catálogo">←</button>
    <button type="button" class="ficha-icono" data-ver-carrito>${ICONO_CARRITO}<span class="carrito-cuenta" aria-hidden="true"></span></button>
  </header>`;

const pregunta = (vendedor) => (vendedor
  ? `<a class="ficha-lado" data-preguntar target="_blank" rel="noopener"><span>Pregunta</span><span class="ficha-icono" aria-hidden="true">?</span></a>`
  : "<span></span>");

const descripcion = (producto) => {
  const texto = describir(producto);
  return texto ? `<p class="ficha-desc">${esc(texto)}</p>` : "";
};

// Botón para agregar al carrito. Al tocarlo: se llena de color, gira la perilla y se encoge a "Agregado ✓".
const botonAgregar = `
  <button type="button" class="btn-agregar" id="agregar-ficha">
    <span class="ba-relleno" aria-hidden="true"></span>
    <span class="ba-icono" aria-hidden="true">${ICONO_CARRITO}</span>
    <span class="ba-texto">Agregar al carrito</span>
    <span class="ba-perilla" aria-hidden="true"><i class="ba-giro"></i>${ICONO_CHECK}</span>
  </button>`;

const cantidad = stepper({ cantidad: 1, etiqueta: "Cantidad", id: "cantidad-ficha" });

// Una sola ficha para todos: título arriba, producto en grande, cantidad a la izquierda, precio y botón abajo.
// Si el modelo viene en varios colores, las muestras van a la derecha y el subtítulo dice el color elegido.
const ficha = ({ producto, titulo, subtitulo, muestras = "", vendedor }) => `
  <div class="ficha-card clasica${muestras ? " con-colores" : ""}" role="dialog" aria-modal="true" aria-labelledby="titulo-ficha" tabindex="-1">
    ${cabeceraFicha}
    <div class="ficha-titulo"><h2 id="titulo-ficha">${esc(titulo)}</h2>${subtitulo}${descripcion(producto)}</div>
    <div class="escenario">
      <span class="ficha-letras" aria-hidden="true">${esc(producto.grupo)}</span>
      <div class="ficha-cantidad"><span aria-hidden="true">Cantidad</span>${cantidad}</div>
      <div class="ficha-foto ${producto.grupo === "Zapatos" ? "inclinada" : ""}">${fotoProducto(producto)}</div>
      ${muestras}
    </div>
    <div class="ficha-datos">
      ${pregunta(vendedor)}
      <p class="ficha-precio"><span>Precio</span><strong id="precio-ficha">${dinero(precioPublico(producto))}</strong></p>
      <span></span>
    </div>
    <div class="ficha-accion">${botonAgregar}</div>
  </div>`;

export const fichaClasica = ({ producto, vendedor }) =>
  ficha({ producto, titulo: producto.nombre, subtitulo: `<p>${esc(producto.categoria)}</p>`, vendedor });

export const fichaColores = ({ modelo, producto, vendedor }) => ficha({
  producto,
  titulo: modelo.nombre,
  subtitulo: `<p class="ficha-color" role="status"></p>`,
  muestras: `<div class="muestras" role="group" aria-label="Color">${modelo.colores.map((c) => `
    <button type="button" data-color="${esc(c.producto.id)}" aria-label="${esc(c.etiqueta)}" aria-pressed="false">
      <span style="background:linear-gradient(135deg, ${c.principal} 50%, ${c.secundario} 50%)"></span></button>`).join("")}</div>`,
  vendedor,
});
