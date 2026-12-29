-- Registro de vendedores con DUI y cuenta de banco (lo aprueba el dueño) y puntos de recogida.
-- Solo agrega: el sitio publicado sigue funcionando con esta migración aplicada.

-- 1) Datos privados del vendedor. Van aparte de "tiendas", que otros pueden leer y el vendedor puede editar.
create table public.vendedores_datos (
  tienda_id uuid primary key references public.tiendas (id) on delete cascade,
  dui text not null unique check (dui ~ '^[0-9]{8}-[0-9]$'),
  dui_frente text not null,
  dui_reverso text not null,
  banco text not null check (char_length(banco) between 2 and 60),
  tipo_cuenta text not null check (tipo_cuenta in ('ahorro', 'corriente')),
  numero_cuenta text not null check (numero_cuenta ~ '^[0-9]{6,20}$'),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobado', 'rechazado')),
  created_at timestamptz not null default now()
);
alter table public.vendedores_datos enable row level security;
create policy "vendedor y admin ven el registro" on public.vendedores_datos for select to authenticated
  using ((select public.es_admin())
    or exists (select 1 from public.tiendas t where t.id = tienda_id and t.owner = (select auth.uid())));
-- Sin permisos de escritura: se guarda y se aprueba solo con las funciones de abajo.
revoke all on public.vendedores_datos from anon, authenticated;
grant select on public.vendedores_datos to authenticated;

-- 2) Fotos del DUI en un bucket privado: cada quien sube a su carpeta y solo el administrador las ve.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 5242880, array['image/jpeg']);
create policy "cada quien sube sus documentos" on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "admin ve los documentos" on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and (select public.es_admin()));

create function public.registrar_vendedor(
  p_nombre text, p_slug text, p_whatsapp text, p_dui text, p_frente text, p_reverso text,
  p_banco text, p_tipo text, p_cuenta text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_tienda uuid;
begin
  if v_uid is null then
    raise exception 'Entrá a tu cuenta primero';
  end if;
  if p_frente = p_reverso or (
    select count(*) from storage.objects o
    where o.bucket_id = 'documentos' and o.name in (p_frente, p_reverso)
      and (storage.foldername(o.name))[1] = v_uid::text) <> 2 then
    raise exception 'Faltan las fotos del DUI';
  end if;
  if exists (select 1 from public.vendedores_datos d join public.tiendas t on t.id = d.tienda_id
    where d.dui = p_dui and t.owner <> v_uid) then
    raise exception 'Ese DUI ya está registrado';
  end if;

  select id into v_tienda from public.tiendas where owner = v_uid order by created_at limit 1;
  if v_tienda is null then
    insert into public.tiendas (owner, slug, nombre, whatsapp)
    values (v_uid, p_slug, trim(p_nombre), p_whatsapp) returning id into v_tienda;
  else
    -- Solo se corrige un registro rechazado; uno pendiente o aprobado no se toca.
    if not exists (select 1 from public.vendedores_datos where tienda_id = v_tienda and estado = 'rechazado') then
      raise exception 'Tu registro ya fue enviado';
    end if;
    update public.tiendas set nombre = trim(p_nombre), whatsapp = p_whatsapp where id = v_tienda;
  end if;

  insert into public.vendedores_datos (tienda_id, dui, dui_frente, dui_reverso, banco, tipo_cuenta, numero_cuenta)
  values (v_tienda, p_dui, p_frente, p_reverso, trim(p_banco), p_tipo, p_cuenta)
  on conflict (tienda_id) do update set dui = excluded.dui, dui_frente = excluded.dui_frente,
    dui_reverso = excluded.dui_reverso, banco = excluded.banco, tipo_cuenta = excluded.tipo_cuenta,
    numero_cuenta = excluded.numero_cuenta, estado = 'pendiente', created_at = now();
end;
$$;

create function public.admin_revisar_vendedor(p_tienda uuid, p_estado text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.exigir_admin();
  if p_estado is null or p_estado not in ('aprobado', 'rechazado') then
    raise exception 'Estado no válido';
  end if;
  update public.vendedores_datos set estado = p_estado where tienda_id = p_tienda;
  if not found then
    raise exception 'Registro no encontrado';
  end if;
end;
$$;

-- 3) Puntos donde el cliente recoge el producto. Los administra el dueño.
create table public.puntos_recogida (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(trim(nombre)) between 2 and 60),
  direccion text not null check (char_length(trim(direccion)) between 5 and 200),
  horario text not null default '' check (char_length(horario) <= 80),
  activo boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.puntos_recogida enable row level security;
create policy "puntos para cuentas" on public.puntos_recogida for select to authenticated
  using (activo or (select public.es_admin()));
create policy "admin agrega puntos" on public.puntos_recogida for insert to authenticated
  with check ((select public.es_admin()));
create policy "admin edita puntos" on public.puntos_recogida for update to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));
revoke all on public.puntos_recogida from anon, authenticated;
grant select, insert, update on public.puntos_recogida to authenticated;

