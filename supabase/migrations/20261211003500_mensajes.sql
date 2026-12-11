-- Chat del tablero: mensajes entre la tienda y el cliente de cada pedido.
create table public.mensajes (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos (id) on delete cascade,
  autor text not null check (autor in ('tienda', 'cliente')),
  texto text not null check (char_length(trim(texto)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index mensajes_pedido_idx on public.mensajes (pedido_id, created_at);

alter table public.mensajes enable row level security;

create policy "dueño ve mensajes de sus pedidos" on public.mensajes for select to authenticated
  using (exists (
    select 1 from public.pedidos p join public.tiendas t on t.id = p.tienda_id
    where p.id = pedido_id and t.owner = (select auth.uid())));

-- La tienda solo puede escribir como "tienda".
create policy "dueño escribe a sus clientes" on public.mensajes for insert to authenticated
  with check (autor = 'tienda' and exists (
    select 1 from public.pedidos p join public.tiendas t on t.id = p.tienda_id
    where p.id = pedido_id and t.owner = (select auth.uid())));

grant select, insert on public.mensajes to authenticated;

alter publication supabase_realtime add table public.mensajes;
