import { supabase } from "./supabase.js";
import { vaciar, total } from "./carrito.js";
import { esc, dinero, mensajeError, soloDigitos } from "./ui.js";
import { cabecera } from "./carrito-vistas.js";

// Datos de entrega y pago de la compra. `vendedor` es null cuando la venta es directa de Bisnea.

const textoMetodo = (metodo) => (metodo === "tarjeta" ? "tarjeta" : "efectivo");
const renglon = (l) => `${l.cantidad} x ${l.nombre} (${dinero(l.subtotal)})`;

function mensajeWhatsApp(vendedor, resultado, form) {
  return [
    `¡Hola ${vendedor.nombre}! Hice un pedido en Bisnea.`,
    `Pedido: ${resultado.id.slice(0, 8)}`,
    "Productos:",
    ...resultado.productos.map((p) => `- ${renglon(p)}`),
    `Total a pagar al recibir: ${dinero(resultado.total)} (${textoMetodo(form.metodo)})`,
    `Nombre: ${form.nombre}`,
    `Dirección: ${form.direccion}`,
  ].join("\n");
}

function confirmacion(vendedor, resultado, form) {
  const cierre = vendedor
    ? `<p class="muted">Confirmalo por WhatsApp con ${esc(vendedor.nombre)} para que lo despachemos.</p>
      <div class="fila">
        <a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/${esc(vendedor.whatsapp)}?text=${encodeURIComponent(mensajeWhatsApp(vendedor, resultado, form))}">Confirmar por WhatsApp</a>
        <button type="button" class="btn btn-ghost" data-cerrar>Seguir viendo</button>
      </div>`
    : `<p class="muted">Te escribimos al ${esc(form.telefono)} para confirmarlo antes de despachar.</p>
      <button type="button" class="btn" data-cerrar>Seguir viendo</button>`;
  return `
    ${cabecera("Pedido recibido")}
    <div class="confirmacion">
      <ul class="resumen-compra">${resultado.productos.map((p) => `<li><span>${esc(p.cantidad)} × ${esc(p.nombre)}</span><span class="num">${dinero(p.subtotal)}</span></li>`).join("")}</ul>
      <p class="total-fila">Total contra entrega <strong class="num">${dinero(resultado.total)}</strong></p>
      ${cierre}
    </div>`;
}

const formulario = () => `
  <form id="form-pedido">
    <label>Tu nombre <input name="nombre" required minlength="2" maxlength="80" autocomplete="name" enterkeyhint="next"></label>
    <label>Tu WhatsApp <input name="telefono" type="tel" required inputmode="tel" placeholder="7777 7777" autocomplete="tel-national" enterkeyhint="next" aria-describedby="error-telefono">
      <span class="error-campo" id="error-telefono" role="alert"></span></label>
    <label>Dirección de entrega <textarea name="direccion" required minlength="5" maxlength="300" rows="3" autocomplete="street-address"></textarea></label>
    <fieldset class="pagos">
      <legend>¿Cómo vas a pagar al recibir?</legend>
      <label class="pago-op elegida"><input type="radio" name="metodo" value="efectivo" checked> <strong>Efectivo</strong></label>
      <label class="pago-op"><input type="radio" name="metodo" value="tarjeta"> <strong>Tarjeta</strong></label>
    </fieldset>
    <p class="small muted">Te confirmamos por WhatsApp antes de despachar.</p>
  </form>`;

/** Pinta el paso de datos dentro de `contenedor`. `alConfirmar` avisa que ya no se debe repintar el carrito. */
export function renderPedido(contenedor, { lineas, vendedor, alVolver, alConfirmar }) {
  const suma = total(lineas);
  contenedor.innerHTML = `
    ${cabecera("Tus datos", { volver: true })}
    <div class="panel-cuerpo">
      <ul class="resumen-compra">${lineas.map((l) => `<li><span>${l.cantidad} × ${esc(l.producto.nombre)}</span><span class="num">${dinero(l.subtotal)}</span></li>`).join("")}</ul>
      <p class="total-fila">Total al recibir <strong class="num">${dinero(suma)}</strong></p>
      ${formulario()}
    </div>
    <div class="panel-pie"><p class="error-campo" id="error-pedido" role="alert"></p><button type="submit" form="form-pedido" class="btn btn-grande" id="enviar-pedido">Hacer pedido · ${dinero(suma)}</button></div>`;
  contenedor.querySelector("#titulo-carrito").focus();
  contenedor.querySelector("[data-volver]").addEventListener("click", alVolver);

  const form = contenedor.querySelector("form");
  form.querySelectorAll('input[name="metodo"]').forEach((r) => r.addEventListener("change", () =>
    form.querySelectorAll(".pago-op").forEach((l) => l.classList.toggle("elegida", l.contains(form.querySelector('input[name="metodo"]:checked'))))));

  const errorTelefono = form.querySelector("#error-telefono");
  const errorPedido = contenedor.querySelector("#error-pedido");
  const marcarTelefono = (mensaje) => {
    errorTelefono.textContent = mensaje;
    form.telefono.setAttribute("aria-invalid", String(Boolean(mensaje)));
  };
  form.telefono.addEventListener("input", () => marcarTelefono(""));

  let enviando = false;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (enviando) return;
    const datos = Object.fromEntries(new FormData(form));
    const entrega = {
      nombre: datos.nombre.trim(),
      telefono: soloDigitos(datos.telefono),
      direccion: datos.direccion.trim(),
      metodo: textoMetodo(datos.metodo),
    };
    errorPedido.textContent = "";
    if (entrega.telefono.length < 8) {
      marcarTelefono("Escribí un WhatsApp de 8 dígitos, por ejemplo 7777 7777.");
      return form.telefono.focus();
    }

    enviando = true;
    const boton = contenedor.querySelector("#enviar-pedido");
    boton.disabled = true;
    const { data, error } = await supabase.rpc("crear_compra", {
      p_items: lineas.map((l) => ({ producto: l.producto.id, cantidad: l.cantidad })),
      p_nombre: entrega.nombre, p_telefono: entrega.telefono, p_direccion: entrega.direccion, p_metodo: entrega.metodo,
      p_vendedor: vendedor?.slug ?? null,
    });
    enviando = false;
    if (error) {
      // El carrito y lo escrito se conservan para reintentar.
      boton.disabled = false;
      errorPedido.textContent = mensajeError(error);
      return;
    }
    alConfirmar();
    vaciar();
    contenedor.innerHTML = confirmacion(vendedor, data, entrega);
    contenedor.querySelector("#titulo-carrito").focus();
  });
}
