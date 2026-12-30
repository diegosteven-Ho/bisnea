import { ocupar } from "./indicadores.js";
import { supabase } from "./supabase.js";
import { esc, mensajeError } from "./ui.js";
import { vaciar } from "./carrito.js";
import { cambiarBajoLiquido } from "./animaciones.js";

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

export function renderAuth(app, alEntrar) {
  let modo = "entrar";
  const pintar = () => {
    const registro = modo === "registro";
    app.innerHTML = `
      <section class="card auth">
        <h1>${registro ? "Vendé con Bisnea" : "Entrá a tu cuenta"}</h1>
        <p class="muted">El catálogo es privado: solo entran vendedores.</p>
        <div class="tabs" role="group">
          <button type="button" aria-pressed="${!registro}" data-modo="entrar">Ya tengo cuenta</button>
          <button type="button" aria-pressed="${registro}" data-modo="registro">Crear cuenta</button>
        </div>
        <form id="form-auth">
          <label>Correo <input name="email" type="email" required autocomplete="email"></label>
          <label>Contraseña <input name="password" type="password" required minlength="6" autocomplete="${registro ? "new-password" : "current-password"}"></label>
          <p class="error-campo" id="error-auth" role="alert"></p>
          <button class="btn" type="submit">${registro ? "Crear cuenta" : "Entrar"}</button>
        </form>
      </section>`;
    app.querySelectorAll("[data-modo]").forEach((b) =>
      b.addEventListener("click", () => { modo = b.dataset.modo; pintar(); }));
    app.querySelector("form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const { email, password } = Object.fromEntries(new FormData(e.target));
      const boton = e.target.querySelector("button");
      const liberar = ocupar(boton, registro ? "Creando cuenta" : "Entrando");
      const { data, error } = registro
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });
      liberar();
      if (error) {
        app.querySelector("#error-auth").textContent = mensajeError(error);
        return;
      }
      if (data.session) return cambiarBajoLiquido(boton, alEntrar);
      alEntrar();
    });
  };
  pintar();
}

export function renderErrorAcceso(app, error) {
  app.innerHTML = `<div class="vacio"><h2>No pudimos abrir tu cuenta</h2><p>${esc(mensajeError(error))}</p>
    <button type="button" class="btn" onclick="location.reload()">Reintentar</button></div>`;
}
