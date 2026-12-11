export function renderLanding(app) {
  app.innerHTML = `
    <section class="hero">
      <img src="/favicon.png" alt="Logo de Bisnea">
      <p class="eyebrow" style="margin:1.5rem 0 0">Nuevo en El Salvador</p>
      <h1 style="margin-top:.25rem">Tu tienda por WhatsApp.<br>Sin inventario.</h1>
      <p>Elegí productos de catálogos compartidos, poné tu ganancia y vendé.
         <strong>Sin inventario:</strong> la entrega y el cobro contra entrega los hace el aliado logístico.</p>
      <a href="/panel" class="btn" data-link>Abrir mi tienda gratis</a>
    </section>

    <section class="pasos">
      <div class="card"><span class="paso-num">1</span><h3>Abrí tu tienda</h3>
        <p class="muted">Nombre, tu WhatsApp y listo. Tu link queda como bisnea.loan/t/tu-tienda.</p></div>
      <div class="card"><span class="paso-num">2</span><h3>Elegí productos</h3>
        <p class="muted">Zapatos, gorras, activewear y hogar. Sumá tu margen sobre el precio Bisnea.</p></div>
      <div class="card"><span class="paso-num">3</span><h3>Compartí y cobrá</h3>
        <p class="muted">Tus clientes piden, Xpress entrega y cobra. Cada semana te pagamos tu ganancia.</p></div>
    </section>

    <section class="card">
      <h2>¿Por qué Bisnea?</h2>
      <p class="muted">En El Salvador mucha gente quiere vender en línea pero no tiene capital para inventario
        ni sabe armar una tienda. Bisnea es la capa que hace el trabajo pesado: catálogos de proveedores locales,
        confirmación por WhatsApp, logística y liquidación semanal.</p>
    </section>
  `;
  return null;
}
