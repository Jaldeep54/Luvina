insert into public.admins (email) values ('poiseandplush@gmail.com');
insert into public.settings (announcement, categories)
values ('Buy 2 from ₹1,699 · Free shipping across India', array['Innerwear', 'Shapewear', 'Athleisure']);

with s(sizes) as (values ('[{"size":"XS","stock":null},{"size":"S","stock":null},{"size":"M","stock":null},{"size":"L","stock":null},{"size":"XL","stock":null}]'::jsonb))
insert into public.products (name, category, badge, note, price, images, sizes, sort)
select v.name, v.category, v.badge, v.note, v.price, array['https://images.unsplash.com/' || v.img || '?auto=format&fit=crop&w=900&q=80'], s.sizes, v.sort
from s, (values
  ('Seamless Wire-Free Bra', 'Innerwear', 'Bestseller', 'Second-skin modal blend, zero lines under kurtas & tees.', 999, 'photo-1583846783214-7229a91b20ed', 1),
  ('High-Waist Sculpting Brief', 'Shapewear', 'Wire-free', 'Quiet smoothing with anti-roll silicone waistband.', 899, 'photo-1506126613408-eca07ce68773', 2),
  ('Buttery Stretch Yoga Set', 'Athleisure', 'Squat-proof', '4-way breathable stretch made for studio & summer heat.', 1899, 'photo-1518611012118-696072aa579a', 3),
  ('Lace-Trim Satin Camisole Set', 'Innerwear', 'New arrival', 'Cool, fluid drape for effortless lounge & sleep.', 1499, 'photo-1515372039744-b8f02a3ae446', 4)
) as v(name, category, badge, note, price, img, sort);

insert into public.offers (name, product_a, product_b, price)
select v.name, a.id, b.id, v.price
from (values
  ('Everyday Comfort Duo', 'Seamless Wire-Free Bra', 'Seamless Wire-Free Bra', 1699),
  ('Sculpt & Move Combo', 'Buttery Stretch Yoga Set', 'High-Waist Sculpting Brief', 1999),
  ('Sleep & Lounge Pair', 'Lace-Trim Satin Camisole Set', 'Seamless Wire-Free Bra', 2199),
  ('Sculpting Brief Pair', 'High-Waist Sculpting Brief', 'High-Waist Sculpting Brief', 1699)
) as v(name, a, b, price)
join public.products a on a.name = v.a join public.products b on b.name = v.b;
