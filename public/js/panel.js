import { supabase } from "./supabase.js";
import { esc, toast, mensajeError, slugify, whatsappInternacional } from "./ui.js";
import { renderProductos } from "./panel-productos.js";
import { renderTablero } from "./panel-tablero.js";
import { renderCompartir } from "./panel-compartir.js";

function renderAuth(app, alEntrar) {
  let modo = "registro";
  const pintar = () => {
    app.innerHTML = `
      <section class="card auth">
        <h1>${modo === "registro" ? "Abrí tu tienda" : "Entrá a tu tienda"}</h1>
        <p class="muted">Gratis, sin inventario y sin saber de tecnología.</p>
        <div class="tabs" role="tablist">
          <button role="tab" aria-selected="${modo === "registro"}" data-modo="registro">Crear cuenta</button>
          <button role="tab" aria-selected="${modo === "entrar"}" data-modo="entrar">Ya tengo cuenta</button>
        </div>
        <form id="form-auth">
          <label>Correo <input name="email" type="email" required autocomplete="email"></label>
          <label>Contraseña <input name="password" type="password" required minlength="6"
            autocomplete="${modo === "registro" ? "new-password" : "current-password"}"></label>
          <button class="btn" type="submit">${modo === "registro" ? "Crear cuenta" : "Entrar"}</button>
        </form>
      </section>`;
    app.querySelectorAll("[data-modo]").forEach((b) =>
      b.addEventListener("click", () => { modo = b.dataset.modo; pintar(); }));
    app.querySelector("form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const { email, password } = Object.fromEntries(new FormData(e.target));
      const boton = e.target.querySelector("button");
      boton.disabled = true;
      const { error } = modo === "registro"
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });
      boton.disabled = false;
      if (error) return toast(mensajeError(error), "error");
      alEntrar();
    });
  };
  pintar();
}

function renderCrearTienda(app, alCrear) {
  app.innerHTML = `
    <section class="card auth">
      <h1>Tu tienda en un minuto</h1>
      <form id="form-tienda">
        <label>Nombre de tu tienda <input name="nombre" required minlength="2" maxlength="60" placeholder="Ej. Gorras de la Colonia"></label>
        <label>Tu link <input name="slug" required pattern="[a-z0-9-]{3,30}" placeholder="gorras-colonia"></label>
        <p class="small muted" id="preview-link">bisnea.loan/t/…</p>
        <label>Tu WhatsApp (ahí te escriben tus clientes) <input name="whatsapp" required inputmode="tel" placeholder="7777 7777"></label>
        <button class="btn btn-naranja" type="submit">Abrir mi tienda</button>
      </form>
    </section>`;
  const form = app.querySelector("form");
  const preview = app.querySelector("#preview-link");
  let slugEditado = false;
  form.slug.addEventListener("input", () => { slugEditado = true; preview.textContent = `bisnea.loan/t/${form.slug.value}`; });
  form.nombre.addEventListener("input", () => {
    if (slugEditado) return;
    form.slug.value = slugify(form.nombre.value);
    preview.textContent = `bisnea.loan/t/${form.slug.value}`;
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(form));
    const whatsapp = whatsappInternacional(datos.whatsapp);
    if (whatsapp.length < 8) return toast("Escribí un WhatsApp válido.", "error");
    const { data, error } = await supabase.from("tiendas")
      .insert({ nombre: datos.nombre.trim(), slug: slugify(datos.slug), whatsapp })
      .select().single();
    if (error) return toast(mensajeError(error), "error");
    toast("¡Tu tienda está abierta! Ahora elegí productos.");
    alCrear(data);
  });
}

function renderDashboard(app, tienda) {
  let pestaña = "tablero";
  let limpiar = null;
  const pintar = async () => {
    if (limpiar) limpiar();
    app.innerHTML = `<div class="panel">
      <div class="fila entre panel-head">
        <div><h1>${esc(tienda.nombre)}</h1>
          <a href="/t/${esc(tienda.slug)}" data-link>bisnea.loan/t/${esc(tienda.slug)}</a></div>
        <button class="btn btn-ghost btn-small" id="salir">Salir</button>
      </div>
      <div class="tabs" role="tablist" style="margin-top:1rem">
        <button role="tab" aria-selected="${pestaña === "tablero"}" data-tab="tablero">Tablero</button>
        <button role="tab" aria-selected="${pestaña === "productos"}" data-tab="productos">Catálogos</button>
        <button role="tab" aria-selected="${pestaña === "compartir"}" data-tab="compartir">Compartir</button>
      </div>
      <div id="vista"></div></div>`;
    app.querySelector("#salir").addEventListener("click", async () => {
      await supabase.auth.signOut();
      location.href = "/";
    });
    app.querySelectorAll("[data-tab]").forEach((b) =>
      b.addEventListener("click", () => { pestaña = b.dataset.tab; pintar(); }));
    const vista = app.querySelector("#vista");
    const vistas = { tablero: renderTablero, productos: renderProductos, compartir: renderCompartir };
    const irA = (destino) => { pestaña = destino; pintar(); };
    limpiar = await vistas[pestaña](vista, tienda, irA);
  };
  pintar();
  return () => limpiar && limpiar();
}

export async function renderPanel(app) {
  let limpiar = null;
  const cargar = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return renderAuth(app, cargar);
    const { data: tienda, error } = await supabase.from("tiendas")
      .select("*").eq("owner", session.user.id).maybeSingle();
    if (error) {
      app.innerHTML = `<p class="vacio">${esc(mensajeError(error))}</p>`;
      return;
    }
    if (!tienda) return renderCrearTienda(app, (t) => { limpiar = renderDashboard(app, t); });
    limpiar = renderDashboard(app, tienda);
  };
  app.innerHTML = `<p class="vacio">Cargando…</p>`;
  await cargar();
  return () => limpiar && limpiar();
}
