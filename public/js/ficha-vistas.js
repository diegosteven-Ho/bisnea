import { esc, dinero, fotoProducto, precioPublico } from "./ui.js";
import { ICONO_CHECK } from "./iconos.js";
import { stepper } from "./carrito-vistas.js";
import { describir } from "./descripciones.js";

// Plantillas de la ficha: "clasica" para productos únicos y "colores" para un modelo con variantes.

const cabeceraFicha = (limpia) => `
  <header class="ficha-cab">
    <button type="button" class="ficha-icono" data-cerrar aria-label="Volver al catálogo">←</button>
    ${limpia ? "" : `<button type="button" class="carrito-boton" data-ver-carrito>Ver venta<span class="carrito-cuenta" aria-hidden="true"></span></button>`}
  </header>`;

const descripcion = (producto) => {
  const texto = describir(producto);
  return texto ? `<p class="ficha-desc">${esc(texto)}</p>` : "";
};

// Botón Vender: suma el producto a la venta. Al tocarlo: se llena de color, gira la perilla y se encoge a "Agregado ✓".
const botonAgregar = `
  <button type="button" class="btn-agregar" id="agregar-ficha">
    <span class="ba-relleno" aria-hidden="true"></span>
    <span class="ba-texto">Vender</span>
    <span class="ba-perilla" aria-hidden="true"><i class="ba-giro"></i>${ICONO_CHECK}</span>
  </button>`;

const cantidad = stepper({ cantidad: 1, etiqueta: "Cantidad", id: "cantidad-ficha" });

// Una sola ficha para todos: título arriba, producto en grande, cantidad a la izquierda, precio y botón abajo.
// Si el modelo viene en varios colores, las muestras van a la derecha y el subtítulo dice el color elegido.
const ficha = ({ producto, titulo, subtitulo, muestras = "", limpia = false }) => `
  <div class="ficha-card clasica${muestras ? " con-colores" : ""}${limpia ? " limpia" : ""}" role="dialog" aria-modal="true" aria-labelledby="titulo-ficha" tabindex="-1">
    ${cabeceraFicha(limpia)}
    <div class="ficha-titulo"><h2 id="titulo-ficha">${esc(titulo)}</h2>${subtitulo}${limpia ? "" : descripcion(producto)}</div>
    <div class="escenario">
      <div class="ficha-cantidad"><span aria-hidden="true">Cantidad</span>${cantidad}</div>
      <div class="ficha-foto">${fotoProducto(producto)}</div>
      ${muestras}
      ${producto.imagen_url ? `<button type="button" class="btn btn-ghost btn-small boton-3d" data-3d aria-pressed="false">Ver en 3D</button>` : ""}
    </div>
    <div class="ficha-datos">
      ${limpia ? descripcion(producto) : ""}
      <p class="ficha-precio"><span>Precio</span><strong id="precio-ficha">${dinero(precioPublico(producto))}</strong></p>
      <p class="ficha-precio gana"><span>Ganás</span><strong id="gana-ficha">${dinero(producto.comision)}</strong></p>
    </div>
    <div class="ficha-accion">${botonAgregar}</div>
  </div>`;

export const fichaClasica = ({ producto }) =>
  ficha({ producto, titulo: producto.nombre, subtitulo: `<p>${esc(producto.categoria)}</p>` });

export const fichaColores = ({ modelo, producto }) => ficha({
  producto,
  titulo: modelo.nombre,
  limpia: modelo.fichaLimpia,
  subtitulo: `<p class="ficha-color" role="status"></p>`,
  muestras: `<div class="muestras" role="group" aria-label="Color">${modelo.colores.map((c) => `
    <button type="button" data-color="${esc(c.producto.id)}" aria-label="${esc(c.etiqueta)}" aria-pressed="false">
      <span style="background:linear-gradient(135deg, ${c.principal} 50%, ${c.secundario} 50%)"></span></button>`).join("")}</div>`,
});
