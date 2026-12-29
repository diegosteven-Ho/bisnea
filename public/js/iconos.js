// Iconos de línea (trazo 1.75) para la interfaz del cliente.
const svg = (ruta) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ruta}</svg>`;

export const ICONO_BUSCAR = svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>');
export const ICONO_CERRAR = svg('<path d="M6 6l12 12M18 6 6 18"/>');
export const ICONO_MENU = svg('<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></g>');
export const ICONO_CATALOGO = svg('<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>');
export const ICONO_VENTAS = svg('<path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z"/><path d="M9.5 8.5h5M9.5 12.5h5"/>');
export const ICONO_BILLETERA = svg('<path d="M17.5 7.5V5.8A1.8 1.8 0 0 0 15.7 4H6a2 2 0 0 0-2 2v11.5A2.5 2.5 0 0 0 6.5 20h11.7a1.8 1.8 0 0 0 1.8-1.8V9.3a1.8 1.8 0 0 0-1.8-1.8H6"/><path d="M16 13.7h.01"/>');
export const ICONO_PDF = svg('<path d="M13.5 3.5H7a1.8 1.8 0 0 0-1.8 1.8v13.4A1.8 1.8 0 0 0 7 20.5h10a1.8 1.8 0 0 0 1.8-1.8V8.8z"/><path d="M13.5 3.5v5.3h5.3M12 12v5M9.8 14.9 12 17l2.2-2.1"/>');
export const ICONO_CHECK = svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>');
export const ICONO_ATRAS = svg('<path d="M15 6l-6 6 6 6"/>');
