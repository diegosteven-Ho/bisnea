// Modelos que existen en varios colores. La clave es el nombre del archivo de la foto del producto.
// Cada color: [archivo, etiqueta, color principal, color secundario].
// `fichaLimpia`: la ficha va sin el botón "Ver venta" y con la descripción abajo.

const MODELOS = [
  { nombre: "Tenis clásicos", colores: [
    ["zg-050", "Blanco", "#f4f4f4", "#f4f4f4"], ["zg-001", "Negro", "#1b1b1d", "#1b1b1d"], ["zg-045", "Blanco, contorno negro", "#f4f4f4", "#1b1b1d"],
    ["zg-046", "Blanco y celeste", "#f4f4f4", "#8cc9e8"], ["zg-047", "Blanco, contorno azul", "#f4f4f4", "#6f8fdc"], ["zg-049", "Negro, edición roja", "#1b1b1d", "#d3262f"]] },
  { nombre: "Tenis bajos", colores: [
    ["zg-051", "Blanco y negro", "#f4f4f4", "#1b1b1d"], ["zg-017", "Negro y gris", "#1b1b1d", "#c9ccd3"], ["zg-018", "Blanco, detalle azul", "#f1f0ec", "#2b2f6b"],
    ["zg-052", "Blanco, rojo y azul", "#d8352f", "#5f86dc"], ["zg-058", "Verde y blanco", "#1f5a41", "#f4f4f4"], ["zg-059", "Café y morado", "#a39274", "#57309a"],
    ["zg-075", "Gris y blanco", "#8d9098", "#f4f4f4"], ["zg-082", "Gris y neón", "#55585e", "#c6e02c"], ["zg-083", "Negro y naranja", "#1b1b1d", "#e5622d"]] },
  { nombre: "Tenis bota", colores: [
    ["zg-056", "Blanco y negro", "#f4f4f4", "#1b1b1d"], ["zg-053", "Azul cielo", "#86a5cf", "#f4f4f4"], ["zg-054", "Negro y gris", "#1b1b1d", "#a6a8ac"],
    ["zg-055", "Rojo y blanco", "#a91f30", "#f4f4f4"], ["zg-057", "Negro y vino", "#1b1b1d", "#5a1f2a"]] },
  { nombre: "Tenis gamuza", colores: [
    ["zg-010", "Negro y blanco", "#1b1b1d", "#f4f4f4"], ["zg-004", "Gris", "#8f95a3", "#b9c7d6"], ["zg-006", "Negro y rojo", "#1b1b1d", "#b3262f"],
    ["zg-007", "Negro, franja blanca", "#1b1b1d", "#e8e8e8"], ["zg-016", "Negro y verde", "#1b1b1d", "#4f7264"]] },
  { nombre: "Tenis skate", colores: [
    ["zg-019", "Negro total", "#1b1b1d", "#1b1b1d"], ["zg-020", "Negro, logo blanco", "#1b1b1d", "#f4f4f4"], ["zg-021", "Negro y morado", "#1b1b1d", "#6a4bb5"],
    ["zg-022", "Blanco y negro", "#f4f4f4", "#1b1b1d"], ["zg-023", "Negro y dorado", "#1b1b1d", "#c7a23a"]] },
  { nombre: "Tenis running acolchados", colores: [
    ["zg-024", "Negro total", "#1b1b1d", "#1b1b1d"], ["zg-025", "Gris oscuro", "#4d5160", "#c9ccd3"], ["zg-026", "Negro y gris", "#1b1b1d", "#777b85"],
    ["zg-028", "Gris", "#6f737c", "#4d5160"], ["zg-032", "Blanco y celeste", "#eeeeee", "#a9c3d8"], ["zg-034", "Hueso y verde", "#e7e5dc", "#d3ddb0"],
    ["zg-036", "Lila", "#c9a9bd", "#5c566f"], ["zg-037", "Negro y blanco", "#1b1b1d", "#f4f4f4"], ["zg-038", "Rosa y vino", "#a85a6a", "#d8c8b8"],
    ["zg-039", "Menta y rosa", "#eab0aa", "#9dbba0"], ["zg-040", "Fucsia y azul", "#c23a94", "#3f4bb8"], ["zg-041", "Gris y coral", "#6a6c72", "#e8574f"],
    ["zg-042", "Beige y rosa", "#ddcfba", "#e58d96"], ["zg-079", "Crema y marino", "#f0eee6", "#232b4d"]] },
  { nombre: "Tenis running malla", colores: [
    ["zg-080", "Blanco y plata", "#f1f1f1", "#b9bcc2"], ["zg-031", "Blanco y rosa", "#f1f1f1", "#e2aebb"], ["zg-078", "Blanco y marino", "#f1f1f1", "#232b4d"]] },
  { nombre: "Tenis running retro", colores: [
    ["zg-027", "Blanco y plateado", "#f1f1f1", "#b7b2b8"], ["zg-029", "Crema", "#e6e0d2", "#cfc8b4"]] },
  { nombre: "Tenis running urbanos", colores: [
    ["zg-071", "Blanco y negro", "#f4f4f4", "#1b1b1d"], ["zg-068", "Azul marino", "#1f2a4a", "#f4f4f4"], ["zg-069", "Negro, suela blanca", "#1b1b1d", "#f4f4f4"],
    ["zg-072", "Crema y celeste", "#efeadb", "#8fb0c2"], ["zg-074", "Blanco y rojo", "#f4f4f4", "#cf2f3a"]] },
  { nombre: "Tenis running técnicos", colores: [
    ["zg-073", "Gris y plata", "#a5a7ab", "#e2e2e2"], ["zg-070", "Café y plata", "#4b433d", "#b9bcc2"]] },
  { nombre: "Tenis puntera concha", colores: [
    ["zg-067", "Blanco", "#f4f4f4", "#1b1b1d"], ["zg-064", "Negro", "#1b1b1d", "#f4f4f4"]] },
  { nombre: "Tenis suela miel", colores: [
    ["zg-065", "Blanco", "#f1f1f1", "#d99a3c"], ["zg-066", "Azul", "#3f63c8", "#8fbfe6"]] },
  { nombre: "Tenis suela rosa", colores: [
    ["zg-061", "Blanco", "#f1f1f1", "#d9b3bd"], ["zg-063", "Estampado", "#1b1b1d", "#d9b3bd"]] },
  { nombre: "Guayos sintética", fichaLimpia: true, colores: [
    ["zg-085", "Negro charol", "#1b1b1d", "#b8bcc6"], ["zg-086", "Blanco y dorado", "#b7a25e", "#f4f4f4"], ["zg-087", "Rojo y blanco", "#a3202c", "#f4f4f4"]] },
  { nombre: "Gorra clásica", colores: [
    ["zg-111", "Azul rey", "#2a3fc4", "#2a3fc4"], ["zg-112", "Roja", "#c01f31", "#c01f31"], ["zg-113", "Negra", "#1b1b1d", "#1b1b1d"]] },
  { nombre: "Gorra plana clásica", colores: [
    ["zg-185", "Azul", "#2a2a86", "#2a2a86"], ["zg-186", "Roja", "#c01f31", "#c01f31"]] },
  { nombre: "Gorra plana logo blanco", colores: [
    ["zg-187", "Verde", "#24543a", "#24543a"], ["zg-188", "Roja", "#c01f31", "#c01f31"]] },
  { nombre: "Gorra letras blancas", colores: [
    ["zg-129", "Azul", "#3a3fd0", "#3a3fd0"], ["zg-115", "Café", "#4a4036", "#4a4036"]] },
  { nombre: "Gorra parches divertidos", colores: [
    ["zg-164", "Negra", "#1b1b1d", "#1b1b1d"], ["zg-168", "Café", "#5a5046", "#5a5046"]] },
];

