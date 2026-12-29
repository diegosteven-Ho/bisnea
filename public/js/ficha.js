import { rodarMonto, cargandoEnBoton } from "./indicadores.js";
import { abrirDialogo } from "./dialogo.js";
import { agregar, leerCarrito, contarUnidades, MAX_CANTIDAD, MAX_LINEAS } from "./carrito.js";
import { dinero, toast, fotoProducto, precioPublico, rutaRecorte } from "./ui.js";
import { variantesDe } from "./variantes.js";
import { fichaClasica, fichaColores } from "./ficha-vistas.js";

// Ficha del producto. Si el modelo existe en varios colores, se cambia de color sin cerrarla.

// Tiempos de la animación del botón: se llena y gira, muestra "Agregado" y vuelve.
const TIEMPO_AGREGANDO_MS = 750;
const TIEMPO_AGREGADO_MS = 1500;
const TEXTOS_BOTON = { normal: "Vender", agregando: "Agregando", agregado: "Agregado" };

export function abrirFicha(producto, { productos, alVerCarrito }) {
  const modelo = variantesDe(producto, productos);
  let actual = producto;
  let despues = null;
  let apagar3D = null;
  let turno3D = 0; // si se cierra o cambia el color mientras carga, ese visor se descarta

  const { fondo, cerrar } = abrirDialogo({
    clase: "modal-ficha",
    html: modelo ? fichaColores({ modelo, producto }) : fichaClasica({ producto }),
    alCerrar: () => {
      window.removeEventListener("carrito:cambio", pintarCuenta);
      quitar3D();
      if (despues) despues();
    },
  });
  const buscar = (selector) => fondo.querySelector(selector);

  function pintarCuenta() {
    const verVenta = buscar("[data-ver-carrito]");
    if (!verVenta) return; // las fichas limpias no lo llevan
    const unidades = contarUnidades(leerCarrito());
    verVenta.querySelector(".carrito-cuenta").textContent = unidades;
    verVenta.hidden = !unidades;
    verVenta.setAttribute("aria-label", `Ver venta, ${unidades} ${unidades === 1 ? "producto" : "productos"}`);
  }

  function quitar3D() {
    turno3D += 1;
    if (apagar3D) apagar3D();
    apagar3D = null;
  }
  const boton3D = buscar("[data-3d]");
  const pintarBoton3D = (activo, texto = activo ? "Ver foto" : "Ver en 3D") => {
    boton3D.setAttribute("aria-pressed", String(activo));
    boton3D.innerHTML = texto;
  };
  const verFoto = () => {
    quitar3D();
    buscar(".ficha-foto").innerHTML = fotoProducto(actual);
    if (boton3D) pintarBoton3D(false);
  };
  const ver3D = async () => {
    quitar3D();
    const turno = turno3D;
    pintarBoton3D(true, cargandoEnBoton("Cargando"));
    try {
      const { montar3D } = await import("./vista-3d.js");
      const apagar = await montar3D(buscar(".ficha-foto"), rutaRecorte(actual.imagen_url), () => turno === turno3D);
      if (!apagar) return;
      apagar3D = apagar;
      pintarBoton3D(true);
    } catch (error) {
      if (turno !== turno3D) return;
      console.error(error);
      verFoto();
      toast("No se pudo mostrar en 3D en este dispositivo.", "error");
    }
  };

  const campo = buscar("#cantidad-ficha");
  const leerCantidad = () => Math.min(MAX_CANTIDAD, Math.max(1, parseInt(campo.value, 10) || 1));
  const pintarCantidad = (cantidad) => {
    campo.value = String(cantidad);
    buscar("[data-menos]").disabled = cantidad <= 1;
    buscar("[data-mas]").disabled = cantidad >= MAX_CANTIDAD;
    rodarMonto(buscar("#precio-ficha"), dinero(precioPublico(actual) * cantidad));
    rodarMonto(buscar("#gana-ficha"), dinero(actual.comision * cantidad));
  };

  const pintarProducto = () => {
    if (!modelo) return;
    const indice = modelo.colores.findIndex((c) => c.producto.id === actual.id);
    const color = modelo.colores[indice];
    if (boton3D?.getAttribute("aria-pressed") === "true") ver3D();
    else buscar(".ficha-foto").innerHTML = fotoProducto(actual);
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
    if (e.target.closest("[data-3d]")) return boton3D.getAttribute("aria-pressed") === "true" ? verFoto() : ver3D();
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
      toast(`Una venta admite hasta ${MAX_LINEAS} productos distintos.`, "error");
      return;
    }
    ponerEstado("agregando");
    setTimeout(() => {
      ponerEstado("agregado");
      setTimeout(() => ponerEstado("normal"), TIEMPO_AGREGADO_MS);
    }, TIEMPO_AGREGANDO_MS);
  });
}
