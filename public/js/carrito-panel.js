import { rodarMonto } from "./indicadores.js";
import { abrirDialogo } from "./dialogo.js";
import { leerCarrito, cambiarCantidad, quitar, detallar, total, ganancia, MAX_CANTIDAD } from "./carrito.js";
import { dinero } from "./ui.js";
import { listaCarrito, vacio } from "./carrito-vistas.js";
import { renderPedido } from "./pedido.js";
import { deslizarPaso } from "./transiciones.js";

// Panel de la venta: lateral en escritorio y hoja completa en móvil.

/** `desde` es el botón del que sale la hoja. `alTerminar` recibe si se registró la venta y si se pidió volver a los productos. */
export function abrirCarrito(productos, vendedor, { alTerminar, desde } = {}) {
  let paso = "carrito";
  let verProductos = false;
  const { fondo, panel, cerrar } = abrirDialogo({
    clase: "modal-lado",
    desde,
    html: `<div class="card carrito-panel" role="dialog" aria-modal="true" aria-labelledby="titulo-carrito" tabindex="-1"><div class="paso" id="paso"></div><p class="solo-lectores" role="status" id="anuncio-carrito"></p></div>`,
    alCerrar: () => {
      window.removeEventListener("carrito:cambio", alCambiar);
      alTerminar?.({ vendida: paso === "confirmado", verProductos });
    },
  });
  const contenedor = fondo.querySelector("#paso");
  const lineas = () => detallar(leerCarrito(), productos);

  const montoTotal = () => contenedor.querySelector(".panel-pie .total-fila strong");
  let totalAnterior = "";
  function pintarCarrito(enfocar) {
    const actuales = lineas();
    contenedor.innerHTML = actuales.length ? listaCarrito(actuales, dinero(total(actuales)), vendedor ? dinero(ganancia(actuales)) : "") : vacio();
    const totalNuevo = actuales.length ? dinero(total(actuales)) : "";
    if (montoTotal()) rodarMonto(montoTotal(), totalNuevo, totalAnterior);
    totalAnterior = totalNuevo;
    const destino = enfocar ? contenedor.querySelector(enfocar) : contenedor.querySelector("#titulo-carrito");
    (destino && !destino.disabled ? destino : contenedor.querySelector("#titulo-carrito")).focus();
  }
  function alCambiar() {
    if (paso !== "carrito") return;
    pintarCarrito(foco);
    const actuales = lineas();
    fondo.querySelector("#anuncio-carrito").textContent = actuales.length ? `Total ${dinero(total(actuales))}` : "No hay productos en la venta";
  }
  let foco = null;
  window.addEventListener("carrito:cambio", alCambiar);

  const irAPedido = () => {
    paso = "pedido";
    renderPedido(contenedor, {
      lineas: lineas(), vendedor,
      alVolver: () => { paso = "carrito"; pintarCarrito(); deslizarPaso(contenedor, -1); },
      alConfirmar: () => { paso = "confirmado"; },
    });
    deslizarPaso(contenedor, 1);
  };

  const cantidadDe = (id) => leerCarrito().find((i) => i.id === id)?.cantidad ?? 0;
  contenedor.addEventListener("click", (e) => {
    if (e.target.closest("[data-ver-productos]")) verProductos = true; // el diálogo se cierra solo
    const menos = e.target.closest("[data-menos]");
    const mas = e.target.closest("[data-mas]");
    const quitarBtn = e.target.closest("[data-quitar]");
    if (menos) { foco = `[data-menos][data-producto="${menos.dataset.producto}"]`; return cambiarCantidad(menos.dataset.producto, cantidadDe(menos.dataset.producto) - 1); }
    if (mas) { foco = `[data-mas][data-producto="${mas.dataset.producto}"]`; return cambiarCantidad(mas.dataset.producto, Math.min(MAX_CANTIDAD, cantidadDe(mas.dataset.producto) + 1)); }
    if (quitarBtn) { foco = null; return quitar(quitarBtn.dataset.quitar); }
    if (e.target.closest("[data-continuar]")) irAPedido();
  });
  contenedor.addEventListener("change", (e) => {
    const campo = e.target.closest("[data-cantidad]");
    if (!campo || paso !== "carrito") return;
    foco = `[data-cantidad][data-producto="${campo.dataset.producto}"]`;
    cambiarCantidad(campo.dataset.producto, parseInt(campo.value, 10) || 1);
  });

  pintarCarrito();
  return { panel, cerrar };
}
