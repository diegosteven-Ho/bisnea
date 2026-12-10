-- Bisnea: catálogos compartidos, tiendas de vendedores y pedidos contra entrega.

create table public.catalogos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  nombre text not null,
  descripcion text not null default '',
  emoji text not null default '🛍️',
  max_vendedores int not null default 100 check (max_vendedores > 0)
);

create table public.productos (
  id uuid primary key default gen_random_uuid(),
  catalogo_id uuid not null references public.catalogos (id) on delete cascade,
  nombre text not null,
  categoria text not null,
  -- Precio al vendedor: ya incluye el margen de la plataforma.
  precio_base numeric(10, 2) not null check (precio_base > 0),
  imagen_url text,
  emoji text,
  activo boolean not null default true
);
create index productos_catalogo_idx on public.productos (catalogo_id);

create table public.tiendas (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,30}$'),
  nombre text not null check (char_length(nombre) between 2 and 60),
  whatsapp text not null check (whatsapp ~ '^[0-9]{8,15}$'),
  created_at timestamptz not null default now()
);
create index tiendas_owner_idx on public.tiendas (owner);

create table public.tienda_productos (
  tienda_id uuid not null references public.tiendas (id) on delete cascade,
  producto_id uuid not null references public.productos (id) on delete cascade,
  -- Margen que el vendedor suma sobre el precio base.
  margen numeric(10, 2) not null default 5 check (margen >= 0 and margen <= 1000),
  primary key (tienda_id, producto_id)
);
create index tienda_productos_producto_idx on public.tienda_productos (producto_id);

create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  tienda_id uuid not null references public.tiendas (id) on delete cascade,
  producto_id uuid not null references public.productos (id),
  cantidad int not null check (cantidad between 1 and 20),
  cliente_nombre text not null check (char_length(cliente_nombre) between 2 and 80),
  cliente_telefono text not null check (cliente_telefono ~ '^[0-9]{8,15}$'),
  direccion text not null check (char_length(direccion) between 5 and 300),
  precio_unitario numeric(10, 2) not null,
  margen_unitario numeric(10, 2) not null,
  total numeric(10, 2) not null,
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'confirmado', 'en_camino', 'entregado', 'cancelado')),
  created_at timestamptz not null default now()
);
create index pedidos_tienda_idx on public.pedidos (tienda_id, created_at desc);

-- Regla del acta: un catálogo compartido admite hasta max_vendedores tiendas.
create function public.validar_cupo_catalogo() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_catalogo uuid;
  v_max int;
  v_usadas int;
begin
  select p.catalogo_id, c.max_vendedores into v_catalogo, v_max
  from public.productos p join public.catalogos c on c.id = p.catalogo_id
  where p.id = new.producto_id;

  if exists (
    select 1 from public.tienda_productos tp
    join public.productos p on p.id = tp.producto_id
    where tp.tienda_id = new.tienda_id and p.catalogo_id = v_catalogo
  ) then
    return new;
  end if;

  select count(distinct tp.tienda_id) into v_usadas
  from public.tienda_productos tp
  join public.productos p on p.id = tp.producto_id
  where p.catalogo_id = v_catalogo;

  if v_usadas >= v_max then
    raise exception 'Este catálogo ya tiene su cupo de % vendedores', v_max;
  end if;
  return new;
end;
$$;

create trigger tienda_productos_cupo
before insert on public.tienda_productos
for each row execute function public.validar_cupo_catalogo();

-- El cliente final crea pedidos solo por aquí: el precio se calcula en el servidor.
create function public.crear_pedido(
  p_slug text,
  p_producto uuid,
  p_cantidad int,
  p_nombre text,
  p_telefono text,
  p_direccion text
) returns json
language plpgsql security definer set search_path = '' as $$
declare
  v_tienda public.tiendas;
  v_producto public.productos;
  v_margen numeric(10, 2);
  v_unitario numeric(10, 2);
  v_pedido public.pedidos;