export const archivoDe = (producto) => producto.imagen_url?.split("/").pop().replace(/\.\w+$/, "") ?? "";

const MODELO_DE = new Map(MODELOS.flatMap((m) => m.colores.map(([archivo]) => [archivo, m])));

/** Colores disponibles del mismo modelo, o null si el producto es único. */
export function variantesDe(producto, productos) {
  const modelo = MODELO_DE.get(archivoDe(producto));
  if (!modelo) return null;
  const colores = modelo.colores.flatMap(([archivo, etiqueta, principal, secundario]) => {
    const encontrado = productos.find((p) => archivoDe(p) === archivo);
    return encontrado ? [{ producto: encontrado, etiqueta, principal, secundario }] : [];
  });
  return colores.length > 1 ? { nombre: modelo.nombre, colores, fichaLimpia: Boolean(modelo.fichaLimpia) } : null;
}

/** Una entrada por modelo: `producto` es el primer color de `visibles` y `modelo` trae todos sus colores (null si es único). */
export function agruparModelos(visibles, productos) {
  const entradas = visibles.map((producto) => ({ producto, modelo: variantesDe(producto, productos) }));
  const primero = new Map();
  entradas.forEach(({ producto, modelo }) => {
    if (modelo && !primero.has(modelo.nombre)) primero.set(modelo.nombre, producto.id);
  });
  return entradas.filter(({ producto, modelo }) => !modelo || primero.get(modelo.nombre) === producto.id);
}
