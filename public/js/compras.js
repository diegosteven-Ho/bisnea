// Una compra del carrito llega como varias filas de pedidos con el mismo compra_id.

/**
 * Une las filas en compras, en el mismo orden. Cada compra conserva los datos de su primera fila
 * y agrega `lineas` y el `total` de todas. Si la consulta llegó a su límite, descarta la última
 * compra porque puede venir incompleta.
 */
export function agruparCompras(filas, limite) {
  const ids = [...new Set(filas.map((f) => f.compra_id))];
  const compras = ids.map((id) => {
    const lineas = filas.filter((f) => f.compra_id === id);
    return { ...lineas[0], lineas, total: lineas.reduce((suma, l) => suma + Number(l.total), 0) };
  });
  return filas.length >= limite && compras.length > 1 ? compras.slice(0, -1) : compras;
}

/** Lo que gana el vendedor con las líneas de una compra. */
export const gananciaDe = (lineas) => lineas.reduce((suma, l) => suma + Number(l.margen_unitario) * l.cantidad, 0);
