import { ICONO_VER, ICONO_OCULTAR } from "./iconos.js";

// Lo que gana el vendedor va oculto para poder mostrarle la pantalla al cliente.
// No se guarda: al volver a abrir la app, siempre empieza oculto.

const CLASE = "ganancias-a-la-vista";
export const EVENTO_GANANCIAS = "ganancias:cambio";
const lugar = document.getElementById("ojo-slot");

export const gananciasVisibles = () => document.body.classList.contains(CLASE);

function pintar(boton) {
  const visibles = gananciasVisibles();
  boton.innerHTML = visibles ? ICONO_OCULTAR : ICONO_VER;
  boton.setAttribute("aria-label", visibles ? "Ocultar lo que gano" : "Ver lo que gano");
  boton.title = boton.getAttribute("aria-label");
}

/** El ojo del encabezado: está en todas las pantallas del vendedor. */
export function mostrarOjo() {
  if (!lugar.childElementCount) {
    lugar.innerHTML = `<button type="button" class="boton-redondo" data-ganancias></button>`;
    const boton = lugar.firstElementChild;
    boton.addEventListener("click", () => {
      document.body.classList.toggle(CLASE);
      pintar(boton);
      window.dispatchEvent(new CustomEvent(EVENTO_GANANCIAS));
    });
    pintar(boton);
  }
  lugar.hidden = false;
}

export function ocultarOjo() {
  lugar.hidden = true;
}
