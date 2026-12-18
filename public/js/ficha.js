import { abrirDialogo } from "./dialogo.js";
import { agregar, leerCarrito, contarUnidades, MAX_CANTIDAD, MAX_LINEAS } from "./carrito.js";
import { dinero, toast, fotoProducto, precioPublico } from "./ui.js";
import { variantesDe } from "./variantes.js";
import { fichaClasica, fichaColores } from "./ficha-vistas.js";

// Ficha del producto. Si el modelo existe en varios colores, se cambia de color sin cerrarla.

// Tiempos de la animación del botón: se llena y gira, muestra "Agregado" y vuelve.
const TIEMPO_AGREGANDO_MS = 750;
const TIEMPO_AGREGADO_MS = 1500;
const TEXTOS_BOTON = { normal: "Agregar al carrito", agregando: "Agregando", agregado: "Agregado" };

/** Qué tan vivo es un color (0 = gris). */
function viveza(hex) {
  const canales = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return Math.max(...canales) - Math.min(...canales);
}

export function abrirFicha(producto, { productos, vendedor, alVerCarrito }) {
  const modelo = variantesDe(producto, productos);
  let actual = producto;
  let despues = null;

  const { fondo, cerrar } = abrirDialogo({
    clase: "modal-ficha",
    html: modelo ? fichaColores({ modelo, producto, vendedor }) : fichaClasica({ producto, vendedor }),
    alCerrar: () => {
      window.removeEventListener("carrito:cambio", pintarCuenta);
      if (despues) despues();
    },
  });
  const buscar = (selector) => fondo.querySelector(selector);

  function pintarCuenta() {
    const unidades = contarUnidades(leerCarrito());
    const cuenta = buscar("[data-ver-carrito] .carrito-cuenta");
    cuenta.textContent = unidades;
    cuenta.hidden = !unidades;
    buscar("[data-ver-carrito]").setAttribute("aria-label", `Ver carrito, ${unidades} ${unidades === 1 ? "producto" : "productos"}`);
  }

  const campo = buscar("#cantidad-ficha");
  const leerCantidad = () => Math.min(MAX_CANTIDAD, Math.max(1, parseInt(campo.value, 10) || 1));
  const pintarCantidad = (cantidad) => {
    campo.value = String(cantidad);
    buscar("[data-menos]").disabled = cantidad <= 1;
    buscar("[data-mas]").disabled = cantidad >= MAX_CANTIDAD;
    buscar("#precio-ficha").textContent = dinero(precioPublico(actual) * cantidad);
  };

  const pintarProducto = () => {
    const enlace = buscar("[data-preguntar]");
    if (enlace) enlace.href = `https://wa.me/${vendedor.whatsapp}?text=${encodeURIComponent(`¡Hola ${vendedor.nombre}! Tengo una pregunta sobre: ${actual.nombre}`)}`;
    if (!modelo) return;
    const indice = modelo.colores.findIndex((c) => c.producto.id === actual.id);
    const color = modelo.colores[indice];
    const tarjeta = buscar(".ficha-card");
    const tono = viveza(color.secundario) > viveza(color.principal) ? color.secundario : color.principal;
    tarjeta.style.setProperty("--tono", tono);
    buscar(".ficha-foto").innerHTML = fotoProducto(actual);
    buscar(".ficha-color").textContent = color.etiqueta;
    fondo.querySelectorAll("[data-color]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.color === actual.id)));
    buscar('[data-color][aria-pressed="true"]').scrollIntoView({ block: "nearest" });
  };

  pintarProducto();
  pintarCantidad(1);
  pintarCuenta();
  window.addEventListener("carrito:cambio", pintarCuenta);

  campo.addEventListener("change", () => pintarCantidad(leerCantidad()));
  fondo.addEventListener("click", (e) => {
    if (e.target.closest("[data-menos]")) return pintarCantidad(leerCantidad() - 1);
    if (e.target.closest("[data-mas]")) return pintarCantidad(leerCantidad() + 1);
    if (e.target.closest("[data-ver-carrito]")) { despues = alVerCarrito; return cerrar(); }
    const muestra = e.target.closest("[data-color]");
    if (!muestra) return;
    actual = modelo.colores.find((c) => c.producto.id === muestra.dataset.color).producto;
    pintarProducto();
    pintarCantidad(leerCantidad());
  });

  const boton = buscar("#agregar-ficha");
  const textoBoton = boton.querySelector(".ba-texto");
  const ponerEstado = (estado) => {
    boton.classList.toggle("agregando", estado === "agregando");
    boton.classList.toggle("agregado", estado === "agregado");
    textoBoton.textContent = TEXTOS_BOTON[estado];
  };
  boton.addEventListener("click", () => {
    if (boton.classList.contains("agregando") || boton.classList.contains("agregado")) return;
    if (!agregar(actual.id, leerCantidad())) {
      toast(`Tu carrito admite hasta ${MAX_LINEAS} productos distintos.`, "error");
      return;
    }
    ponerEstado("agregando");
    setTimeout(() => {
      ponerEstado("agregado");
      setTimeout(() => ponerEstado("normal"), TIEMPO_AGREGADO_MS);
    }, TIEMPO_AGREGANDO_MS);
  });
}
