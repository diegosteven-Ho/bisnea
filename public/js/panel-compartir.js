import QRCode from "https://esm.sh/qrcode@1.5.4";
import { esc, toast } from "./ui.js";

export async function renderCompartir(vista, tienda) {
  const link = `${location.origin}/t/${tienda.slug}`;
  const texto = encodeURIComponent(`¡Mirá mi tienda! Pagás al recibir 🚚 ${link}`);
  const qr = await QRCode.toDataURL(link, { width: 320, margin: 1, color: { dark: "#5B2BD6", light: "#FFFFFF" } });

  vista.innerHTML = `
    <section class="card fila" style="gap:1.5rem;align-items:flex-start">
      <img class="qr" src="${qr}" alt="Código QR de tu tienda">
      <div style="flex:1;min-width:220px;display:grid;gap:.75rem">
        <h2>Compartí tu tienda</h2>
        <p class="muted">Tus clientes escanean el QR o abren el link, piden y pagan al recibir.</p>
        <input readonly value="${esc(link)}" aria-label="Link de tu tienda">
        <div class="fila">
          <button class="btn btn-small" id="copiar">Copiar link</button>
          <a class="btn btn-wa btn-small" target="_blank" rel="noopener" href="https://wa.me/?text=${texto}">Compartir en WhatsApp</a>
          <a class="btn btn-ghost btn-small" href="/t/${esc(tienda.slug)}" data-link>Ver mi tienda</a>
        </div>
      </div>
    </section>`;

  vista.querySelector("#copiar").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast("Link copiado 📋");
    } catch {
      toast("No se pudo copiar, copialo a mano.", "error");
    }
  });
  return null;
}
