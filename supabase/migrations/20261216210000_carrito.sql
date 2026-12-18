-- Carrito: una compra agrupa varios productos. Cada fila de pedidos es una línea y compra_id las une.
-- Los pedidos anteriores quedan como compras de una sola línea.
alter table public.pedidos add column compra_id uuid not null default gen_random_uuid();
create index pedidos_compra_idx on public.pedidos (compra_id);

create function public.crear_compra(
  p_items jsonb,
  p_nombre text,
  p_telefono text,
  p_direccion text,
  p_metodo text default 'efectivo',
  p_vendedor text default null
) returns json
language plpgsql security definer set search_path = '' as $$
declare
  c_max_lineas constant int := 30;
  v_vendedor public.tiendas;
  v_compra uuid := gen_random_uuid();
  v_lineas int;
  v_insertadas int;
begin
  if p_metodo is null or p_metodo not in ('efectivo', 'tarjeta') then
    raise exception 'Método de pago no válido';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El carrito está vacío';
  end if;
  v_lineas := jsonb_array_length(p_items);
  if v_lineas > c_max_lineas then
    raise exception 'El carrito admite hasta % productos distintos', c_max_lineas;
  end if;
  if (select count(distinct i.producto) from jsonb_to_recordset(p_items) as i(producto uuid)) <> v_lineas then
    raise exception 'Hay productos repetidos o incompletos en el carrito';
  end if;

  if p_vendedor is not null then
    select * into v_vendedor from public.tiendas where slug = p_vendedor;
    if not found then
      raise exception 'El código de vendedor no existe';
    end if;
  end if;

  insert into public.pedidos (
    compra_id, tienda_id, producto_id, cantidad, cliente_nombre, cliente_telefono, direccion,
    precio_unitario, margen_unitario, total, metodo_pago
  )
  select v_compra, v_vendedor.id, pr.id, i.cantidad, trim(p_nombre), p_telefono, trim(p_direccion),
    pr.precio_base + pr.comision, case when v_vendedor.id is null then 0 else pr.comision end,
    (pr.precio_base + pr.comision) * i.cantidad, p_metodo
  from jsonb_to_recordset(p_items) as i(producto uuid, cantidad int)
  join public.productos pr on pr.id = i.producto and pr.activo;

  get diagnostics v_insertadas = row_count;
  if v_insertadas <> v_lineas then
    raise exception 'Uno de los productos ya no está disponible';
  end if;

  return (
    select json_build_object('id', v_compra, 'total', sum(p.total),
      'productos', json_agg(json_build_object('nombre', pr.nombre, 'cantidad', p.cantidad, 'subtotal', p.total) order by pr.nombre))
    from public.pedidos p join public.productos pr on pr.id = p.producto_id
    where p.compra_id = v_compra
  );
end;
$$;
revoke all on function public.crear_compra(jsonb, text, text, text, text, text) from public;
grant execute on function public.crear_compra(jsonb, text, text, text, text, text) to anon, authenticated;

