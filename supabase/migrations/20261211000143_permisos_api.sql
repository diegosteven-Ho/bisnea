-- Permisos explícitos para la API (las filas visibles las decide RLS).
grant usage on schema public to anon, authenticated;
grant select on public.catalogos, public.productos, public.tiendas, public.tienda_productos to anon, authenticated;
grant insert, update, delete on public.tiendas, public.tienda_productos to authenticated;
grant select on public.pedidos to authenticated;
grant update (estado) on public.pedidos to authenticated;
grant select on public.liquidacion_semanal to authenticated;
