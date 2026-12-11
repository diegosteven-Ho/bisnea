-- Mensajes de ejemplo para los chats de la tienda "expose".
insert into public.mensajes (pedido_id, autor, texto, created_at)
select p.id, v.autor, v.texto, p.created_at + v.despues
from public.pedidos p join public.tiendas t on t.id = p.tienda_id
join (values
  ('María José Hernández', 'cliente', '¿Me la pueden llevar mañana en la mañana? 🙏', interval '2 minutes'),
  ('Carlos Ernesto Martínez', 'cliente', '¿La tienen en talla M o es ajustable?', interval '3 minutes'),
  ('Gabriela Rivas', 'cliente', 'Perfecto, quedo pendiente 🙌', interval '20 minutes'),
  ('José Luis Portillo', 'cliente', '¿Aceptan pago con tarjeta al recibir?', interval '10 minutes'),
  ('José Luis Portillo', 'tienda', 'Solo efectivo contra entrega por ahora 👍', interval '12 minutes'),
  ('Andrea Guadalupe Flores', 'cliente', '¿A qué hora más o menos llega?', interval '1 hour'),
  ('Andrea Guadalupe Flores', 'tienda', 'Xpress pasa entre 2 y 5 pm 🚚', interval '1 hour 5 minutes'),
  ('Kevin Alexander López', 'cliente', 'Gracias! Ya vi la guía', interval '30 minutes'),
  ('Fátima Elizabeth Mejía', 'cliente', '¡Ya me llegó, quedó bonita! ⭐️⭐️⭐️⭐️⭐️', interval '1 day'),
  ('Roberto Carlos Alvarado', 'cliente', 'Todo bien, gracias 👌', interval '1 day')
) as v(nombre, autor, texto, despues) on v.nombre = p.cliente_nombre
where t.slug = 'expose'
  and not exists (select 1 from public.mensajes m where m.pedido_id = p.id and m.texto = v.texto);
