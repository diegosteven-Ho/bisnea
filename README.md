# Bisnea

**Un catálogo privado para vendedores.**

Solo entran vendedores con cuenta. Cada uno ve cuánto gana por producto, toca **Vender**, llena los datos del cliente y
la venta queda a su nombre. Al cliente le manda el catálogo en PDF, que lleva el nombre y WhatsApp del vendedor. El pago
es contra entrega, en efectivo.

Construido en el Supabase Builder Day · San Salvador (10 dic 2026).

- Frontend estático + Cloudflare Worker
- Supabase: Database (Postgres + RLS), Auth, Realtime, Storage
- Local: `npx wrangler dev --port 3000`
