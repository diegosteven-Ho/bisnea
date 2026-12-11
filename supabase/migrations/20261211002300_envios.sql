-- Envío con empresa de delivery: guarda empresa y número de guía al despachar.
alter table public.pedidos
  add column empresa_envio text check (empresa_envio in ('xpress', 'c807')),
  add column guia text;

create function public.enviar_pedido(p_pedido uuid, p_empresa text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  v_pedido public.pedidos;
  v_prefijo text;
begin
  if p_empresa not in ('xpress', 'c807') then
    raise exception 'Empresa de envío no válida';
  end if;

  select pe.* into v_pedido from public.pedidos pe
  join public.tiendas t on t.id = pe.tienda_id
  where pe.id = p_pedido and t.owner = (select auth.uid());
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

revoke all on function public.enviar_pedido(uuid, text) from public, anon;
grant execute on function public.enviar_pedido(uuid, text) to authenticated;

-- Para que el tablero reciba también los cambios de estado en vivo.
alter table public.pedidos replica identity full;
