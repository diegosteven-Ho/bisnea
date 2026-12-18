import { esc, dinero, fotoProducto, precioPublico } from "./ui.js";
import { ICONO_CARRITO } from "./iconos.js";
import { stepper } from "./carrito-vistas.js";
import { botonDeslizar } from "./deslizar.js";

// Plantillas de la ficha: "clasica" para productos únicos y "colores" para un modelo con variantes.

const cabeceraFicha = `
  <header class="ficha-cab">
    <button type="button" class="ficha-icono" data-cerrar aria-label="Volver al catálogo">←</button>
    <button type="button" class="ficha-icono" data-ver-carrito>${ICONO_CARRITO}<span class="carrito-cuenta" aria-hidden="true"></span></button>
  </header>`;

const pregunta = (vendedor) => (vendedor
  ? `<a class="ficha-lado" data-preguntar target="_blank" rel="noopener"><span>Pregunta</span><span class="ficha-icono" aria-hidden="true">?</span></a>`
  : "<span></span>");

const vistos = (productos) => (productos.length
  ? `<div class="ficha-lado"><span>Vistos</span>${productos.map((p) => `
      <button type="button" class="ficha-mini" data-ver="${esc(p.id)}" aria-label="Ver ${esc(p.nombre)}">${fotoProducto(p, "")}</button>`).join("")}</div>`
  : "<span></span>");

const cantidad = stepper({ cantidad: 1, etiqueta: "Cantidad", id: "cantidad-ficha" });

export const fichaClasica = ({ producto, vendedor, recientes }) => `
  <div class="ficha-card clasica" role="dialog" aria-modal="true" aria-labelledby="titulo-ficha" tabindex="-1">
    ${cabeceraFicha}
    <div class="ficha-titulo"><h2 id="titulo-ficha">${esc(producto.nombre)}</h2><p>${esc(producto.categoria)}</p></div>
    <div class="escenario">
      <span class="ficha-letras" aria-hidden="true">${esc(producto.grupo)}</span>
      <div class="ficha-cantidad"><span aria-hidden="true">Cantidad</span>${cantidad}</div>
      <div class="ficha-foto ${producto.grupo === "Zapatos" ? "inclinada" : ""}">${fotoProducto(producto)}</div>
    </div>
    <div class="ficha-datos">
      ${pregunta(vendedor)}
      <p class="ficha-precio"><span>Precio</span><strong id="precio-ficha">${dinero(precioPublico(producto))}</strong></p>
      ${vistos(recientes)}
    </div>
    <div class="ficha-accion"><p aria-hidden="true">Deslizá para agregar</p>${botonDeslizar(ICONO_CARRITO)}</div>
  </div>`;

export const fichaColores = ({ modelo, vendedor }) => `
  <div class="ficha-card colores" role="dialog" aria-modal="true" aria-labelledby="titulo-ficha" tabindex="-1">
    ${cabeceraFicha}
    <div class="escenario">
      <div class="ficha-foto"></div>
      <div class="muestras" role="group" aria-label="Color">${modelo.colores.map((c) => `
        <button type="button" data-color="${esc(c.producto.id)}" aria-label="${esc(c.etiqueta)}" aria-pressed="false">
          <span style="background:linear-gradient(135deg, ${c.principal} 50%, ${c.secundario} 50%)"></span></button>`).join("")}</div>
      <div class="ficha-progreso" aria-hidden="true"><span></span></div>
    </div>
    <div class="ficha-hoja">
      <h2 id="titulo-ficha">${esc(modelo.nombre)}</h2>
      <p class="ficha-color" role="status"></p>
      <div class="ficha-compra"><strong id="precio-ficha"></strong>${cantidad}</div>
      ${vendedor ? `<a class="ficha-enlace" data-preguntar target="_blank" rel="noopener">Preguntar por WhatsApp</a>` : ""}
      <div class="ficha-accion">${botonDeslizar(ICONO_CARRITO)}</div>
    </div>
  </div>`;