alter table public.pedidos add column punto_id uuid references public.puntos_recogida (id);
create index pedidos_punto_idx on public.pedidos (punto_id) where punto_id is not null;

-- crear_compra suma p_punto al final; quien no lo manda sigue igual.
drop function public.crear_compra(jsonb, text, text, text, text, text);
create function public.crear_compra(
  p_items jsonb,
  p_nombre text,
  p_telefono text,
  p_direccion text,
  p_metodo text default 'efectivo',
  p_vendedor text default null,
  p_punto uuid default null
) returns json
language plpgsql security definer set search_path = '' as $$
declare
  c_max_lineas constant int := 30;
  v_vendedor public.tiendas;
  v_direccion text := trim(p_direccion);
  v_compra uuid := gen_random_uuid();
  v_lineas int;
  v_insertadas int;
begin
  if p_metodo is null or p_metodo not in ('efectivo', 'tarjeta') then
    raise exception 'Método de pago no válido';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La venta no tiene productos';
  end if;
  v_lineas := jsonb_array_length(p_items);
  if v_lineas > c_max_lineas then
    raise exception 'Una venta admite hasta % productos distintos', c_max_lineas;
  end if;
  if (select count(distinct i.producto) from jsonb_to_recordset(p_items) as i(producto uuid)) <> v_lineas then
    raise exception 'Hay productos repetidos o incompletos en la venta';
  end if;

  if p_vendedor is not null then
    select * into v_vendedor from public.tiendas where slug = p_vendedor;
    if not found then
      raise exception 'El código de vendedor no existe';
    end if;
  end if;

  if p_punto is not null then
    select 'Recoge en ' || pr.nombre || ': ' || pr.direccion into v_direccion
    from public.puntos_recogida pr where pr.id = p_punto and pr.activo;
    if not found then
      raise exception 'Ese punto de recogida ya no está disponible';
    end if;
  end if;

  insert into public.pedidos (
    compra_id, tienda_id, producto_id, cantidad, cliente_nombre, cliente_telefono, direccion,
    precio_unitario, margen_unitario, total, metodo_pago, punto_id
  )
  select v_compra, v_vendedor.id, pr.id, i.cantidad, trim(p_nombre), p_telefono, v_direccion,
    pr.precio_base + pr.comision, case when v_vendedor.id is null then 0 else pr.comision end,
    (pr.precio_base + pr.comision) * i.cantidad, p_metodo, p_punto
  from jsonb_to_recordset(p_items) as i(producto uuid, cantidad int)
  join public.productos pr on pr.id = i.producto and pr.activo;

  get diagnostics v_insertadas = row_count;
  if v_insertadas <> v_lineas then
    raise exception 'Uno de los productos ya no está disponible';
  end if;

  return (
    select json_build_object('id', v_compra, 'total', sum(p.total), 'direccion', v_direccion,
      'productos', json_agg(json_build_object('nombre', pr.nombre, 'cantidad', p.cantidad, 'subtotal', p.total) order by pr.nombre))
    from public.pedidos p join public.productos pr on pr.id = p.producto_id
    where p.compra_id = v_compra
  );
end;
$$;

-- El registro de ventas del dueño dice si el pedido se recoge y dónde.
drop function public.admin_pedidos(uuid, int);
create function public.admin_pedidos(p_tienda uuid default null, p_limite int default 100)
returns table (
  id uuid, compra_id uuid, tienda text, slug text, producto text, cantidad int, cliente text, telefono text, direccion text,
  total numeric, ganancia numeric, estado text, metodo_pago text, empresa_envio text, guia text, creado timestamptz, punto text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_admin();
  return query
  select p.id, p.compra_id, coalesce(t.nombre, 'Bisnea (directa)'), t.slug, pr.nombre, p.cantidad, p.cliente_nombre,
    p.cliente_telefono, p.direccion, p.total, p.margen_unitario * p.cantidad, p.estado, p.metodo_pago,
    p.empresa_envio, p.guia, p.created_at, pu.nombre
  from public.pedidos p
  left join public.tiendas t on t.id = p.tienda_id
  left join public.puntos_recogida pu on pu.id = p.punto_id
  join public.productos pr on pr.id = p.producto_id
  where p_tienda is null or p.tienda_id = p_tienda
  order by p.created_at desc, p.compra_id, p.id
  limit least(greatest(p_limite, 1), 500);
end;
$$;

revoke all on function public.registrar_vendedor(text, text, text, text, text, text, text, text, text) from public, anon;
revoke all on function public.admin_revisar_vendedor(uuid, text) from public, anon;
revoke all on function public.crear_compra(jsonb, text, text, text, text, text, uuid) from public;
revoke all on function public.admin_pedidos(uuid, int) from public, anon;
grant execute on function public.registrar_vendedor(text, text, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.admin_revisar_vendedor(uuid, text) to authenticated;
grant execute on function public.crear_compra(jsonb, text, text, text, text, text, uuid) to anon, authenticated;
grant execute on function public.admin_pedidos(uuid, int) to authenticated;
