import { supabase } from "./supabase.js";
import { esc, dinero, toast, mensajeError, fotoProducto } from "./ui.js";

const MARGEN_INICIAL = 5;

async function cargarDatos(tiendaId) {
  const [catalogos, mios] = await Promise.all([
    supabase.from("catalogos")
      .select("id, nombre, descripcion, emoji, productos(id, nombre, categoria, precio_base, imagen_url, emoji)")
      .order("nombre"),
    supabase.from("tienda_productos").select("producto_id, margen").eq("tienda_id", tiendaId),
  ]);
  if (catalogos.error) throw catalogos.error;
  if (mios.error) throw mios.error;
  const margenes = new Map(mios.data.map((m) => [m.producto_id, Number(m.margen)]));
  return { catalogos: catalogos.data, margenes };
}

function tarjeta(p, margen) {
  const enTienda = margen !== undefined;
  const base = Number(p.precio_base);
  return `
    <article class="card producto" data-id="${esc(p.id)}">
      <div class="foto">${fotoProducto(p)}</div>
      <div class="info">
        <h3>${esc(p.nombre)}</h3>
        <span class="small muted">Precio Bisnea ${dinero(base)}</span>
        ${enTienda ? `
          <label class="small">Tu ganancia ($)
            <input type="number" min="0" max="1000" step="0.5" value="${margen}" data-margen></label>
          <span class="precio">Tu cliente paga ${dinero(base + margen)}</span>
          <button class="btn btn-ghost btn-small" data-quitar>Quitar de mi tienda</button>`
        : `<button class="btn btn-small" data-agregar>+ Agregar</button>`}
        ${enTienda ? "" : `<span class="small muted">Ganás ${dinero(MARGEN_INICIAL)} por venta</span>`}
      </div>
    </article>`;
}

function seccionCatalogo(c, margenes) {
  const usados = c.productos.filter((p) => margenes.has(p.id)).length;
  return `
    <section style="margin:1.5rem 0">
      <div class="fila entre"><h2>${esc(c.emoji)} ${esc(c.nombre)}</h2>
        <span class="chip ${usados ? "chip-naranja" : ""}">${usados} de ${c.productos.length} en tu tienda</span></div>
      <p class="muted">${esc(c.descripcion)}</p>
      <div class="grid">${c.productos.map((p) => tarjeta(p, margenes.get(p.id))).join("")}</div>
    </section>`;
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

  const pintar = () => {
    vista.innerHTML = `
      <p class="muted">Elegí productos de los catálogos compartidos y poné tu ganancia. No comprás nada por adelantado.</p>
      ${estado.catalogos.map((c) => seccionCatalogo(c, estado.margenes)).join("")}`;
  };
  pintar();

  const conMargen = (id, margen) => new Map([...estado.margenes, [id, margen]]);
  const sinProducto = (id) => new Map([...estado.margenes].filter(([k]) => k !== id));

  const alClick = async (e) => {
    const card = e.target.closest("[data-id]");
    if (!card) return;
    const id = card.dataset.id;
    if (e.target.closest("[data-agregar]")) {
      const { error } = await supabase.from("tienda_productos")
        .insert({ tienda_id: tienda.id, producto_id: id, margen: MARGEN_INICIAL });
      if (error) return toast(mensajeError(error), "error");
      estado = { ...estado, margenes: conMargen(id, MARGEN_INICIAL) };
      toast("Agregado a tu tienda ✅");
      pintar();
    } else if (e.target.closest("[data-quitar]")) {
      const { error } = await supabase.from("tienda_productos")
        .delete().eq("tienda_id", tienda.id).eq("producto_id", id);
      if (error) return toast(mensajeError(error), "error");
      estado = { ...estado, margenes: sinProducto(id) };
      pintar();
    }
  };

  const alCambiar = async (e) => {
    if (!e.target.matches("[data-margen]")) return;
    const id = e.target.closest("[data-id]").dataset.id;
    const margen = Math.min(1000, Math.max(0, Number(e.target.value) || 0));
    const { error } = await supabase.from("tienda_productos")
      .update({ margen }).eq("tienda_id", tienda.id).eq("producto_id", id);
    if (error) return toast(mensajeError(error), "error");
    estado = { ...estado, margenes: conMargen(id, margen) };
    toast("Ganancia actualizada");
    pintar();
  };

  vista.addEventListener("click", alClick);
  vista.addEventListener("change", alCambiar);
  return () => {
    vista.removeEventListener("click", alClick);
    vista.removeEventListener("change", alCambiar);
  };
}
