import { pantallaCargando, ocupar } from "./indicadores.js";
import { supabase } from "./supabase.js";
import { esc, dinero, toast, mensajeError, whatsappInternacional } from "./ui.js";
import { agruparCompras } from "./compras.js";
import { abrirDialogo } from "./dialogo.js";
import { confirmarEnGrande } from "./animaciones.js";
import { desplegar } from "./transiciones.js";
import { EMPRESAS, listaVentas, detalleVenta } from "./ventas-vistas.js";

// Ventas del vendedor: lista por etapas y, al tocar una, su detalle con el siguiente paso.

const LIMITE_LINEAS = 300;
const ESPERA_RECARGA_MS = 250; // una venta con varios productos avisa una vez por producto

async function cargar(tiendaId) {
  const { data, error } = await supabase.from("pedidos").select("*, productos(nombre, imagen_url)")
    .eq("tienda_id", tiendaId).order("created_at", { ascending: false }).order("compra_id").order("id").limit(LIMITE_LINEAS);
  if (error) throw error;
  return agruparCompras(data, LIMITE_LINEAS);
}

function linkConfirmacion(tienda, v) {
  const texto = [
    `¡Hola ${v.cliente_nombre}! Soy ${tienda.nombre}, de Bisnea. Este es tu pedido:`,
    ...v.lineas.map((l) => `- ${l.cantidad} x ${l.productos?.nombre || "Producto"}`),
    `Total a pagar al recibir: ${dinero(v.total)}`,
    v.punto_id ? v.direccion : `Dirección: ${v.direccion}`,
    "¿Todo correcto?",
  ].join("\n");
  return `https://wa.me/${whatsappInternacional(v.cliente_telefono)}?text=${encodeURIComponent(texto)}`;
}

export async function renderVentas(vista, tienda) {
  vista.innerHTML = pantallaCargando("Cargando ventas…");
  let ventas;
  try {
    ventas = await cargar(tienda.id);
  } catch (error) {
    vista.innerHTML = `<p class="vacio">${esc(mensajeError(error))}</p>`;
    return null;
  }
  let verTerminadas = false;
  let detalle = null; // { id, empresa, cancelando, repintar, cerrar } mientras hay una venta abierta

  vista.innerHTML = `
    <section class="billetera ventas">
      <h1 class="titulo-pantalla">Ventas</h1>
      <div class="tabs" role="group" aria-label="Mostrar">
        <button type="button" data-terminadas="no" aria-pressed="true">Pendientes</button>
        <button type="button" data-terminadas="si" aria-pressed="false">Terminadas</button></div>
      <div id="lista-ventas"></div>
    </section>`;
  const pintarLista = () => { vista.querySelector("#lista-ventas").innerHTML = listaVentas(ventas, verTerminadas); };

  const recargar = async () => {
    try {
      ventas = await cargar(tienda.id);
      pintarLista();
      if (detalle) detalle.repintar();
    } catch (error) {
      toast(mensajeError(error), "error");
    }
  };

  const abrirVenta = (id) => {
    const buscar = () => ventas.find((v) => v.compra_id === id);
    const { fondo, cerrar } = abrirDialogo({
      clase: "modal-lado",
      html: `<div class="card carrito-panel" role="dialog" aria-modal="true" aria-labelledby="titulo-carrito" tabindex="-1"><div class="paso" id="detalle-venta"></div></div>`,
      alCerrar: () => { detalle = null; },
    });
    const caja = fondo.querySelector("#detalle-venta");
    const repintar = () => { const v = buscar(); if (v) caja.innerHTML = detalleVenta(v, detalle); };
    detalle = { empresa: "xpress", cancelando: false, repintar };
    repintar();

    const ejecutar = async (boton, peticion, alTerminar) => {
      const liberar = ocupar(boton, "Guardando");
      const { data, error } = await peticion;
      if (error) { liberar(); return toast(mensajeError(error), "error"); }
      alTerminar(data);
      await recargar();
    };
    const cambiarEstado = (estado) => supabase.from("pedidos").update({ estado }).eq("compra_id", id);

    caja.addEventListener("click", (e) => {
      const empresa = e.target.closest("[data-empresa]");
      if (empresa) { detalle = { ...detalle, empresa: empresa.dataset.empresa }; return repintar(); }
      const boton = e.target.closest("[data-accion]");
      if (!boton) return;
      const v = buscar();
      switch (boton.dataset.accion) {
        case "confirmar":
          window.open(linkConfirmacion(tienda, v), "_blank", "noopener");
          return;
        case "confirmado": return ejecutar(boton, cambiarEstado("confirmado"), () => toast("Venta confirmada"));
        case "despachar":
          return ejecutar(boton, supabase.rpc("enviar_pedido", { p_pedido: v.id, p_empresa: detalle.empresa }), (d) => toast(`Guía ${EMPRESAS[d.empresa]} ${d.guia}`));
        case "entregado": return ejecutar(boton, cambiarEstado("entregado"), () => confirmarEnGrande(boton, {
          monto: dinero(v.total), texto: `Entregada a ${v.cliente_nombre}`, alCubrir: cerrar,
        }));
        case "preguntar-cancelar": detalle = { ...detalle, cancelando: true }; return repintar();
        case "cancelado": return ejecutar(boton, cambiarEstado("cancelado"), () => toast("Venta cancelada"));
        default:
      }
    });
  };

  vista.addEventListener("click", (e) => {
    const pestaña = e.target.closest("[data-terminadas]");
    if (pestaña) {
      verTerminadas = pestaña.dataset.terminadas === "si";
      vista.querySelectorAll("[data-terminadas]").forEach((b) => b.setAttribute("aria-pressed", String(b === pestaña)));
      pintarLista();
      return desplegar(vista.querySelectorAll(".venta"));
    }
    const venta = e.target.closest("[data-venta]");
    if (venta) abrirVenta(venta.dataset.venta);
  });

  // Los cambios hechos en otro dispositivo o por el dueño llegan solos.
  let espera;
  const canal = supabase.channel(`ventas:${tienda.id}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "pedidos", filter: `tienda_id=eq.${tienda.id}` }, () => {
      clearTimeout(espera);
      espera = setTimeout(recargar, ESPERA_RECARGA_MS);
    }).subscribe();
  pintarLista();

  return () => {
    clearTimeout(espera);
    supabase.removeChannel(canal);
  };
}
