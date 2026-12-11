import { supabase } from "./supabase.js";
import { esc, dinero, toast, mensajeError, fotoProducto } from "./ui.js";

const MARGEN_INICIAL = 5;
const DURACION_VUELO_MS = 650;
const SIN_MOVIMIENTO = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

async function cargarDatos(tiendaId) {
  const [catalogos, mios] = await Promise.all([
    supabase.from("catalogos")
      .select("id, nombre, descripcion, productos(id, nombre, categoria, precio_base, imagen_url, emoji)")
      .order("nombre"),
    supabase.from("tienda_productos").select("producto_id, margen").eq("tienda_id", tiendaId),
  ]);
  if (catalogos.error) throw catalogos.error;
  if (mios.error) throw mios.error;
  const margenes = new Map(mios.data.map((m) => [m.producto_id, Number(m.margen)]));
  return { catalogos: catalogos.data, margenes };
}

function tarjeta(p, margen, yaVisible = false) {
  const enTienda = margen !== undefined;
  const base = Number(p.precio_base);
  return `
    <article class="card producto ${enTienda ? "en-tienda" : ""} ${yaVisible ? "visible" : ""}" data-id="${esc(p.id)}">
      <div class="foto">${fotoProducto(p)}${enTienda ? `<span class="check" aria-hidden="true">✓</span>` : ""}</div>
      <div class="info">
        <h3>${esc(p.nombre)}</h3>
        <span class="small muted">Precio Bisnea ${dinero(base)}</span>
        ${enTienda ? `
          <label class="small">Tu ganancia ($)
            <input type="number" min="0" max="1000" step="0.5" value="${margen}" data-margen></label>
          <span class="precio">Tu cliente paga ${dinero(base + margen)}</span>
          <button class="btn btn-ghost btn-small" data-quitar>Quitar</button>`
        : `<span class="small muted">Ganás ${dinero(MARGEN_INICIAL)} por venta</span>
           <button class="btn btn-small" data-agregar>Agregar a mi tienda</button>`}
      </div>
    </article>`;
}

const usadosEn = (c, margenes) => c.productos.filter((p) => margenes.has(p.id)).length;

function seccionCatalogo(c, margenes) {
  return `
    <section style="margin:1.5rem 0" data-catalogo="${esc(c.id)}">
      <div class="fila entre"><h2>${esc(c.nombre)}</h2>
        <span class="chip chip-naranja" data-usados>${usadosEn(c, margenes)} de ${c.productos.length} en tu tienda</span></div>
      <p class="muted">${esc(c.descripcion)}</p>
      <div class="grid">${c.productos.map((p) => tarjeta(p, margenes.get(p.id))).join("")}</div>
    </section>`;
}

function resumenTienda(catalogos, margenes) {
  const productos = catalogos.flatMap((c) => c.productos).filter((p) => margenes.has(p.id));
  const fotos = productos.slice(-3).map((p) => `<span class="mini-foto">${fotoProducto(p)}</span>`).join("");
  return { cantidad: productos.length, fotos };
}

// Barra flotante tipo carrito: muestra lo que ya está en la tienda.
function barra(tienda, resumen) {
  return `
    <div class="carrito ${resumen.cantidad ? "" : "oculto"}" id="carrito">
      <span class="carrito-fotos">${resumen.fotos}</span>
      <span class="carrito-texto"><strong><span id="carrito-num">${resumen.cantidad}</span> en tu tienda</strong>
        <span class="small">Listo para compartir</span></span>
      <a class="btn btn-small carrito-btn" href="/t/${esc(tienda.slug)}" data-link>Ver mi tienda</a>
    </div>`;
}

function volarAlCarrito(card) {
  const origen = card.querySelector(".foto img, .foto span");
  const destino = document.getElementById("carrito");
  if (!origen || !destino || SIN_MOVIMIENTO) return Promise.resolve();
  const a = origen.getBoundingClientRect();
  const b = destino.getBoundingClientRect();
  const clon = origen.cloneNode(true);
  Object.assign(clon.style, {
    position: "fixed", left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`,
    borderRadius: "18px", objectFit: "cover", zIndex: 70, pointerEvents: "none", boxShadow: "0 20px 50px rgba(0,0,0,.2)",
  });
  document.body.appendChild(clon);
  const dx = b.left + 28 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const vuelo = clon.animate([
    { transform: "translate(0,0) scale(1)", opacity: 1 },
    { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 120}px) scale(.55)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${dx}px, ${dy}px) scale(.12)`, opacity: 0.4 },
  ], { duration: DURACION_VUELO_MS, easing: "cubic-bezier(.5,0,.3,1)" });
  return vuelo.finished.then(() => clon.remove());
}