begin
  select * into v_tienda from public.tiendas where slug = p_slug;
  if not found then
    raise exception 'La tienda no existe';
  end if;

  select tp.margen into v_margen from public.tienda_productos tp
  where tp.tienda_id = v_tienda.id and tp.producto_id = p_producto;
  if not found then
    raise exception 'Este producto no está en la tienda';
  end if;

  select * into v_producto from public.productos where id = p_producto and activo;
  if not found then
    raise exception 'Producto no disponible';
  end if;

  v_unitario := v_producto.precio_base + v_margen;

  insert into public.pedidos (
    tienda_id, producto_id, cantidad, cliente_nombre, cliente_telefono, direccion,
    precio_unitario, margen_unitario, total
  ) values (
    v_tienda.id, p_producto, p_cantidad, trim(p_nombre), p_telefono, trim(p_direccion),
    v_unitario, v_margen, v_unitario * p_cantidad
  ) returning * into v_pedido;

  return json_build_object(
    'id', v_pedido.id,
    'total', v_pedido.total,
    'producto', v_producto.nombre,
    'whatsapp', v_tienda.whatsapp,
    'tienda', v_tienda.nombre
  );
end;
$$;

revoke all on function public.crear_pedido(text, uuid, int, text, text, text) from public;
grant execute on function public.crear_pedido(text, uuid, int, text, text, text) to anon, authenticated;
revoke all on function public.validar_cupo_catalogo() from public, anon, authenticated;

-- Liquidación semanal por tienda (lo que se le paga al vendedor).
create view public.liquidacion_semanal with (security_invoker = true) as
select
  tienda_id,
  date_trunc('week', created_at)::date as semana,
  count(*) filter (where estado <> 'cancelado') as pedidos,
  coalesce(sum(total) filter (where estado <> 'cancelado'), 0) as ventas,
  coalesce(sum(margen_unitario * cantidad) filter (where estado <> 'cancelado'), 0) as ganancia
from public.pedidos
group by tienda_id, date_trunc('week', created_at);

-- Seguridad (RLS)
alter table public.catalogos enable row level security;
alter table public.productos enable row level security;
alter table public.tiendas enable row level security;
alter table public.tienda_productos enable row level security;
alter table public.pedidos enable row level security;

create policy "catálogos públicos" on public.catalogos for select to anon, authenticated using (true);
create policy "productos activos públicos" on public.productos for select to anon, authenticated using (activo);

create policy "tiendas públicas" on public.tiendas for select to anon, authenticated using (true);
create policy "dueño crea su tienda" on public.tiendas for insert to authenticated
  with check (owner = (select auth.uid()));
create policy "dueño edita su tienda" on public.tiendas for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "dueño borra su tienda" on public.tiendas for delete to authenticated
  using (owner = (select auth.uid()));

create policy "productos de tiendas públicos" on public.tienda_productos for select to anon, authenticated using (true);
create policy "dueño agrega productos" on public.tienda_productos for insert to authenticated
  with check (exists (select 1 from public.tiendas t where t.id = tienda_id and t.owner = (select auth.uid())));
create policy "dueño cambia margen" on public.tienda_productos for update to authenticated
  using (exists (select 1 from public.tiendas t where t.id = tienda_id and t.owner = (select auth.uid())))
  with check (exists (select 1 from public.tiendas t where t.id = tienda_id and t.owner = (select auth.uid())));
create policy "dueño quita productos" on public.tienda_productos for delete to authenticated
  using (exists (select 1 from public.tiendas t where t.id = tienda_id and t.owner = (select auth.uid())));

create policy "dueño ve sus pedidos" on public.pedidos for select to authenticated
  using (exists (select 1 from public.tiendas t where t.id = tienda_id and t.owner = (select auth.uid())));
create policy "dueño actualiza estado" on public.pedidos for update to authenticated
  using (exists (select 1 from public.tiendas t where t.id = tienda_id and t.owner = (select auth.uid())))
  with check (exists (select 1 from public.tiendas t where t.id = tienda_id and t.owner = (select auth.uid())));

-- El vendedor solo puede cambiar el estado del pedido, no precios ni totales.
revoke update on public.pedidos from anon, authenticated;
grant update (estado) on public.pedidos to authenticated;
revoke insert, delete on public.pedidos from anon, authenticated;

-- Realtime: el panel del vendedor recibe los pedidos al instante.
alter publication supabase_realtime add table public.pedidos;
