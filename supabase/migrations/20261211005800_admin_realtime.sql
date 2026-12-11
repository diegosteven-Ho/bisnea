-- Los administradores pueden leer todos los pedidos (necesario para el realtime del panel admin).
create policy "admin ve todos los pedidos" on public.pedidos for select to authenticated
  using ((select public.es_admin()));
