import { supabase } from "./supabase.js";
import { celebrar } from "./animaciones.js";
import { esc, dinero, toast, mensajeError, fotoProducto, soloDigitos } from "./ui.js";

const MAX_CANTIDAD = 20;

async function cargarTienda(slug) {
  const { data: tienda, error } = await supabase
    .from("tiendas").select("id, nombre, slug, whatsapp").eq("slug", slug).maybeSingle();
  if (error) throw error;
  if (!tienda) return null;

  const { data: items, error: errItems } = await supabase
    .from("tienda_productos")
    .select("margen, productos(id, nombre, categoria, precio_base, imagen_url, emoji, catalogos(nombre))")
    .eq("tienda_id", tienda.id);
  if (errItems) throw errItems;

  const productos = (items || [])
    .filter((i) => i.productos)
    .map((i) => ({ ...i.productos, precio: Number(i.productos.precio_base) + Number(i.margen) }));
  return { ...tienda, productos };
}

function tarjeta(p) {
  return `
    <article class="card producto">
      <div class="foto">${fotoProducto(p)}</div>
      <div class="info">
        <span class="chip">${esc(p.catalogos?.nombre || p.categoria)}</span>
        <h3>${esc(p.nombre)}</h3>
        <span class="precio">${dinero(p.precio)}</span>
        <button class="btn btn-naranja btn-small" data-pedir="${esc(p.id)}">Pedir</button>
      </div>
    </article>`;
}

function mensajeWhatsApp(tienda, resultado, form) {
  return [
    `¡Hola ${tienda.nombre}! Hice un pedido en Bisnea 🧢`,
    `Pedido: ${resultado.id.slice(0, 8)}`,
    `Producto: ${resultado.producto} x${form.cantidad}`,
    `Total a pagar al recibir: ${dinero(resultado.total)} (${form.metodo === "tarjeta" ? "tarjeta" : "efectivo"})`,
    `Nombre: ${form.nombre}`,
    `Dirección: ${form.direccion}`,
  ].join("\n");
}

function abrirPedido(tienda, producto) {
  const modal = document.createElement("div");
  modal.className = "modal";
  modal.innerHTML = `
    <div class="card" role="dialog" aria-modal="true" aria-labelledby="titulo-pedido">
      <h2 id="titulo-pedido">${esc(producto.nombre)}</h2>
      <p class="precio">${dinero(producto.precio)}</p>
      <form id="form-pedido">
        <label>Tu nombre <input name="nombre" required minlength="2" maxlength="80" autocomplete="name"></label>
        <label>Tu WhatsApp <input name="telefono" required inputmode="tel" placeholder="7777 7777" autocomplete="tel"></label>
        <label>Dirección de entrega <textarea name="direccion" required minlength="5" maxlength="300" rows="2"></textarea></label>
        <label>Cantidad <input name="cantidad" type="number" min="1" max="${MAX_CANTIDAD}" value="1" required></label>
        <fieldset class="pagos">
          <legend class="small">¿Cómo vas a pagar al recibir?</legend>
          <label class="pago-op elegida"><input type="radio" name="metodo" value="efectivo" checked> <strong>💵 Efectivo</strong></label>
          <label class="pago-op"><input type="radio" name="metodo" value="tarjeta"> <strong>💳 Tarjeta</strong></label>
        </fieldset>
        <p class="small muted">Te confirmamos por WhatsApp antes de despachar.</p>
        <div class="fila entre">
          <button type="button" class="btn btn-ghost" data-cerrar>Cancelar</button>
          <button class="btn btn-naranja" type="submit">Hacer pedido</button>
        </div>
      </form>
    </div>`;
  document.body.appendChild(modal);
  const cerrar = () => modal.remove();
  modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target.closest("[data-cerrar]")) cerrar();
  });
  modal.querySelector("input").focus();
  modal.querySelectorAll('input[name="metodo"]').forEach((r) => r.addEventListener("change", () =>
    modal.querySelectorAll(".pago-op").forEach((l) => l.classList.toggle("elegida", l.contains(modal.querySelector('input[name="metodo"]:checked'))))));

  modal.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(e.target));
    const form = {
      nombre: datos.nombre.trim(),
      telefono: soloDigitos(datos.telefono),
      direccion: datos.direccion.trim(),
      cantidad: Math.min(MAX_CANTIDAD, Math.max(1, parseInt(datos.cantidad, 10) || 1)),
      metodo: datos.metodo === "tarjeta" ? "tarjeta" : "efectivo",
    };
    if (form.telefono.length < 8) return toast("Escribí un WhatsApp válido (8 dígitos).", "error");

    const boton = e.target.querySelector("[type=submit]");
    boton.disabled = true;
    const { data, error } = await supabase.rpc("crear_pedido", {
      p_slug: tienda.slug, p_producto: producto.id, p_cantidad: form.cantidad,
      p_nombre: form.nombre, p_telefono: form.telefono, p_direccion: form.direccion, p_metodo: form.metodo,
    });
    boton.disabled = false;
    if (error) return toast(mensajeError(error), "error");

    celebrar(boton);
    const texto = encodeURIComponent(mensajeWhatsApp(tienda, data, form));
    modal.querySelector(".card").innerHTML = `
      <h2>¡Pedido recibido! 🎉</h2>
      <p>Total contra entrega: <strong>${dinero(data.total)}</strong></p>
      <p class="muted">Confirmalo por WhatsApp para que lo despachemos.</p>
      <div class="fila">
        <a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/${esc(tienda.whatsapp)}?text=${texto}">Confirmar por WhatsApp</a>
        <button class="btn btn-ghost" data-cerrar>Seguir viendo</button>
      </div>`;
  });
}

