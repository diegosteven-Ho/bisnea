// Iconos de línea (trazo 1.75) para la interfaz del cliente.
const svg = (ruta) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ruta}</svg>`;

export const ICONO_BUSCAR = svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>');
export const ICONO_CERRAR = svg('<path d="M6 6l12 12M18 6 6 18"/>');
export const ICONO_MENU = svg('<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></g>');
export const ICONO_CATALOGO = svg('<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>');
export const ICONO_VENTAS = svg('<path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z"/><path d="M9.5 8.5h5M9.5 12.5h5"/>');
export const ICONO_BILLETERA = svg('<path d="M17.5 7.5V5.8A1.8 1.8 0 0 0 15.7 4H6a2 2 0 0 0-2 2v11.5A2.5 2.5 0 0 0 6.5 20h11.7a1.8 1.8 0 0 0 1.8-1.8V9.3a1.8 1.8 0 0 0-1.8-1.8H6"/><path d="M16 13.7h.01"/>');
export const ICONO_PERFIL = svg('<circle cx="12" cy="8.300" r="3.800"/><path d="M4.800 19.800c.700-3.600 3.600-5.600 7.200-5.600s6.500 2 7.200 5.600"/>');
export const ICONO_FAVORITO = svg('<path d="M12 20S4 15.200 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300C20 15.200 12 20 12 20z"/>');
export const ICONO_CHECK = svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>');
export const ICONO_ATRAS = svg('<path d="M15 6l-6 6 6 6"/>');
export const ICONO_VER = svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>');
export const ICONO_OCULTAR = svg('<path d="M9.9 5.8A9 9 0 0 1 12 5.5c6 0 9.500 6.500 9.500 6.500a16 16 0 0 1-2.600 3.300M6.200 7.300A15.500 15.500 0 0 0 2.500 12S6 18.500 12 18.500a9 9 0 0 0 4.200-1M10 10a2.800 2.800 0 0 0 4 4M4 4l16 16"/>');
export const ICONO_VENDER = svg('<path d="M6.300 8h11.400l1 10.300a2 2 0 0 1-2 2.200H7.300a2 2 0 0 1-2-2.200z"/><path d="M9 10.500V7a3 3 0 0 1 6 0v3.500"/>');
