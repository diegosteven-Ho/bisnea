-- Método de pago al recibir: efectivo o tarjeta (POS del repartidor).
alter table public.pedidos
  add column metodo_pago text not null default 'efectivo' check (metodo_pago in ('efectivo', 'tarjeta'));

grant update (metodo_pago) on public.pedidos to authenticated;

drop function public.crear_pedido(text, uuid, int, text, text, text);

create function public.crear_pedido(
  p_slug text,
  p_producto uuid,
  p_cantidad int,
  p_nombre text,
  p_telefono text,
  p_direccion text,
  p_metodo text default 'efectivo'
) returns json
language plpgsql security definer set search_path = '' as $$
declare
  v_tienda public.tiendas;
  v_producto public.productos;
  v_margen numeric(10, 2);
  v_unitario numeric(10, 2);
  v_pedido public.pedidos;
begin
  if p_metodo not in ('efectivo', 'tarjeta') then
    raise exception 'Método de pago no válido';
  end if;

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
    precio_unitario, margen_unitario, total, metodo_pago
  ) values (
    v_tienda.id, p_producto, p_cantidad, trim(p_nombre), p_telefono, trim(p_direccion),
    v_unitario, v_margen, v_unitario * p_cantidad, p_metodo
  ) returning * into v_pedido;

  return json_build_object(
    'id', v_pedido.id,
    'total', v_pedido.total,
    'producto', v_producto.nombre,
    'whatsapp', v_tienda.whatsapp,
    'tienda', v_tienda.nombre,
    'metodo_pago', v_pedido.metodo_pago
  );
end;
$$;

revoke all on function public.crear_pedido(text, uuid, int, text, text, text, text) from public;
grant execute on function public.crear_pedido(text, uuid, int, text, text, text, text) to anon, authenticated;

-- Algunos pedidos de ejemplo pagan con tarjeta.
update public.pedidos set metodo_pago = 'tarjeta'
where cliente_nombre in ('Gabriela Rivas', 'Andrea Guadalupe Flores', 'Fátima Elizabeth Mejía');
