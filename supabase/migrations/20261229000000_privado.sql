-- Sitio privado: solo vendedores y administradores ven el catálogo y registran ventas. Pago solo contra entrega.
-- Aplicar junto con la publicación del sitio nuevo: el anterior lee el catálogo sin sesión.

revoke select on public.catalogos, public.productos, public.tiendas, public.tienda_productos from anon;
revoke execute on function public.crear_pedido(text, uuid, int, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.crear_pedido_catalogo(uuid, int, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.crear_compra(jsonb, text, text, text, text, text, uuid) from public, anon;

-- Cada vendedor ve solo sus datos; el administrador, todos.
drop policy "tiendas públicas" on public.tiendas;
create policy "vendedor ve sus datos" on public.tiendas for select to authenticated
  using (owner = (select auth.uid()) or (select public.es_admin()));

-- Nadie se salta el registro con DUI ni borra su historial: "tiendas" solo se crea con registrar_vendedor().
revoke insert, update, delete on public.tiendas from authenticated;

-- Vendedor aprobado. Los que ya existían antes del registro con DUI no tienen datos y siguen activos.
create function public.es_vendedor() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.tiendas t left join public.vendedores_datos d on d.tienda_id = t.id
    where t.owner = (select auth.uid()) and coalesce(d.estado, 'aprobado') = 'aprobado');
$$;
revoke all on function public.es_vendedor() from public, anon;
grant execute on function public.es_vendedor() to authenticated;

drop policy "catálogos públicos" on public.catalogos;
create policy "catálogos para vendedores" on public.catalogos for select to authenticated
  using ((select public.es_vendedor()) or (select public.es_admin()));
drop policy "productos activos públicos" on public.productos;
create policy "productos para vendedores" on public.productos for select to authenticated
  using (activo and ((select public.es_vendedor()) or (select public.es_admin())));

update public.catalogos set nombre = 'Ropa deportiva' where slug = 'activewear';

-- Las ventas nuevas son solo en efectivo; las viejas con tarjeta conservan su registro.
revoke update (metodo_pago) on public.pedidos from authenticated;

-- El vendedor solo registra ventas a su nombre; la venta directa es solo del administrador.
create function public.validar_venta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.metodo_pago <> 'efectivo' then
    raise exception 'El pago es solo contra entrega en efectivo';
  end if;
  if new.tienda_id is null then
    if not public.es_admin() then
      raise exception 'Solo el administrador registra ventas directas';
    end if;
  elsif not public.es_vendedor() then
    raise exception 'Tu cuenta de vendedor todavía no está aprobada';
  elsif not exists (select 1 from public.tiendas t where t.id = new.tienda_id and t.owner = (select auth.uid())) then
    raise exception 'Solo podés registrar ventas a tu nombre';
  end if;
  return new;
end;
$$;
revoke all on function public.validar_venta() from public, anon, authenticated;
create trigger pedidos_validar_venta before insert on public.pedidos
for each row execute function public.validar_venta();
