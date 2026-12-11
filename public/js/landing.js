import { chatEnSecuencia } from "./animaciones.js";

const FOTOS_MARQUEE = [
  "zg-001", "zg-092", "zg-012", "zg-102", "zg-021", "zg-110", "zg-029",
  "zg-118", "zg-040", "zg-135", "zg-051", "zg-150", "zg-059", "zg-160",
];

const CHAT_DEMO = [
  { lado: "cliente", texto: "Hola 👋 ¿tenés la gorra negra?" },
  { lado: "tienda", texto: "¡Sí! $22 y pagás al recibir 🧢" },
  { lado: "cliente", texto: "Va, la quiero. Col. Escalón" },
  { lado: "sistema", texto: "✅ Pedido confirmado" },
  { lado: "sistema", texto: "🚚 Xpress en camino" },
  { lado: "sistema", texto: "💸 Entregado y cobrado · ganaste $7" },
];

function titularAnimado(texto) {
  return texto.split(" ").map((palabra, i) =>
    `<span class="palabra" style="--i:${i}">${palabra}</span>`).join(" ");
}

function marquee() {
  const fotos = FOTOS_MARQUEE.map((f) => `<img src="/img/zg/${f}.jpg" alt="" loading="lazy">`).join("");
  return `
    <section class="marquee" aria-label="Productos del catálogo">
      <div class="marquee-pista">${fotos}${fotos}</div>
    </section>`;
}

function flujo() {
  return `
    <section class="card flujo" data-reveal>
      <h2>Así viaja cada pedido</h2>
      <svg viewBox="0 0 600 120" role="img" aria-label="Del proveedor a tu cliente pasando por tu tienda">
        <path id="ruta" d="M60 60 C 180 0, 240 120, 300 60 S 420 0, 540 60" fill="none"
          stroke="var(--morado)" stroke-opacity=".25" stroke-width="3" stroke-dasharray="6 8"/>
        <circle r="7" fill="var(--morado)">
          <animateMotion dur="4s" repeatCount="indefinite" rotate="auto"><mpath href="#ruta"/></animateMotion>
        </circle>
        <circle r="5" fill="var(--naranja)">
          <animateMotion dur="4s" begin="2s" repeatCount="indefinite"><mpath href="#ruta"/></animateMotion>
        </circle>
        <g font-size="15" font-weight="600" text-anchor="middle" fill="currentColor">
          <circle cx="60" cy="60" r="22" fill="#fff"/><text x="60" y="66">🏭</text><text x="60" y="110">Proveedor</text>
          <circle cx="300" cy="60" r="22" fill="#fff"/><text x="300" y="66">🧢</text><text x="300" y="110">Tu tienda</text>
          <circle cx="540" cy="60" r="22" fill="#fff"/><text x="540" y="66">🏠</text><text x="540" y="110">Tu cliente</text>
        </g>
      </svg>
    </section>`;
}


function propuesta() {
  return `
    <section class="propuesta" id="propuesta">
      <div class="card propuesta-texto" data-reveal>
        <p class="eyebrow">La propuesta</p>
        <h2>Genera ingresos sin tener costos.</h2>
        <p class="muted">Todos necesitamos ingresos extra. Lo que nos frena a emprender es el gasto inicial:
          comprar inventario, guardarlo y arriesgarte a que no se venda. En Bisnea eso no existe.
          Elegís productos de catálogos de proveedores locales, les ponés tu ganancia y compartís tu link.
          Cuando alguien compra, el proveedor despacha, Xpress entrega y cobra, y cada lunes te pagamos.</p>
      </div>
      <div class="card comparativa" data-reveal>
        <div class="comp-col"><span class="small muted">Emprender como siempre</span>
          <ul><li>💸 $500 – $2,000 en inventario</li><li>📦 Bodega o cuarto lleno de cajas</li>
            <li>⚠️ Riesgo de quedarte con producto</li><li>🚗 Vos entregás y cobrás</li><li>⏳ Semanas para empezar</li></ul></div>
        <div class="comp-col bisnea"><span class="small">Con Bisnea</span>
          <ul><li>✅ <strong>$0</strong> de inventario</li><li>✅ Sin bodega</li><li>✅ Cero riesgo: solo vendés lo que ya te pidieron</li>
            <li>✅ Xpress o C807 entregan y cobran</li><li>✅ Tu tienda lista en 1 minuto</li></ul></div>
      </div>
      <div class="card ejemplo" data-reveal>
        <span class="small muted">Ejemplo</span>
        <p>Vendés <strong>10 gorras</strong> a la semana con <strong>$5</strong> de ganancia cada una</p>
        <div class="ejemplo-num"><span class="num" data-contar="50" data-prefijo="$">$0</span><span class="small muted">a la semana</span></div>
        <div class="ejemplo-num"><span class="num acento" data-contar="200" data-prefijo="$">$0</span><span class="small muted">al mes · invirtiendo $0</span></div>
      </div>
    </section>`;
}

