import { supabase } from "./supabase.js";
import { esc, toast, mensajeError, slugify, soloDigitos, whatsappInternacional } from "./ui.js";
import { salir } from "./acceso.js";

// Registro del vendedor: nombre, WhatsApp, DUI con fotos y cuenta de banco. Lo aprueba el dueño.

const LARGO_CODIGO = 24;
const LADO_MAXIMO_PX = 1600;
const CALIDAD_JPEG = 0.85;
const LARGO_DUI = 9;
const BANCOS = ["Banco Agrícola", "Banco Cuscatlán", "BAC Credomatic", "Davivienda", "Banco Hipotecario", "Banco Promerica", "Banco Atlántida", "Banco Azul", "Banco Industrial", "Banco de Fomento Agropecuario"];

const nuevoCodigo = (nombre) => `${slugify(nombre).slice(0, LARGO_CODIGO)}-${crypto.randomUUID().slice(0, 4)}`.replace(/^-+/, "v-");
const formatoDui = (valor) => soloDigitos(valor).slice(0, LARGO_DUI).replace(/^(\d{8})(\d)$/, "$1-$2");

/** El último dígito del DUI se calcula con los otros ocho. */
export function duiValido(valor) {
  const d = soloDigitos(valor).split("").map(Number);
  if (d.length !== LARGO_DUI) return false;
  const suma = d.slice(0, 8).reduce((total, n, i) => total + n * (9 - i), 0);
  return (10 - (suma % 10)) % 10 === d[8];
}

/** Achica la foto del teléfono y la pasa a JPEG. */
async function comprimir(archivo) {
  const img = await createImageBitmap(archivo);
  const escala = Math.min(1, LADO_MAXIMO_PX / Math.max(img.width, img.height));
  const lienzo = Object.assign(document.createElement("canvas"), { width: Math.round(img.width * escala), height: Math.round(img.height * escala) });
  lienzo.getContext("2d").drawImage(img, 0, 0, lienzo.width, lienzo.height);
  const blob = await new Promise((resolver) => { lienzo.toBlob(resolver, "image/jpeg", CALIDAD_JPEG); });
  if (!blob) throw new Error("No se pudo leer la foto");
  return blob;
}

