import { supabase } from "./supabase.js";
import { esc, toast, mensajeError, whatsappInternacional } from "./ui.js";
import { tablaLista } from "./acceso.js";

// Secciones del dueño: registros de vendedores (DUI y banco) y puntos de recogida.

const SEGUNDOS_FOTO = 300;
const ESTADOS = { pendiente: ["Por revisar", "e-nuevo"], aprobado: ["Aprobado", "e-fin"], rechazado: ["Rechazado", "e-cancel"] };
const TIPOS = { ahorro: "Ahorro", corriente: "Corriente" };

async function cargar() {
  const [registros, puntos] = await Promise.all([
    supabase.from("vendedores_datos").select("*, tiendas(nombre, whatsapp)").order("created_at", { ascending: false }),
    supabase.from("puntos_recogida").select("*").order("activo", { ascending: false }).order("nombre"),
  ]);
  if (!tablaLista(registros.error) || !tablaLista(puntos.error)) return null;
  const pendientes = registros.data.filter((r) => r.estado === "pendiente");
  return { registros: [...pendientes, ...registros.data.filter((r) => r.estado !== "pendiente")], puntos: puntos.data };
}

const dato = (nombre, valor) => `<div><dt>${nombre}</dt><dd>${valor}</dd></div>`;

const filaRegistro = (r) => {
  const [texto, clase] = ESTADOS[r.estado];
  const boton = (estado, nombre, extra = "") => (r.estado === estado ? "" : `<button type="button" class="btn btn-small ${extra}" data-revisar="${estado}" data-id="${esc(r.tienda_id)}">${nombre}</button>`);
  return `<details class="registro-fila" data-registro="${esc(r.tienda_id)}">
    <summary><strong>${esc(r.tiendas?.nombre)}</strong><span class="estado ${clase}">${texto}</span></summary>
    <dl>${dato("WhatsApp", `<a href="https://wa.me/${esc(whatsappInternacional(r.tiendas?.whatsapp))}" target="_blank" rel="noopener">+${esc(r.tiendas?.whatsapp)}</a>`)}
      ${dato("DUI", esc(r.dui))}${dato("Banco", esc(r.banco))}${dato(`Cuenta de ${TIPOS[r.tipo_cuenta].toLowerCase()}`, esc(r.numero_cuenta))}</dl>
    <div class="fotos-dui" data-fotos></div>
    <div class="fila">${boton("aprobado", "Aprobar")}${boton("rechazado", r.estado === "aprobado" ? "Desactivar" : "Rechazar", "btn-ghost")}</div>
  </details>`;
};

const filaPunto = (p) => `<li class="pdf-fila"><span><strong>${esc(p.nombre)}${p.activo ? "" : " (oculto)"}</strong>
    <span class="small muted">${esc(p.direccion)}${p.horario ? ` · ${esc(p.horario)}` : ""}</span></span>
  <button type="button" class="btn btn-ghost btn-small" data-punto="${esc(p.id)}" data-activo="${p.activo}">${p.activo ? "Ocultar" : "Mostrar"}</button></li>`;

const vista = ({ registros, puntos }) => `
  <section class="card"><h3>Registros de vendedores</h3>
    ${registros.map(filaRegistro).join("") || `<p class="small muted">Cuando alguien se registre, aparece aquí para que lo aprobés.</p>`}</section>
  <section class="card"><h3>Puntos de recogida</h3>
    <ul class="pdf-lista">${puntos.map(filaPunto).join("") || `<li class="small muted">Agregá un punto para que los vendedores puedan ofrecer “recoger”.</li>`}</ul>
    <form id="form-punto"><label>Nombre <input name="nombre" required minlength="2" maxlength="60" placeholder="Ej. Bodega central"></label>
      <label>Dirección <input name="direccion" required minlength="5" maxlength="200"></label>
      <label>Horario (opcional) <input name="horario" maxlength="80" placeholder="Lun a vie, 8 a 5"></label>
      <button class="btn btn-small" type="submit">Agregar punto</button></form></section>`;

export async function renderGestion(contenedor) {
  let datos;
  const pintar = async () => {
    datos = await cargar();
    contenedor.innerHTML = datos ? vista(datos)
      : `<section class="card"><p class="small muted">Los registros con DUI y los puntos de recogida se activan al aplicar la migración pendiente.</p></section>`;
  };
  // Ejecuta un cambio y repinta; si falla, avisa y deja todo como estaba.
  const guardar = async (peticion, mensaje) => {
    try {
      const { error } = await peticion;
      if (error) throw error;
      toast(mensaje);
      await pintar();
    } catch (error) {
      toast(mensajeError(error), "error");
    }
  };
  const mostrarFotos = async (fila) => {
    const caja = fila.querySelector("[data-fotos]");
    if (!fila.open || caja.childElementCount) return;
    const r = datos.registros.find((x) => x.tienda_id === fila.dataset.registro);
    const { data, error } = await supabase.storage.from("documentos").createSignedUrls([r.dui_frente, r.dui_reverso], SEGUNDOS_FOTO);
    if (error) return toast(mensajeError(error), "error");
    caja.innerHTML = data.map((f, i) => `<a href="${esc(f.signedUrl)}" target="_blank" rel="noopener"><img src="${esc(f.signedUrl)}" alt="DUI, ${i ? "reverso" : "frente"}"></a>`).join("");
  };

  contenedor.addEventListener("toggle", (e) => { if (e.target.matches("[data-registro]")) mostrarFotos(e.target); }, true);
  contenedor.addEventListener("click", (e) => {
    const revisar = e.target.closest("[data-revisar]");
    if (revisar) return guardar(supabase.rpc("admin_revisar_vendedor", { p_tienda: revisar.dataset.id, p_estado: revisar.dataset.revisar }), "Registro actualizado");
    const punto = e.target.closest("[data-punto]");
    if (punto) guardar(supabase.from("puntos_recogida").update({ activo: punto.dataset.activo !== "true" }).eq("id", punto.dataset.punto), "Punto actualizado");
  });
  contenedor.addEventListener("submit", (e) => {
    e.preventDefault();
    const { nombre, direccion, horario } = Object.fromEntries(new FormData(e.target));
    guardar(supabase.from("puntos_recogida").insert({ nombre: nombre.trim(), direccion: direccion.trim(), horario: horario.trim() }), "Punto agregado");
  });
  try {
    await pintar();
  } catch (error) {
    contenedor.innerHTML = `<p class="vacio">${esc(mensajeError(error))}</p>`;
  }
}
