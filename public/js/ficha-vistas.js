import { esc, dinero, precioPublico } from "./ui.js";
import { ICONO_CHECK } from "./iconos.js";
import { stepper } from "./carrito-vistas.js";
import { describir } from "./descripciones.js";

// Plantilla de la ficha y su contenido, que cambia al elegir otro color u otro zapato.

const cabeceraFicha = `
  <header class="ficha-cab">
    <button type="button" class="ficha-icono" data-cerrar aria-label="Volver al catálogo">←</button>
    <button type="button" class="carrito-boton" data-ver-carrito hidden>Ver venta<span class="carrito-cuenta" aria-hidden="true"></span></button>
  </header>`;

// Botón Vender: suma el producto a la venta. Al tocarlo: se llena de color, gira la perilla y se encoge a "Agregado ✓".
const botonAgregar = `
  <button type="button" class="btn-agregar" id="agregar-ficha">
    <span class="ba-relleno" aria-hidden="true"></span>
    <span class="ba-texto">Vender</span>
    <span class="ba-perilla" aria-hidden="true"><i class="ba-giro"></i>${ICONO_CHECK}</span>
  </button>`;

const cantidad = stepper({ cantidad: 1, etiqueta: "Cantidad", id: "cantidad-ficha" });

const muestrasDe = (modelo) => modelo.colores.map((c) => `
  <button type="button" data-color="${esc(c.producto.id)}" aria-label="${esc(c.etiqueta)}" aria-pressed="false">
    <span style="background:linear-gradient(135deg, ${c.principal} 50%, ${c.secundario} 50%)"></span></button>`).join("");

/** Lo que cambia de un producto a otro dentro de la misma ficha. `modelo` es null si el producto es único. */
export function contenidoFicha(producto, modelo) {
  const color = modelo?.colores.find((c) => c.producto.id === producto.id);
  return {
    titulo: modelo?.nombre ?? producto.nombre,
    subtitulo: color?.etiqueta ?? producto.categoria,
    muestras: modelo ? muestrasDe(modelo) : "",
    descripcion: describir(producto),
  };
}

// Una sola ficha para todos, de arriba abajo: título, producto, colores, descripción, precio con cantidad y botón.
// En computadora el producto va a la izquierda y lo demás, en el mismo orden, a la derecha.
// `conCajas`: los zapatos van dentro de su caja y se pasa de uno a otro deslizando.
export const ficha = ({ producto, limpia, conCajas }) => `
  <div class="ficha-card${limpia && !conCajas ? " limpia" : ""}${conCajas ? " con-cajas" : ""}" role="dialog" aria-modal="true" aria-labelledby="titulo-ficha" tabindex="-1">
    ${cabeceraFicha}
    <div class="ficha-titulo"><h2 id="titulo-ficha"></h2><p class="ficha-color" role="status"></p></div>
    <div class="escenario">
      ${conCajas ? `<div class="cajas" role="group" aria-label="Zapatos"></div>` : ""}
      <div class="ficha-foto"></div>
      ${producto.imagen_url ? `<button type="button" class="btn btn-ghost btn-small boton-3d" data-3d aria-pressed="false">Ver en 3D</button>` : ""}
    </div>
    <div class="ficha-info">
      <div class="muestras" role="group" aria-label="Color"></div>
      <p class="ficha-desc"></p>
      <div class="ficha-datos">
        <p class="ficha-precio"><span>Precio</span><strong id="precio-ficha">${dinero(precioPublico(producto))}</strong></p>
        <p class="ficha-precio gana"><span>Ganás</span><strong id="gana-ficha">${dinero(producto.comision)}</strong></p>
        ${cantidad}
      </div>
      ${botonAgregar}
    </div>
  </div>`;