-- Despachar un pedido despacha toda su compra, con una sola guía.
create or replace function public.enviar_pedido(p_pedido uuid, p_empresa text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  v_pedido public.pedidos;
  v_guia text;
begin
  if p_empresa is null or p_empresa not in ('xpress', 'c807') then
    raise exception 'Empresa de envío no válida';
  end if;

  select pe.* into v_pedido from public.pedidos pe
  left join public.tiendas t on t.id = pe.tienda_id
  where pe.id = p_pedido
    and (t.owner = (select auth.uid()) or (pe.tienda_id is null and public.es_admin()));
  if not found then
    raise exception 'Pedido no encontrado';
  end if;
  if v_pedido.estado in ('entregado', 'cancelado') then
    raise exception 'Este pedido ya está cerrado';
  end if;

  v_guia := case p_empresa when 'xpress' then 'XPS' else 'C807' end
    || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  update public.pedidos
  set estado = 'en_camino', empresa_envio = p_empresa, guia = v_guia
  where compra_id = v_pedido.compra_id and estado not in ('entregado', 'cancelado');

  return json_build_object('id', v_pedido.id, 'guia', v_guia, 'empresa', p_empresa);
end;
$$;

-- Los conteos pasan a ser de compras, no de líneas.
create or replace view public.liquidacion_semanal with (security_invoker = true) as
select
  tienda_id,
  date_trunc('week', created_at)::date as semana,
  count(distinct compra_id) filter (where estado <> 'cancelado') as pedidos,
  coalesce(sum(total) filter (where estado <> 'cancelado'), 0) as ventas,
  coalesce(sum(margen_unitario * cantidad) filter (where estado <> 'cancelado'), 0) as ganancia
from public.pedidos
group by tienda_id, date_trunc('week', created_at);

create or replace function public.admin_vendedores()
returns table (
  tienda_id uuid, tienda text, slug text, email text, creada timestamptz,
  productos bigint, pedidos bigint, entregados bigint, cancelados bigint,
  ventas numeric, ganancia_vendedor numeric, pago_semana numeric, ultima_venta timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_admin();
  return query
  select t.id, t.nombre, t.slug, u.email::text, t.created_at,
    (select count(*) from public.tienda_productos tp where tp.tienda_id = t.id),
    count(distinct p.compra_id) filter (where p.estado <> 'cancelado'),
    count(distinct p.compra_id) filter (where p.estado = 'entregado'),
    count(distinct p.compra_id) filter (where p.estado = 'cancelado'),
    coalesce(sum(p.total) filter (where p.estado <> 'cancelado'), 0),
    coalesce(sum(p.margen_unitario * p.cantidad) filter (where p.estado <> 'cancelado'), 0),
    coalesce(sum(p.margen_unitario * p.cantidad) filter (where p.estado <> 'cancelado' and p.created_at >= date_trunc('week', now())), 0),
    max(p.created_at)
  from public.tiendas t
  join auth.users u on u.id = t.owner
  left join public.pedidos p on p.tienda_id = t.id
  group by t.id, u.email
  order by 10 desc;
end;
$$;

create or replace function public.admin_ventas_diarias(p_dias int default 14)
returns table (dia date, pedidos bigint, ventas numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_admin();
  return query
  select d::date, count(distinct p.compra_id), coalesce(sum(p.total), 0)
  from generate_series(current_date - (least(greatest(p_dias, 1), 90) - 1), current_date, interval '1 day') d
  left join public.pedidos p on p.created_at::date = d::date and p.estado <> 'cancelado'
  group by d order by d;
end;
$$;

create or replace function public.admin_ventas_directas()
returns table (pedidos bigint, entregados bigint, cancelados bigint, ventas numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_admin();
  return query
  select count(distinct p.compra_id) filter (where p.estado <> 'cancelado'),
    count(distinct p.compra_id) filter (where p.estado = 'entregado'),
    count(distinct p.compra_id) filter (where p.estado = 'cancelado'),
    coalesce(sum(p.total) filter (where p.estado <> 'cancelado'), 0)
  from public.pedidos p where p.tienda_id is null;
end;
$$;

-- Registro de ventas: suma compra_id para mostrar juntas las líneas de una compra.
drop function public.admin_pedidos(uuid, int);
create function public.admin_pedidos(p_tienda uuid default null, p_limite int default 100)
returns table (
  id uuid, compra_id uuid, tienda text, slug text, producto text, cantidad int, cliente text, telefono text, direccion text,
  total numeric, ganancia numeric, estado text, metodo_pago text, empresa_envio text, guia text, creado timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_admin();
  return query
  select p.id, p.compra_id, coalesce(t.nombre, 'Bisnea (directa)'), t.slug, pr.nombre, p.cantidad, p.cliente_nombre,
    p.cliente_telefono, p.direccion, p.total, p.margen_unitario * p.cantidad, p.estado, p.metodo_pago,
    p.empresa_envio, p.guia, p.created_at
  from public.pedidos p
  left join public.tiendas t on t.id = p.tienda_id
  join public.productos pr on pr.id = p.producto_id
  where p_tienda is null or p.tienda_id = p_tienda
  order by p.created_at desc, p.compra_id, p.id
  limit least(greatest(p_limite, 1), 500);
end;
$$;
revoke all on function public.admin_pedidos(uuid, int) from public, anon;
grant execute on function public.admin_pedidos(uuid, int) to authenticated;
