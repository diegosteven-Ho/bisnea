import { crearGota } from "./liquido.js";
import { cambiarBajoLiquido } from "./animaciones.js";

// Lo primero que ve quien abre el link sin cuenta: la marca y un botón. No dice qué hay adentro.

export const GORRA = `<svg viewBox="70 122 270 214" aria-hidden="true">
  <path pathLength="1" d="M157 205C151 166 190 141 236 142C296 144 336 200 324 268C262 241 170 222 85 227C142 234 152 291 216 290C268 288 291 236 279 185"/>
  <path class="sonrisa" pathLength="1" d="M141 286C170 325 240 329 271 297"/></svg>`;

/** Pinta la bienvenida. `alSeguir` pone la pantalla de entrada. */
export function renderBienvenida(vista, alSeguir) {
  vista.innerHTML = `
    <section class="bienvenida">
      <div class="bienvenida-marca"><div class="gota">${GORRA}</div><h1>Bisnea</h1></div>
      <button type="button" class="btn btn-suave">Entrar</button>
    </section>`;
  const gota = vista.querySelector(".gota");
  crearGota(gota);
  let siguiendo = false;
  const seguir = () => {
    if (siguiendo) return;
    siguiendo = true;
    cambiarBajoLiquido(gota, async () => alSeguir());
  };
  vista.querySelector("button").addEventListener("click", seguir);
  gota.addEventListener("click", seguir);
}