export function renderLanding(app) {
  app.innerHTML = `
    <section class="hero hero-split">
      <div class="hero-texto">
        <span class="pildora">🇸🇻 Para emprendedores en El Salvador</span>
        <h1 class="titular">${titularAnimado("Vende sin gastar")}<br>${titularAnimado("en inventario.")}</h1>
        <p class="hero-sub">Abrí tu tienda por WhatsApp en un minuto, elegí productos de proveedores locales y poné tu ganancia.
          <strong>Nosotros despachamos, entregamos y cobramos.</strong> Vos solo compartís tu link.</p>
        <div class="fila hero-ctas">
          <a href="/panel" class="btn" data-link>Abrir mi tienda gratis</a>
          <a href="#propuesta" class="btn btn-ghost" data-scroll>Ver cómo funciona</a>
        </div>
        <ul class="confianza">
          <li><strong>$0</strong> de inventario</li>
          <li>Pago <strong>contra entrega</strong></li>
          <li>Te pagamos <strong>cada lunes</strong></li>
        </ul>
      </div>
      <div class="hero-collage" aria-hidden="true">
        <img class="c1" src="/img/zg/zg-092.jpg" alt="">
        <img class="c2" src="/img/productos/hogar-estufa.jpg" alt="">
        <img class="c3" src="/img/zg/zg-012.jpg" alt="">
        <img class="c4" src="/img/productos/active-top.jpg" alt="">
        <div class="hero-toast"><span class="avatar">M</span><span><strong>Nuevo pedido</strong><br><span class="small muted">Gorra azul · ganaste $5</span></span></div>
      </div>
    </section>

    ${marquee()}

    ${propuesta()}

    <section class="stats">
      <div class="card stat"><div class="num" data-contar="166">0</div><span class="muted">Productos listos para vender</span></div>
      <div class="card stat"><div class="num" data-contar="3">0</div><span class="muted">Catálogos compartidos</span></div>
      <div class="card stat"><div class="num" data-contar="0" data-prefijo="$">$0</div><span class="muted">Inventario que necesitás</span></div>
    </section>

    <section class="demo">
      <div class="card" data-reveal>
        <span class="chip chip-naranja">En vivo</span>
        <h2 style="margin-top:.75rem">Tap, tap, vendido.</h2>
        <p class="muted">Tu cliente pide por WhatsApp, Bisnea confirma, Xpress entrega y cobra. Vos solo compartís tu link.</p>
        <a href="/panel" class="btn btn-small" data-link>Probar ahora</a>
      </div>
      <div class="card telefono" data-reveal><div class="chat" id="chat-demo"></div></div>
    </section>

    ${flujo()}

    <section class="pasos">
      <div class="card"><span class="paso-num">1</span><h3>Abrí tu tienda</h3>
        <p class="muted">Nombre, tu WhatsApp y listo. Tu link queda como bisnea.loan/t/tu-tienda.</p></div>
      <div class="card"><span class="paso-num">2</span><h3>Elegí productos</h3>
        <p class="muted">Zapatos, gorras, activewear y hogar. Sumá tu margen sobre el precio Bisnea.</p></div>
      <div class="card"><span class="paso-num">3</span><h3>Compartí y cobrá</h3>
        <p class="muted">Tus clientes piden, Xpress entrega y cobra. Cada semana te pagamos tu ganancia.</p></div>
    </section>
  `;
  const alScroll = (e) => {
    const link = e.target.closest("[data-scroll]");
    if (!link) return;
    e.preventDefault();
    app.querySelector(link.getAttribute("href"))?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  app.addEventListener("click", alScroll);
  const pararChat = chatEnSecuencia(app.querySelector("#chat-demo"), CHAT_DEMO);
  return () => { pararChat(); app.removeEventListener("click", alScroll); };
}
