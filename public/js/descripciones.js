// Descripciones cortas para la ficha, sin tocar la base de datos.
// Los artículos de Hogar y Activewear tienen texto propio; zapatos y gorras se describen por tipo según su nombre.

const PROPIAS = {
  "Estufa 30\" 5 quemadores con horno": "Estufa de 30 pulgadas con cinco quemadores y horno, para cocinar varias cosas a la vez.",
  "Licuadora de vaso de vidrio": "Licuadora con vaso de vidrio para batidos, salsas y jugos del día a día.",
  "Hervidor eléctrico de vidrio": "Hervidor eléctrico de vidrio para tener agua caliente en minutos: café, té o sopas.",
  "Horno tostador 18L": "Horno tostador de 18 litros para hornear, tostar y recalentar sin encender el horno grande.",
  "Cámara de seguridad Wi-Fi": "Cámara de seguridad que se conecta al Wi-Fi de tu casa para ver qué pasa desde el teléfono.",
  "Proyector de galaxia astronauta": "Un astronauta que proyecta estrellas y nebulosas en el techo. Ideal para el cuarto o para regalar.",
  "Leggings de compresión": "Leggings de compresión para entrenar, correr o hacer yoga con libertad de movimiento.",
  "Top deportivo sin costuras": "Top deportivo sin costuras, cómodo para entrenar y para el día a día.",
  "Short de entrenamiento": "Short ligero de entrenamiento para el gimnasio o para salir a correr.",
  "Camiseta dry-fit": "Camiseta de tela dry-fit que seca rápido, para entrenar sin sentirte mojado.",
  "Sudadera oversize": "Sudadera de corte oversize, holgada y cómoda para el diario.",
  "Gorra deportiva ligera": "Gorra deportiva ligera para entrenar o salir a correr bajo el sol.",
};

// Del más específico al más general: gana el primer prefijo que calce con el nombre.
const POR_TIPO = [
  ["Guayos tacos", "Guayos de tacos para cancha de grama."],
  ["Guayos", "Guayos para cancha sintética, con suela de agarre para jugar con confianza."],
  ["Zapatillas fútbol", "Zapatillas de fútbol para cancha, ligeras y con buen agarre."],
  ["Tenis running", "Tenis tipo running, cómodos para caminar todo el día o salir a trotar."],
  ["Tenis bota", "Tenis de bota alta que sujetan el tobillo, para un look urbano."],
  ["Tenis skate", "Tenis estilo skate, de suela plana y ancha."],
  ["Tenis gamuza", "Tenis con acabado en gamuza, cómodos para el diario."],
  ["Tenis charol", "Tenis con acabado en charol brillante."],
  ["Tenis retro", "Tenis de estilo retro para combinar con todo."],
  ["Tenis", "Tenis casuales para combinar con todo, del trabajo a la salida."],
  ["Gorra", "Gorra de visera con diseño bordado, para completar tu estilo."],
];

/** Texto de la ficha para un producto, o cadena vacía si no hay. */
export function describir(producto) {
  if (PROPIAS[producto.nombre]) return PROPIAS[producto.nombre];
  const tipo = POR_TIPO.find(([prefijo]) => producto.nombre.startsWith(prefijo));
  return tipo ? tipo[1] : "";
}
