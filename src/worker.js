// Worker de Bisnea: sirve los archivos estáticos de /public.
const DOMINIO = "bisnealo.com";
const DOMINIO_ANTERIOR = "bisnea.loan";

/** Lleva los enlaces viejos a la misma página del dominio nuevo. */
function redirigirAlNuevo(url) {
  return Response.redirect(`https://${DOMINIO}${url.pathname}${url.search}`, 302);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === DOMINIO_ANTERIOR) return redirigirAlNuevo(url);
    return env.ASSETS.fetch(request);
  },
};