async function subir(usuario, lado, blob) {
  const ruta = `${usuario}/${lado}-${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from("documentos").upload(ruta, blob, { contentType: "image/jpeg" });
  if (error) throw error;
  return ruta;
}

const campoFoto = (nombre, texto) => `
  <label class="foto-dui"><input type="file" name="${nombre}" accept="image/*" class="solo-lectores" aria-label="Foto del DUI, ${texto.toLowerCase()}">
    <span class="foto-dui-caja" data-vista="${nombre}"><strong>${texto}</strong><span class="small muted">Tocá para subir</span></span></label>`;

export function renderRegistro(app, { sesion, vendedor, rechazado, alEnviar }) {
  app.innerHTML = `
    <section class="card auth registro">
      <h1>Registro de vendedor</h1>
      ${rechazado ? `<p class="aviso-registro" role="alert">No pudimos aprobar tu registro. Revisá tus datos y mandalo de nuevo.</p>` : `<p class="muted">Revisamos tus datos antes de activar tu cuenta.</p>`}
      <form id="form-registro">
        <label>Nombre completo <input name="nombre" required minlength="2" maxlength="60" autocomplete="name" value="${esc(vendedor?.nombre)}"></label>
        <label>WhatsApp <input name="whatsapp" type="tel" required inputmode="tel" autocomplete="tel-national" placeholder="7777 7777" value="${esc(vendedor?.whatsapp?.replace(/^503/, ""))}"></label>
        <label>Número de DUI <input name="dui" required inputmode="numeric" autocomplete="off" placeholder="00000000-0"></label>
        <fieldset class="grupo"><legend>Fotos del DUI</legend>
          <div class="fotos-dui">${campoFoto("frente", "Frente")}${campoFoto("reverso", "Reverso")}</div></fieldset>
        <fieldset class="grupo"><legend>Cuenta de banco para tus pagos</legend>
          <label>Banco <input name="banco" required minlength="2" maxlength="60" list="bancos" autocomplete="off"></label>
          <datalist id="bancos">${BANCOS.map((b) => `<option value="${b}">`).join("")}</datalist>
          <label>Tipo de cuenta <select name="tipo"><option value="ahorro">Ahorro</option><option value="corriente">Corriente</option></select></label>
          <label>Número de cuenta <input name="cuenta" required inputmode="numeric" autocomplete="off"></label></fieldset>
        <p class="small muted">Tu DUI y tu cuenta solo los ve el dueño de Bisnea.</p>
        <p class="error-campo" id="error-registro" role="alert"></p>
        <button class="btn" type="submit">Enviar registro</button>
        <button class="btn btn-ghost" type="button" data-salir>Salir</button>
      </form>
    </section>`;
  const form = app.querySelector("form");
  const mostrarError = (mensaje, campo) => { app.querySelector("#error-registro").textContent = mensaje; campo?.focus(); };
  form.querySelector("[data-salir]").addEventListener("click", salir);
  form.dui.addEventListener("input", () => { form.dui.value = formatoDui(form.dui.value); });
  form.addEventListener("change", (e) => {
    if (e.target.type !== "file" || !e.target.files[0]) return;
    const caja = form.querySelector(`[data-vista="${e.target.name}"]`);
    const url = URL.createObjectURL(e.target.files[0]);
    caja.innerHTML = `<img src="${url}" alt=""><span class="small">Cambiar</span>`;
    caja.querySelector("img").addEventListener("load", () => URL.revokeObjectURL(url), { once: true });
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    mostrarError("");
    const datos = Object.fromEntries(new FormData(form));
    const whatsapp = whatsappInternacional(datos.whatsapp);
    const cuenta = soloDigitos(datos.cuenta);
    if (whatsapp.length < 11) return mostrarError("Escribí un WhatsApp de 8 dígitos.", form.whatsapp);
    if (!duiValido(datos.dui)) return mostrarError("Ese número de DUI no es válido. Revisalo.", form.dui);
    if (!datos.frente.size || !datos.reverso.size) return mostrarError("Subí las fotos de los dos lados del DUI.", form[datos.frente.size ? "reverso" : "frente"]);
    if (cuenta.length < 6 || cuenta.length > 20) return mostrarError("Revisá el número de cuenta.", form.cuenta);

    const boton = form.querySelector('[type="submit"]');
    boton.disabled = true;
    boton.textContent = "Enviando…";
    try {
      const fotos = await Promise.all([datos.frente, datos.reverso].map(comprimir))
        .catch(() => { throw new Error("No pudimos leer una de las fotos. Probá con otra en JPG o PNG."); });
      const [frente, reverso] = await Promise.all([subir(sesion.user.id, "frente", fotos[0]), subir(sesion.user.id, "reverso", fotos[1])]);
      const { error } = await supabase.rpc("registrar_vendedor", {
        p_nombre: datos.nombre.trim(), p_slug: nuevoCodigo(datos.nombre), p_whatsapp: whatsapp, p_dui: formatoDui(datos.dui),
        p_frente: frente, p_reverso: reverso, p_banco: datos.banco.trim(), p_tipo: datos.tipo, p_cuenta: cuenta,
      });
      if (error) throw error;
      toast("Registro enviado");
      alEnviar();
    } catch (error) {
      boton.disabled = false;
      boton.textContent = "Enviar registro";
      mostrarError(mensajeError(error));
    }
  });
}

export function renderEnRevision(app, vendedor) {
  app.innerHTML = `<section class="card auth"><h1>Estamos revisando tu registro</h1>
    <p class="muted">Gracias, ${esc(vendedor.nombre)}. Cuando lo aprobemos vas a poder ver el catálogo y vender.</p>
    <div class="fila"><button type="button" class="btn" onclick="location.reload()">Ver si ya está</button>
      <button type="button" class="btn btn-ghost" data-salir>Salir</button></div></section>`;
  app.querySelector("[data-salir]").addEventListener("click", salir);
}
