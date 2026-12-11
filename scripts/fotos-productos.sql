-- Fotos reales para Hogar y Activewear.
update public.productos set imagen_url = '/img/productos/hogar-estufa.jpg', emoji = null where nombre = 'Estufa 30" 5 quemadores con horno';
update public.productos set imagen_url = '/img/productos/hogar-licuadora.jpg', emoji = null where nombre = 'Licuadora de vaso de vidrio';
update public.productos set imagen_url = '/img/productos/hogar-hervidor.jpg', emoji = null where nombre = 'Hervidor eléctrico de vidrio';
update public.productos set imagen_url = '/img/productos/hogar-freidora.jpg', emoji = null where nombre = 'Freidora de aire';
update public.productos set imagen_url = '/img/productos/hogar-camara.jpg', emoji = null where nombre = 'Cámara de seguridad Wi-Fi';
update public.productos set imagen_url = '/img/productos/hogar-proyector.jpg', emoji = null where nombre = 'Proyector de galaxia astronauta';
update public.productos set imagen_url = '/img/productos/active-leggings.jpg', emoji = null where nombre = 'Leggings de compresión';
update public.productos set imagen_url = '/img/productos/active-top.jpg', emoji = null where nombre = 'Top deportivo sin costuras';
update public.productos set imagen_url = '/img/productos/active-short.jpg', emoji = null where nombre = 'Short de entrenamiento';
update public.productos set imagen_url = '/img/productos/active-camiseta.jpg', emoji = null where nombre = 'Camiseta dry-fit';
update public.productos set imagen_url = '/img/productos/active-sudadera.jpg', emoji = null where nombre = 'Sudadera oversize';
update public.productos set imagen_url = '/img/productos/active-gorra.jpg', emoji = null where nombre = 'Gorra deportiva ligera';
update public.productos set nombre = 'Horno tostador 18L' where nombre = 'Freidora de aire';
update public.productos set emoji = null where imagen_url is not null;
