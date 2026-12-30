import { rodarMonto, cargandoEnBoton } from "./indicadores.js";
import { abrirDialogo } from "./dialogo.js";
import { agregar, leerCarrito, contarUnidades, MAX_CANTIDAD, MAX_LINEAS } from "./carrito.js";
import { dinero, toast, fotoProducto, precioPublico, rutaRecorte } from "./ui.js";
import { variantesDe, agruparModelos } from "./variantes.js";
import { ficha, contenidoFicha } from "./ficha-vistas.js";
import { montarCajas } from "./cajas.js";

// Ficha del producto. Si el modelo existe en varios colores, se cambia de color sin cerrarla.

// Tiempos de la animación del botón: se llena y gira, muestra "Agregado" y vuelve.
const TIEMPO_AGREGANDO_MS = 750;
const TIEMPO_AGREGADO_MS = 1500;
const TEXTOS_BOTON = { normal: "Vender", agregando: "Agregando", agregado: "Agregado" };

const CATEGORIA_CON_CAJA = "Zapatos";
// Cuánto se aparta el texto al pasar de caja y qué tan rápido se borra: el de abajo sale y entra después.
const TEXTO_PX = 70;
const TEXTO_BORRADO = 3.2;
const TEXTO_RETRASO = 0.055;
const TEXTO_BRUMA_PX = 5;

/** Todos los zapatos en fila, en el orden del catálogo y con los colores de cada modelo juntos. */
function filaDeZapatos(productos) {
  const zapatos = productos.filter((p) => p.categoria === CATEGORIA_CON_CAJA && p.imagen_url);
  return agruparModelos(zapatos, zapatos).flatMap(({ producto, modelo }) => (modelo ? modelo.colores.map((c) => c.producto) : [producto]));
}

/** El texto acompaña a la caja: se va hacia un lado y se borra, y el nuevo entra por el otro. */
function acompañar(textos, d) {
  textos.forEach((el, i) => {
    const lejos = Math.max(0, Math.abs(d) - (textos.length - 1 - i) * TEXTO_RETRASO * Number(Math.abs(d) < 0.5));
    const visible = Math.max(0, 1 - lejos * TEXTO_BORRADO);
    el.style.opacity = visible === 1 ? "" : visible;
    el.style.transform = visible === 1 ? "" : `translateX(${Math.sign(d) * lejos * TEXTO_PX}px)`;
    el.style.filter = visible === 1 || !visible ? "" : `blur(${(1 - visible) * TEXTO_BRUMA_PX}px)`;
  });
}

export function abrirFicha(producto, { productos, alVerCarrito }) {
  let modelo = variantesDe(producto, productos);
  let actual = producto;
  const fila = producto.categoria === CATEGORIA_CON_CAJA ? filaDeZapatos(productos) : [];
  const conCajas = fila.length > 1 && fila.includes(producto);
  let cajas = null;
  let despues = null;
  let apagar3D = null;
  let turno3D = 0; // si se cierra o cambia el color mientras carga, ese visor se descarta

  const { fondo, cerrar } = abrirDialogo({
    clase: "modal-ficha",
    html: ficha({ producto, limpia: modelo?.fichaLimpia, conCajas }),
    alCerrar: () => {
      window.removeEventListener("carrito:cambio", pintarCuenta);
      quitar3D();
      cajas?.quitar();
      if (despues) despues();
    },
  });
  const buscar = (selector) => fondo.querySelector(selector);

  function pintarCuenta() {
    const verVenta = buscar("[data-ver-carrito]");
    const unidades = contarUnidades(leerCarrito());
    verVenta.querySelector(".carrito-cuenta").textContent = unidades;
    verVenta.hidden = !unidades || Boolean(modelo?.fichaLimpia);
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
    buscar(".escenario").classList.remove("viendo-3d");
    buscar(".ficha-foto").innerHTML = conCajas ? "" : fotoProducto(actual);
    if (boton3D) pintarBoton3D(false);
    cajas?.irA(fila.indexOf(actual));
  };
  const ver3D = async () => {
    quitar3D();
    const turno = turno3D;
    pintarBoton3D(true, cargandoEnBoton("Cargando"));
    buscar(".escenario").classList.add("viendo-3d");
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

  const marcarColor = () => {
    fondo.querySelectorAll("[data-color]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.color === actual.id)));
    buscar('[data-color][aria-pressed="true"]')?.scrollIntoView({ block: "nearest" });
  };
  const pintarTexto = () => {
    const contenido = contenidoFicha(actual, modelo);
    buscar("#titulo-ficha").textContent = contenido.titulo;
    buscar(".ficha-color").textContent = contenido.subtitulo;
    buscar(".ficha-desc").textContent = contenido.descripcion;
    if (muestrasDe !== modelo) {
      buscar(".muestras").innerHTML = contenido.muestras;
      muestrasDe = modelo;
    }
    marcarColor();
  };
  let muestrasDe; // modelo que tiene pintadas sus muestras: entre sus colores no se repintan
  /** Cambia el producto de la ficha, por color o pasando de caja. */
  const elegir = (elegido) => {
    actual = elegido;
    if (!modelo?.colores.some((c) => c.producto.id === elegido.id)) modelo = variantesDe(elegido, productos);
    pintarTexto();
    pintarCuenta();
    pintarCantidad(leerCantidad());
  };
  const pintarFoto = () => {
    if (boton3D?.getAttribute("aria-pressed") === "true") ver3D();
    else if (!conCajas) buscar(".ficha-foto").innerHTML = fotoProducto(actual);
  };

  pintarTexto();
  pintarFoto();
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
    const elegido = modelo.colores.find((c) => c.producto.id === muestra.dataset.color).producto;
    const en3D = buscar(".escenario").classList.contains("viendo-3d");
    if (conCajas && !en3D) return cajas.irA(fila.indexOf(elegido)); // el texto cambia cuando la caja llega
    elegir(elegido);
    pintarFoto();
  });

  if (conCajas) {
    const textos = [".ficha-color", "#titulo-ficha", ".ficha-desc", ".ficha-datos .ficha-precio", ".ficha-datos .gana"].map(buscar);
    cajas = montarCajas(buscar(".cajas"), {
      total: fila.length,
      inicial: fila.indexOf(producto),
      foto: (i) => rutaRecorte(fila[i].imagen_url),
      alMover: (d) => acompañar(textos, d),
      alCambiar: (i) => elegir(fila[i]),
    });
  }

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
