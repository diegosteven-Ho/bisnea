-- Panel de administrador: rol admin y consultas agregadas protegidas.
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- Sin políticas: nadie lee la tabla por la API; se consulta con es_admin().

create function public.es_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

create function public.exigir_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.es_admin() then
    raise exception 'Solo administradores';
  end if;
end;
$$;

-- Resumen por vendedor y tienda.
create function public.admin_vendedores()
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
    count(p.id) filter (where p.estado <> 'cancelado'),
    count(p.id) filter (where p.estado = 'entregado'),
    count(p.id) filter (where p.estado = 'cancelado'),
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

-- Ventas por día (últimos N días).
create function public.admin_ventas_diarias(p_dias int default 14)
returns table (dia date, pedidos bigint, ventas numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_admin();
  return query
  select d::date, count(p.id), coalesce(sum(p.total), 0)
  from generate_series(current_date - (least(greatest(p_dias, 1), 90) - 1), current_date, interval '1 day') d
  left join public.pedidos p on p.created_at::date = d::date and p.estado <> 'cancelado'
  group by d order by d;
end;
$$;

-- Ventas por catálogo.
create function public.admin_ventas_catalogo()
returns table (catalogo text, pedidos bigint, ventas numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_admin();
  return query
  select c.nombre, count(p.id), coalesce(sum(p.total), 0)
  from public.catalogos c
  left join public.productos pr on pr.catalogo_id = c.id
  left join public.pedidos p on p.producto_id = pr.id and p.estado <> 'cancelado'
  group by c.nombre order by 3 desc;
end;
$$;

-- Registro de pedidos (de todas las tiendas o de una).
create function public.admin_pedidos(p_tienda uuid default null, p_limite int default 100)
returns table (
  id uuid, tienda text, slug text, producto text, cantidad int, cliente text, direccion text,
  total numeric, ganancia numeric, estado text, metodo_pago text, empresa_envio text, guia text, creado timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_admin();
  return query
  select p.id, t.nombre, t.slug, pr.nombre, p.cantidad, p.cliente_nombre, p.direccion,
    p.total, p.margen_unitario * p.cantidad, p.estado, p.metodo_pago, p.empresa_envio, p.guia, p.created_at
  from public.pedidos p
  join public.tiendas t on t.id = p.tienda_id
  join public.productos pr on pr.id = p.producto_id
  where p_tienda is null or p.tienda_id = p_tienda
  order by p.created_at desc
  limit least(greatest(p_limite, 1), 500);
end;
$$;

revoke all on function public.es_admin() from public;
revoke all on function public.exigir_admin() from public, anon, authenticated;
revoke all on function public.admin_vendedores() from public, anon;
revoke all on function public.admin_ventas_diarias(int) from public, anon;
revoke all on function public.admin_ventas_catalogo() from public, anon;
revoke all on function public.admin_pedidos(uuid, int) from public, anon;
grant execute on function public.es_admin() to authenticated;
grant execute on function public.admin_vendedores() to authenticated;
grant execute on function public.admin_ventas_diarias(int) to authenticated;
grant execute on function public.admin_ventas_catalogo() to authenticated;
grant execute on function public.admin_pedidos(uuid, int) to authenticated;

-- Diego es el primer administrador.
insert into public.admins (user_id)
select id from auth.users where email = 'diego.steven200@gmail.com'
on conflict do nothing;
