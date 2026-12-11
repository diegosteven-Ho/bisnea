-- Vendedores de ejemplo (sin contraseña, no pueden iniciar sesión) con tiendas y ventas de 14 días.
do $$
declare
  v record;
  v_user uuid;
  v_tienda uuid;
  v_prod record;
  i int;
  nombres text[] := array['Ana Lucía Romero','Jorge Alberto Pineda','Karla Beatriz Orellana','Luis Fernando Castro','Sofía Marisol Ayala',
    'Miguel Ángel Sorto','Paola Andrea Guzmán','Óscar René Molina','Valeria Nohemí Rivas','Héctor Daniel Quintanilla',
    'Claudia Patricia Menjívar','Ernesto José Aguilar','Wendy Carolina Bonilla','Rafael Antonio Escobar','Diana Marcela Chávez'];
  lugares text[] := array['Col. Médica, San Salvador','Santa Tecla, Col. Utila','Soyapango, Res. Las Margaritas','Ilopango, Col. Santa Lucía',
    'Antiguo Cuscatlán, Res. Madre Selva','Mejicanos, Col. Montebello','San Miguel, Col. Gavidia','Santa Ana, Col. Ciudad Real',
    'Apopa, Res. Altos de Popotlán','Ciudad Merliot, Calle Chiltiupán'];
  estados text[] := array['entregado','entregado','entregado','en_camino','confirmado','pendiente','entregado','cancelado'];
begin
  for v in select * from (values
    ('karla.orellana@demo.bisnea.loan', 'Gorras El Sivar', 'gorras-el-sivar', '50370000201', 'zapatos-gorras', 18),
    ('luis.castro@demo.bisnea.loan', 'Tenis Express SV', 'tenis-express-sv', '50370000202', 'zapatos-gorras', 14),
    ('sofia.ayala@demo.bisnea.loan', 'Fit Girl Store', 'fit-girl-store', '50370000203', 'activewear', 12),
    ('miguel.sorto@demo.bisnea.loan', 'Casa y Cocina Miguel', 'casa-cocina-miguel', '50370000204', 'hogar', 7),
    ('paola.guzman@demo.bisnea.loan', 'Todo a Tu Puerta', 'todo-a-tu-puerta', '50370000205', 'zapatos-gorras', 10)
  ) as x(email, tienda, slug, whatsapp, catalogo, ventas)
  loop
    if exists (select 1 from public.tiendas where slug = v.slug) then continue; end if;
    v_user := gen_random_uuid();
    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at,
      raw_app_meta_data, raw_user_meta_data)
    values (v_user, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v.email, '',
      now() - interval '20 days', now(), '{"provider":"email","providers":["email"]}', '{}');
    insert into public.tiendas (id, owner, slug, nombre, whatsapp, created_at)
    values (gen_random_uuid(), v_user, v.slug, v.tienda, v.whatsapp, now() - interval '18 days')
    returning id into v_tienda;

    insert into public.tienda_productos (tienda_id, producto_id, margen)
    select v_tienda, p.id, 4 + (row_number() over ()) % 5
    from public.productos p join public.catalogos c on c.id = p.catalogo_id
    where c.slug = v.catalogo order by p.nombre limit 8;

    for i in 1..v.ventas loop
      select tp.producto_id, p.precio_base + tp.margen as precio, tp.margen into v_prod
      from public.tienda_productos tp join public.productos p on p.id = tp.producto_id
      where tp.tienda_id = v_tienda order by random() limit 1;
      insert into public.pedidos (tienda_id, producto_id, cantidad, cliente_nombre, cliente_telefono, direccion,
        precio_unitario, margen_unitario, total, estado, metodo_pago, empresa_envio, guia, created_at)
      select v_tienda, v_prod.producto_id, q, nombres[1 + floor(random() * 15)::int], '7000' || lpad((300 + i)::text, 4, '0'),
        lugares[1 + floor(random() * 10)::int], v_prod.precio, v_prod.margen, v_prod.precio * q, e,
        case when random() < .4 then 'tarjeta' else 'efectivo' end,
        case when e in ('entregado', 'en_camino') then (case when random() < .6 then 'xpress' else 'c807' end) end,
        case when e in ('entregado', 'en_camino') then (case when random() < .6 then 'XPS-' else 'C807-' end)
          || upper(substr(md5(random()::text), 1, 8)) end,
        now() - (floor(random() * 14) || ' days')::interval - (floor(random() * 10) || ' hours')::interval
      from (select 1 + floor(random() * 2)::int as q, estados[1 + floor(random() * 8)::int] as e) r;
    end loop;
  end loop;
end $$;
