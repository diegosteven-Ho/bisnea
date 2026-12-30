import { ocupar } from "./indicadores.js";
import { supabase } from "./supabase.js";
import { esc, mensajeError } from "./ui.js";
import { vaciar } from "./carrito.js";
import { cambiarBajoLiquido } from "./animaciones.js";
import { GORRA } from "./bienvenida.js";

// Puerta de entrada: todo el sitio es privado. Solo pasan vendedores aprobados y administradores.

const TABLA_INEXISTENTE = "PGRST205";

/** Falso solo si la tabla todavía no existe en la base (migración pendiente); otros errores se lanzan. */
export function tablaLista(error) {
  if (!error) return true;
  if (error.code === TABLA_INEXISTENTE) return false;
  throw error;
}

/**
 * Quién está entrando: { sesion, vendedor, esAdmin, registro }.
 * `registro`: "falta", "pendiente", "rechazado" o "aprobado".
 */
export async function resolverAcceso() {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!session) return { sesion: null, vendedor: null, esAdmin: false, registro: "falta" };
  const [tienda, admin] = await Promise.all([
    supabase.from("tiendas").select("*").eq("owner", session.user.id).maybeSingle(),
    supabase.rpc("es_admin"),
  ]);
  if (tienda.error) throw tienda.error;
  if (admin.error) throw admin.error;
  const base = { sesion: session, vendedor: tienda.data, esAdmin: Boolean(admin.data) };
  if (!tienda.data) return { ...base, registro: "falta" };
  const datos = await supabase.from("vendedores_datos").select("estado").eq("tienda_id", tienda.data.id).maybeSingle();
  // Los vendedores de antes del registro con DUI no tienen datos y siguen activos.
  return { ...base, registro: (tablaLista(datos.error) && datos.data?.estado) || "aprobado" };
}

export async function salir() {
  vaciar(); // la venta a medias no debe quedar para quien entre después en este teléfono
  await supabase.auth.signOut();
  location.href = "/";
}

const MODOS = {
  entrar: { titulo: "Entrá a tu cuenta", accion: "Entrar", esperando: "Entrando", clave: "current-password", pregunta: "¿No tenés cuenta?", cambiar: "Creá una" },
  registro: { titulo: "Creá tu cuenta", accion: "Crear cuenta", esperando: "Creando cuenta", clave: "new-password", ayuda: "Mínimo 6 caracteres", pregunta: "¿Ya tenés cuenta?", cambiar: "Entrá" },
};
const OJO = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/><path class="tacha" d="M4 4l16 16"/></svg>`;

const htmlAuth = (m, correo) => `
  <section class="acceso">
    <button type="button" class="acceso-volver" aria-label="Volver"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
    <div class="acceso-centro">
      <div class="acceso-logo">${GORRA}</div>
      <h1>${m.titulo}</h1>
      <form id="form-auth">
        <label>Correo <input name="email" type="email" required autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" placeholder="nombre@correo.com" value="${esc(correo)}"></label>
        <div class="campo-clave">
          <label>Contraseña <input name="password" type="password" required minlength="6" autocomplete="${m.clave}" ${m.ayuda ? `placeholder="${m.ayuda}"` : ""}></label>
          <button type="button" class="ver-clave" aria-label="Mostrar contraseña" aria-pressed="false">${OJO}</button>
        </div>
        <p class="error-campo" id="error-auth" role="alert"></p>
        <button class="btn" type="submit">${m.accion}</button>
      </form>
      <p class="acceso-cambio">${m.pregunta} <button type="button" data-modo>${m.cambiar}</button></p>
    </div>
  </section>`;

function activarVerClave(boton, campo) {
  boton.addEventListener("click", () => {
    const visible = campo.type === "password";
    campo.type = visible ? "text" : "password";
    boton.setAttribute("aria-pressed", String(visible));
    boton.setAttribute("aria-label", visible ? "Ocultar contraseña" : "Mostrar contraseña");
  });
}

/** Entrada y registro con correo. `alVolver` regresa a la bienvenida. */
export function renderAuth(app, { alEntrar, alVolver }) {
  const pintar = (modo, correo = "") => {
    const m = MODOS[modo];
    app.innerHTML = htmlAuth(m, correo);
    const form = app.querySelector("form");
    const error = app.querySelector("#error-auth");
    activarVerClave(form.querySelector(".ver-clave"), form.elements.password);
    app.querySelector(".acceso-volver").addEventListener("click", alVolver);
    app.querySelector("[data-modo]").addEventListener("click", () => pintar(modo === "entrar" ? "registro" : "entrar", form.elements.email.value));
    form.addEventListener("input", () => { error.textContent = ""; });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const { email, password } = Object.fromEntries(new FormData(form));
      const boton = form.querySelector("[type=submit]");
      const liberar = ocupar(boton, m.esperando);
      const { data, error: fallo } = modo === "registro"
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });
      liberar();
      if (fallo) { error.textContent = mensajeError(fallo); return; }
      if (data.session) return cambiarBajoLiquido(boton, alEntrar);
      alEntrar();
    });
  };
  pintar("entrar");
}

export function renderErrorAcceso(app, error) {
  app.innerHTML = `<div class="vacio"><h2>No pudimos abrir tu cuenta</h2><p>${esc(mensajeError(error))}</p>
    <button type="button" class="btn" onclick="location.reload()">Reintentar</button></div>`;
}
