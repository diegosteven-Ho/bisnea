-- Pedidos de ejemplo para mostrar el tablero (tienda "expose").
-- Uso: supabase db query --linked -f scripts/demo-pedidos.sql
do $$
declare
  v_tienda uuid := (select id from public.tiendas where slug = 'expose');
begin
  if v_tienda is null then
    raise exception 'No existe la tienda expose';
  end if;

  -- Más productos en la tienda para que el inventario se vea real.
  insert into public.tienda_productos (tienda_id, producto_id, margen)
  select v_tienda, p.id, v.margen
  from (values
    ('zapatos-gorras', 'Zapatos', 0, 8.00),
    ('zapatos-gorras', 'Zapatos', 5, 8.00),
    ('zapatos-gorras', 'Gorras', 3, 5.00),
    ('hogar', 'Cocina', 0, 10.00)
  ) as v(catalogo, categoria, salto, margen)
  join lateral (
    select pr.id from public.productos pr join public.catalogos c on c.id = pr.catalogo_id
    where c.slug = v.catalogo and pr.categoria = v.categoria
    order by pr.nombre offset v.salto limit 1
  ) p on true
  on conflict do nothing;

  update public.tienda_productos set margen = 4.00 where tienda_id = v_tienda and margen = 0;

  insert into public.pedidos (tienda_id, producto_id, cantidad, cliente_nombre, cliente_telefono, direccion,
    precio_unitario, margen_unitario, total, estado, empresa_envio, guia, created_at)
  select v_tienda, x.producto_id, d.cantidad, d.nombre, d.telefono, d.direccion,
    x.precio, x.margen, x.precio * d.cantidad, d.estado, d.empresa, d.guia, now() - d.hace
  from (values
    (1, 'María José Hernández', '70000101', 'Col. Escalón, Calle El Mirador #45, San Salvador', 1, 'pendiente', null, null, interval '6 minutes'),
    (2, 'Carlos Ernesto Martínez', '70000102', 'Res. Altavista, Polígono 12 casa 8, Ilopango', 1, 'pendiente', null, null, interval '25 minutes'),
    (3, 'Gabriela Rivas', '70000103', 'Santa Tecla, Col. Las Delicias, pasaje 3 #17', 2, 'confirmado', null, null, interval '1 hour 10 minutes'),
    (4, 'José Luis Portillo', '70000104', 'Soyapango, Urb. Bosques del Río, casa 22', 1, 'confirmado', null, null, interval '2 hours'),
    (5, 'Andrea Guadalupe Flores', '70000105', 'Antiguo Cuscatlán, Calle La Sultana #9', 1, 'en_camino', 'xpress', 'XPS-7A3F91C2', interval '4 hours'),
    (6, 'Kevin Alexander López', '70000106', 'Mejicanos, Col. Zacamil, edificio 14 apto 3', 1, 'en_camino', 'c807', 'C807-5D20B7E4', interval '6 hours'),
    (1, 'Fátima Elizabeth Mejía', '70000107', 'San Miguel, Col. Ciudad Jardín, calle 2 #31', 2, 'entregado', 'xpress', 'XPS-19C4E0AA', interval '1 day 3 hours'),
    (3, 'Roberto Carlos Alvarado', '70000108', 'Apopa, Res. Valle del Sol, senda 5 #11', 1, 'entregado', 'c807', 'C807-8F61D2B3', interval '2 days'),
    (2, 'Daniela Sofía Cruz', '70000109', 'Nuevo Cuscatlán, Calle Los Abetos #4', 1, 'cancelado', null, null, interval '2 days 5 hours')
  ) as d(n, nombre, telefono, direccion, cantidad, estado, empresa, guia, hace)
  join (
    select row_number() over (order by p.nombre) as n, p.id as producto_id,
      p.precio_base + tp.margen as precio, tp.margen
    from public.tienda_productos tp join public.productos p on p.id = tp.producto_id
    where tp.tienda_id = v_tienda
  ) x on x.n = d.n;
end $$;
