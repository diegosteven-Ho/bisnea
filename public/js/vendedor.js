import { supabase } from "./supabase.js";

// Vendedor que refirió al cliente: llega en el link (?v=codigo) y se recuerda durante la visita.

const CLAVE = "bisnea:vendedor";
const FORMATO_CODIGO = /^[a-z0-9-]{3,30}$/;

export const linkVendedor = (codigo) => `${location.origin}/?v=${codigo}`;

/** Devuelve el vendedor del link, o null si la visita es directa o el código no existe. */
export async function vendedorActual() {
  const codigo = new URLSearchParams(location.search).get("v")?.toLowerCase() || sessionStorage.getItem(CLAVE);
  if (!codigo || !FORMATO_CODIGO.test(codigo)) return null;
  const { data, error } = await supabase.from("tiendas")
    .select("nombre, slug, whatsapp").eq("slug", codigo).maybeSingle();
  if (error) throw error;
  if (data) sessionStorage.setItem(CLAVE, data.slug);
  else sessionStorage.removeItem(CLAVE);
  return data;
}