// Presence de Realtime: cuántas personas están viendo la tienda ahora.
function contarVisitantes(slug, onCambio) {
  const canal = supabase.channel(`tienda:${slug}`, { config: { presence: { key: crypto.randomUUID() } } });
  canal
    .on("presence", { event: "sync" }, () => onCambio(Object.keys(canal.presenceState()).length))
    .subscribe(async (estado) => {
      if (estado === "SUBSCRIBED") await canal.track({ desde: new Date().toISOString() });
    });
  return () => supabase.removeChannel(canal);
}

export async function renderTienda(app, slug) {
  app.innerHTML = `<p class="vacio">Cargando tienda…</p>`;
  let tienda;
  try {
    tienda = await cargarTienda(slug);
  } catch (error) {
    app.innerHTML = `<p class="vacio">No pudimos cargar la tienda. ${esc(mensajeError(error))}</p>`;
    return null;
  }
  if (!tienda) {
    app.innerHTML = `<div class="vacio"><h2>Esta tienda no existe</h2><a class="btn" href="/panel" data-link>Abrí la tuya</a></div>`;
    return null;
  }
  document.title = `${tienda.nombre} · Bisnea`;

  app.innerHTML = `
    <section class="tienda-head">
      <h1>${esc(tienda.nombre)}</h1>
      <p>Pagás al recibir · Entrega con Xpress · <span class="viendo" id="viendo">1 viendo ahora</span></p>
    </section>
    ${tienda.productos.length
      ? `<section class="grid">${tienda.productos.map(tarjeta).join("")}</section>`
      : `<p class="vacio">Esta tienda todavía no tiene productos.</p>`}
    <p class="small muted" style="text-align:center;margin-top:2rem">Tienda creada con <a href="/" data-link>Bisnea</a> · vendé sin inventario</p>`;

  const alPedir = (e) => {
    const boton = e.target.closest("[data-pedir]");
    if (!boton) return;
    const producto = tienda.productos.find((p) => p.id === boton.dataset.pedir);
    if (producto) abrirPedido(tienda, producto);
  };
  app.addEventListener("click", alPedir);

  const quitarPresencia = contarVisitantes(slug, (n) => {
    const el = document.getElementById("viendo");
    if (el) el.textContent = `${n} ${n === 1 ? "persona viendo" : "personas viendo"} ahora`;
  });
  return () => {
    app.removeEventListener("click", alPedir);
    quitarPresencia();
  };
}
