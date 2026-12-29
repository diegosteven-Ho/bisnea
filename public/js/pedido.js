import { ocupar } from "./indicadores.js";
import { confirmarEnGrande } from "./animaciones.js";
import { supabase } from "./supabase.js";
import { vaciar, total, ganancia } from "./carrito.js";
import { esc, dinero, mensajeError, soloDigitos, whatsappInternacional } from "./ui.js";
import { tablaLista } from "./acceso.js";
import { gananciasVisibles } from "./privacidad.js";
import { cabecera, filaGanancia } from "./carrito-vistas.js";

// Datos del cliente: los llena el vendedor. Siempre es contra entrega y en efectivo.
// `vendedor` es null cuando la venta es directa de Bisnea.

const METODO = "efectivo";

function mensajeWhatsApp(vendedor, resultado, form) {
  return [
    `¡Hola ${form.nombre}! ${vendedor ? `Soy ${vendedor.nombre}, de Bisnea.` : "Te escribimos de Bisnea."} Este es tu pedido:`,
    ...resultado.productos.map((p) => `- ${p.cantidad} x ${p.nombre} (${dinero(p.subtotal)})`),
    `Total a pagar al recibir: ${dinero(resultado.total)}`,
    form.punto ? resultado.direccion : `Dirección: ${form.direccion}`,
    "¿Todo correcto?",
  ].join("\n");
}

function confirmacion(vendedor, resultado, form, gana) {
  const enlace = `https://wa.me/${whatsappInternacional(form.telefono)}?text=${encodeURIComponent(mensajeWhatsApp(vendedor, resultado, form))}`;
  return `
    ${cabecera("Venta registrada")}
    <div class="confirmacion">
      <ul class="resumen-compra">${resultado.productos.map((p) => `<li><span>${esc(p.cantidad)} × ${esc(p.nombre)}</span><span class="num">${dinero(p.subtotal)}</span></li>`).join("")}</ul>
      <p class="total-fila">Total contra entrega <strong class="num">${dinero(resultado.total)}</strong></p>
      ${filaGanancia(gana)}
      <p class="muted">Confirmala con ${esc(form.nombre)} antes de despachar.</p>
      <div class="fila">
        <a class="btn btn-wa" target="_blank" rel="noopener" href="${esc(enlace)}">Confirmar por WhatsApp</a>
        <button type="button" class="btn btn-ghost" data-cerrar data-ver-productos>Seguir vendiendo</button>
      </div>
    </div>`;
}

async function cargarPuntos() {
  const { data, error } = await supabase.from("puntos_recogida").select("id, nombre, direccion, horario").eq("activo", true).order("nombre");
  return tablaLista(error) ? data : [];
}

/** Elegir entre domicilio y recoger; solo aparece si el dueño tiene puntos activos. */
const eleccionEntrega = (puntos) => `
  <div class="tabs" role="group" aria-label="Entrega">
    <button type="button" data-entrega="domicilio" aria-pressed="true">A domicilio</button>
    <button type="button" data-entrega="punto" aria-pressed="false">Recoge en punto</button></div>
  <label data-solo="punto" hidden>Punto de recogida <select name="punto" disabled>${puntos.map((p) =>
    `<option value="${esc(p.id)}">${esc(p.nombre)} · ${esc(p.direccion)}${p.horario ? ` (${esc(p.horario)})` : ""}</option>`).join("")}</select></label>`;

const formulario = () => `
  <form id="form-pedido">
    <label>Nombre del cliente <input name="nombre" required minlength="2" maxlength="80" autocomplete="off" enterkeyhint="next"></label>
    <label>WhatsApp del cliente <input name="telefono" type="tel" required inputmode="tel" placeholder="7777 7777" autocomplete="off" enterkeyhint="next" aria-describedby="error-telefono">
      <span class="error-campo" id="error-telefono" role="alert"></span></label>
    <div id="entrega"></div>
    <label data-solo="domicilio">Dirección de entrega <textarea name="direccion" required minlength="5" maxlength="300" rows="3" autocomplete="off"></textarea></label>
    <p class="small muted">Pago contra entrega: el cliente paga en efectivo al recibir.</p>
  </form>`;

/** Pinta el paso de datos dentro de `contenedor`. `alConfirmar` avisa que ya no se debe repintar la venta. */
export function renderPedido(contenedor, { lineas, vendedor, alVolver, alConfirmar }) {
  const suma = total(lineas);
  const gana = vendedor ? dinero(ganancia(lineas)) : "";
  contenedor.innerHTML = `
    ${cabecera("Datos del cliente", { volver: true })}
    <div class="panel-cuerpo">
      <ul class="resumen-compra">${lineas.map((l) => `<li><span>${l.cantidad} × ${esc(l.producto.nombre)}</span><span class="num">${dinero(l.subtotal)}</span></li>`).join("")}</ul>
      <p class="total-fila">Total contra entrega <strong class="num">${dinero(suma)}</strong></p>
      ${filaGanancia(gana)}
      ${formulario()}
    </div>
    <div class="panel-pie"><p class="error-campo" id="error-pedido" role="alert"></p><button type="submit" form="form-pedido" class="btn btn-grande" id="enviar-pedido">Registrar venta · ${dinero(suma)}</button></div>`;
  contenedor.querySelector("#titulo-carrito").focus();
  contenedor.querySelector("[data-volver]").addEventListener("click", alVolver);

  const form = contenedor.querySelector("form");

  cargarPuntos().then((puntos) => {
    if (puntos.length) form.querySelector("#entrega").innerHTML = eleccionEntrega(puntos);
  }).catch((error) => { errorPedido.textContent = mensajeError(error); });
  form.addEventListener("click", (e) => {
    const elegida = e.target.closest("[data-entrega]")?.dataset.entrega;
    if (!elegida) return;
    form.querySelectorAll("[data-entrega]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.entrega === elegida)));
    // Un campo desactivado no se valida ni se envía.
    form.querySelectorAll("[data-solo]").forEach((campo) => {
      campo.hidden = campo.dataset.solo !== elegida;
      campo.querySelector("select, textarea").disabled = campo.hidden;
    });
  });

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
      direccion: datos.direccion?.trim() ?? "",
      punto: datos.punto ?? null,
    };
    errorPedido.textContent = "";
    if (entrega.telefono.length < 8) {
      marcarTelefono("Escribí un WhatsApp de 8 dígitos, por ejemplo 7777 7777.");
      return form.telefono.focus();
    }

    enviando = true;
    const boton = contenedor.querySelector("#enviar-pedido");
    const liberar = ocupar(boton, "Registrando");
    const { data, error } = await supabase.rpc("crear_compra", {
      p_items: lineas.map((l) => ({ producto: l.producto.id, cantidad: l.cantidad })),
      p_nombre: entrega.nombre, p_telefono: entrega.telefono, p_direccion: entrega.direccion, p_metodo: METODO,
      p_vendedor: vendedor?.slug ?? null,
      ...(entrega.punto ? { p_punto: entrega.punto } : {}),
    });
    enviando = false;
    if (error) {
      // La venta y lo escrito se conservan para reintentar.
      liberar();
      errorPedido.textContent = mensajeError(error);
      return;
    }
    alConfirmar();
    vaciar();
    confirmarEnGrande(boton, {
      monto: gana && gananciasVisibles() ? `Ganás ${gana}` : dinero(suma),
      texto: `Venta registrada para ${entrega.nombre}`,
      alCubrir: () => {
        contenedor.innerHTML = confirmacion(vendedor, data, entrega, gana);
        contenedor.querySelector("#titulo-carrito").focus();
      },
    });
  });
}
