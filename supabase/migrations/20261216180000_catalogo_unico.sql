-- Catálogo único: un solo precio público, comisión fija por producto y vendedores por código.
-- Cada fila de "tiendas" pasa a ser el registro de un vendedor; su slug es el código del link.
-- Solo agrega: crear_pedido() y tienda_productos siguen vivos para la versión anterior del sitio.

-- Precio público = precio_base + comision.
alter table public.productos
  add column comision numeric(10, 2) not null default 5 check (comision >= 0 and comision <= 1000);

-- Un pedido sin vendedor es una venta directa de Bisnea.
alter table public.pedidos alter column tienda_id drop not null;

create function public.crear_pedido_catalogo(
  p_producto uuid,
  p_cantidad int,
  p_nombre text,
  p_telefono text,
  p_direccion text,
  p_metodo text default 'efectivo',
  p_vendedor text default null
) returns json
language plpgsql security definer set search_path = '' as $$
declare
  v_vendedor public.tiendas;
  v_producto public.productos;
  v_unitario numeric(10, 2);
  v_pedido public.pedidos;
begin
  if p_metodo is null or p_metodo not in ('efectivo', 'tarjeta') then
    raise exception 'Método de pago no válido';
  end if;

  if p_vendedor is not null then
    select * into v_vendedor from public.tiendas where slug = p_vendedor;
    if not found then
      raise exception 'El código de vendedor no existe';
    end if;
  end if;

  select * into v_producto from public.productos where id = p_producto and activo;
  if not found then
    raise exception 'Producto no disponible';
  end if;

  v_unitario := v_producto.precio_base + v_producto.comision;

  insert into public.pedidos (
    tienda_id, producto_id, cantidad, cliente_nombre, cliente_telefono, direccion,
    precio_unitario, margen_unitario, total, metodo_pago
  ) values (
    v_vendedor.id, p_producto, p_cantidad, trim(p_nombre), p_telefono, trim(p_direccion),
    v_unitario, case when v_vendedor.id is null then 0 else v_producto.comision end,
    v_unitario * p_cantidad, p_metodo
  ) returning * into v_pedido;

  return json_build_object('id', v_pedido.id, 'total', v_pedido.total, 'producto', v_producto.nombre);
end;
$$;

revoke all on function public.crear_pedido_catalogo(uuid, int, text, text, text, text, text) from public;
grant execute on function public.crear_pedido_catalogo(uuid, int, text, text, text, text, text) to anon, authenticated;

-- Las ventas directas las atiende el administrador.
create policy "admin actualiza ventas directas" on public.pedidos for update to authenticated
  using (tienda_id is null and (select public.es_admin()))
  with check (tienda_id is null and (select public.es_admin()));

create or replace function public.enviar_pedido(p_pedido uuid, p_empresa text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  v_pedido public.pedidos;
  v_prefijo text;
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

  v_prefijo := case p_empresa when 'xpress' then 'XPS' else 'C807' end;
  update public.pedidos
  set estado = 'en_camino',
      empresa_envio = p_empresa,
      guia = v_prefijo || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
  where id = p_pedido
  returning * into v_pedido;

  return json_build_object('id', v_pedido.id, 'guia', v_pedido.guia, 'empresa', v_pedido.empresa_envio);
end;
$$;

-- Registro de ventas: incluye las directas (slug nulo) y el teléfono del cliente.
drop function public.admin_pedidos(uuid, int);
create function public.admin_pedidos(p_tienda uuid default null, p_limite int default 100)
returns table (
  id uuid, tienda text, slug text, producto text, cantidad int, cliente text, telefono text, direccion text,
  total numeric, ganancia numeric, estado text, metodo_pago text, empresa_envio text, guia text, creado timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_admin();
  return query
  select p.id, coalesce(t.nombre, 'Bisnea (directa)'), t.slug, pr.nombre, p.cantidad, p.cliente_nombre,
    p.cliente_telefono, p.direccion, p.total, p.margen_unitario * p.cantidad, p.estado, p.metodo_pago,
    p.empresa_envio, p.guia, p.created_at
  from public.pedidos p
  left join public.tiendas t on t.id = p.tienda_id
  join public.productos pr on pr.id = p.producto_id
  where p_tienda is null or p.tienda_id = p_tienda
  order by p.created_at desc
  limit least(greatest(p_limite, 1), 500);
end;
$$;

-- Totales de las ventas directas, para sumarlos a los KPIs.
create function public.admin_ventas_directas()
returns table (pedidos bigint, entregados bigint, cancelados bigint, ventas numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_admin();
  return query
  select count(*) filter (where p.estado <> 'cancelado'),
    count(*) filter (where p.estado = 'entregado'),
    count(*) filter (where p.estado = 'cancelado'),
    coalesce(sum(p.total) filter (where p.estado <> 'cancelado'), 0)
  from public.pedidos p where p.tienda_id is null;
end;
$$;

revoke all on function public.admin_pedidos(uuid, int) from public, anon;
revoke all on function public.admin_ventas_directas() from public, anon;
grant execute on function public.admin_pedidos(uuid, int) to authenticated;
grant execute on function public.admin_ventas_directas() to authenticated;
