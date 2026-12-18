// Iconos de línea (trazo 1.75) para la interfaz del cliente.
const svg = (ruta) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ruta}</svg>`;

export const ICONO_BUSCAR = svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>');
export const ICONO_CERRAR = svg('<path d="M6 6l12 12M18 6 6 18"/>');
export const ICONO_CARRITO = svg('<path d="M3 4h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6"/><circle cx="9.5" cy="19.5" r="1.2"/><circle cx="17" cy="19.5" r="1.2"/>');
export const ICONO_CHECK = svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>');
export const ICONO_ATRAS = svg('<path d="M15 6l-6 6 6 6"/>');
