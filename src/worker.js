// Worker de Bisnea: sirve los archivos estáticos de /public.
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  },
};