function rebotar(el) {
  if (!el || SIN_MOVIMIENTO) return;
  el.animate([{ transform: "scale(1)" }, { transform: "scale(1.08)" }, { transform: "scale(.97)" }, { transform: "scale(1)" }],
    { duration: 450, easing: "ease-out" });
}

export async function renderProductos(vista, tienda) {
  vista.innerHTML = `<p class="vacio">Cargando catálogos…</p>`;
  let estado;
  try {
    estado = await cargarDatos(tienda.id);
  } catch (error) {
    vista.innerHTML = `<p class="vacio">${esc(mensajeError(error))}</p>`;
    return null;
  }

  vista.innerHTML = `
    <p class="muted">Elegí productos de los catálogos compartidos y poné tu ganancia. No comprás nada por adelantado.</p>
    ${estado.catalogos.map((c) => seccionCatalogo(c, estado.margenes)).join("")}
    ${barra(tienda, resumenTienda(estado.catalogos, estado.margenes))}`;

  const producto = (id) => estado.catalogos.flatMap((c) => c.productos).find((p) => p.id === id);

  // Actualiza solo la tarjeta, el contador del catálogo y la barra: sin repintar todo.
  const refrescar = (id) => {
    const card = vista.querySelector(`[data-id="${CSS.escape(id)}"]`);
    if (card) card.outerHTML = tarjeta(producto(id), estado.margenes.get(id), true);
    estado.catalogos.forEach((c) => {
      const chip = vista.querySelector(`[data-catalogo="${CSS.escape(c.id)}"] [data-usados]`);
      if (chip) chip.textContent = `${usadosEn(c, estado.margenes)} de ${c.productos.length} en tu tienda`;
    });
    const resumen = resumenTienda(estado.catalogos, estado.margenes);
    const carrito = vista.querySelector("#carrito");
    carrito.classList.toggle("oculto", resumen.cantidad === 0);
    carrito.querySelector(".carrito-fotos").innerHTML = resumen.fotos;
    carrito.querySelector("#carrito-num").textContent = resumen.cantidad;
  };

  const conMargen = (id, margen) => new Map([...estado.margenes, [id, margen]]);
  const sinProducto = (id) => new Map([...estado.margenes].filter(([k]) => k !== id));

  const agregar = async (card, id) => {
    const anterior = estado.margenes;
    estado = { ...estado, margenes: conMargen(id, MARGEN_INICIAL) };
    vista.querySelector("#carrito").classList.remove("oculto");
    await volarAlCarrito(card);
    refrescar(id);
    rebotar(vista.querySelector("#carrito"));
    const { error } = await supabase.from("tienda_productos")
      .insert({ tienda_id: tienda.id, producto_id: id, margen: MARGEN_INICIAL });
    if (error) {
      estado = { ...estado, margenes: anterior };
      refrescar(id);
      toast(mensajeError(error), "error");
    }
  };

  const quitar = async (id) => {
    const { error } = await supabase.from("tienda_productos")
      .delete().eq("tienda_id", tienda.id).eq("producto_id", id);
    if (error) return toast(mensajeError(error), "error");
    estado = { ...estado, margenes: sinProducto(id) };
    refrescar(id);
  };

  const alClick = (e) => {
    const card = e.target.closest("[data-id]");
    if (!card) return;
    if (e.target.closest("[data-agregar]")) agregar(card, card.dataset.id);
    else if (e.target.closest("[data-quitar]")) quitar(card.dataset.id);
  };

  const alCambiar = async (e) => {
    if (!e.target.matches("[data-margen]")) return;
    const id = e.target.closest("[data-id]").dataset.id;
    const margen = Math.min(1000, Math.max(0, Number(e.target.value) || 0));
    const { error } = await supabase.from("tienda_productos")
      .update({ margen }).eq("tienda_id", tienda.id).eq("producto_id", id);
    if (error) return toast(mensajeError(error), "error");
    estado = { ...estado, margenes: conMargen(id, margen) };
    refrescar(id);
    toast("Ganancia actualizada");
  };

  vista.addEventListener("click", alClick);
  vista.addEventListener("change", alCambiar);
  return () => {
    vista.removeEventListener("click", alClick);
    vista.removeEventListener("change", alCambiar);
  };
}
