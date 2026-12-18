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
        <h1>${modo === "registro" ? "Vendé con Bisnea" : "Entrá a tu cuenta"}</h1>
        <p class="muted">Compartí el catálogo con tu link y ganá una comisión por cada venta.</p>
        <div class="tabs" role="group">
          <button aria-pressed="${modo === "registro"}" data-modo="registro">Crear cuenta</button>
          <button aria-pressed="${modo === "entrar"}" data-modo="entrar">Ya tengo cuenta</button>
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

function renderCrearVendedor(app, alCrear) {
  app.innerHTML = `
    <section class="card auth">
      <h1>Tus datos de vendedor</h1>
      <form id="form-vendedor">
        <label>Tu nombre <input name="nombre" required minlength="2" maxlength="60" placeholder="Ej. María López"></label>
        <label>Tu código <input name="slug" required pattern="[a-z0-9-]{3,30}" placeholder="maria-lopez"></label>
        <p class="small muted" id="preview-link">bisnea.loan/?v=…</p>
        <label>Tu WhatsApp (ahí te escriben tus clientes) <input name="whatsapp" required inputmode="tel" placeholder="7777 7777"></label>
        <button class="btn" type="submit">Empezar a vender</button>
      </form>
    </section>`;
  const form = app.querySelector("form");
  const preview = app.querySelector("#preview-link");
  let slugEditado = false;
  form.slug.addEventListener("input", () => { slugEditado = true; preview.textContent = `bisnea.loan/?v=${form.slug.value}`; });
  form.nombre.addEventListener("input", () => {
    if (slugEditado) return;
    form.slug.value = slugify(form.nombre.value);
    preview.textContent = `bisnea.loan/?v=${form.slug.value}`;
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
    toast("¡Listo! Ya podés compartir tu link.");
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
          <a href="/?v=${esc(tienda.slug)}" data-link>bisnea.loan/?v=${esc(tienda.slug)}</a></div>
        <button class="btn btn-ghost btn-small" id="salir">Salir</button>
      </div>
      <div class="tabs" role="group" style="margin-top:1rem">
        <button aria-pressed="${pestaña === "tablero"}" data-tab="tablero">Tablero</button>
        <button aria-pressed="${pestaña === "productos"}" data-tab="productos">Catálogo</button>
        <button aria-pressed="${pestaña === "compartir"}" data-tab="compartir">Compartir</button>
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
    limpiar = await vistas[pestaña](vista, tienda);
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
    if (!tienda) return renderCrearVendedor(app, (t) => { limpiar = renderDashboard(app, t); });
    limpiar = renderDashboard(app, tienda);
  };
  app.innerHTML = `<p class="vacio">Cargando…</p>`;
  await cargar();
  return () => limpiar && limpiar();
}
