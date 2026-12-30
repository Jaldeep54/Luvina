create schema if not exists private;
grant usage on schema private to authenticated;

-- Who may use the admin panel
create table public.admins (email text primary key check (email = lower(email)));
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u join public.admins a on a.email = lower(u.email)
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null
  );
$$;
revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

create function private.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null check (length(name) between 1 and 120),
  category text not null,
  badge text not null default '' check (length(badge) <= 30),
  note text not null default '' check (length(note) <= 200),
  description text not null default '' check (length(description) <= 4000),
  price integer not null check (price > 0),
  mrp integer check (mrp > price),
  images text[] not null default '{}',
  -- [{"size":"M","stock":10}]. A null stock means it is not counted.
  sizes jsonb not null default '[]' check (jsonb_typeof(sizes) = 'array'),
  active boolean not null default true,
  sort integer not null default 0
);
create trigger products_touch before update on public.products for each row execute function private.touch();

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  product_a uuid not null references public.products on delete cascade,
  product_b uuid not null references public.products on delete cascade,
  price integer not null check (price > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.offers (product_a);
create index on public.offers (product_b);

create table public.settings (
  id integer primary key default 1 check (id = 1),
  announcement text not null default '',
  whatsapp text not null default '' check (whatsapp ~ '^([0-9]{11,15})?$'),
  phone text not null default '',
  email text not null default '',
  categories text[] not null default '{}',
  checkout_open boolean not null default true
);

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  phone text not null,
  email text not null default '',
  product_name text not null default '',
  message text not null,
  status text not null default 'new' check (status in ('new', 'replied', 'closed')),
  note text not null default ''
);
create index on public.inquiries (created_at desc);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  created_at timestamptz not null default now(),
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'packed', 'shipped', 'delivered', 'exchange', 'cancelled')),
  is_test boolean not null default false,
  name text not null,
  phone text not null,
  email text not null,
  address text not null,
  city text not null,
  state text not null,
  pincode text not null,
  items jsonb not null,
  subtotal integer not null,
  offer_saving integer not null default 0,
  total integer not null check (total > 0),
  payment_method text,
  payment_order_id text not null unique,
  payment_id text unique,
  paid_at timestamptz,
  tracking text not null default '',
  note text not null default ''
);
create index on public.orders (created_at desc);
create index on public.orders (status);

-- Marks an order paid once, and takes the pieces out of stock. Test orders never touch stock.
create function public.mark_order_paid(p_order uuid, p_payment text, p_method text) returns boolean
language plpgsql set search_path = '' as $$
declare o public.orders; line jsonb; short text := '';
begin
  update public.orders set status = 'paid', payment_id = p_payment, payment_method = p_method, paid_at = now()
    where id = p_order and status = 'pending' returning * into o;
  if not found then return false; end if;
  if o.is_test then return true; end if;
  for line in select * from jsonb_array_elements(o.items) loop
    if exists (
      select 1 from public.products p, jsonb_array_elements(p.sizes) s
      where p.id = (line->>'id')::uuid and s->>'size' = line->>'size'
        and jsonb_typeof(s->'stock') = 'number' and (s->>'stock')::int < (line->>'qty')::int
    ) then short := short || format('Not enough stock: %s, %s. ', line->>'name', line->>'size'); end if;
    update public.products p set sizes = (
      select jsonb_agg(case when s->>'size' = line->>'size' and jsonb_typeof(s->'stock') = 'number'
        then jsonb_set(s, '{stock}', to_jsonb(greatest(0, (s->>'stock')::int - (line->>'qty')::int))) else s end order by n)
      from jsonb_array_elements(p.sizes) with ordinality as x(s, n))
    where p.id = (line->>'id')::uuid and jsonb_array_length(p.sizes) > 0;
  end loop;
  if short <> '' then update public.orders set note = short where id = p_order; end if;
  return true;
end $$;
revoke all on function public.mark_order_paid(uuid, text, text) from public, anon, authenticated;
grant execute on function public.mark_order_paid(uuid, text, text) to service_role;

-- Access rules
alter table public.products enable row level security;
alter table public.offers enable row level security;
alter table public.settings enable row level security;
alter table public.inquiries enable row level security;
alter table public.orders enable row level security;
revoke all on public.products, public.offers, public.settings, public.inquiries, public.orders from anon, authenticated;

grant select on public.products, public.offers, public.settings to anon, authenticated;
grant insert, update, delete on public.products, public.offers to authenticated;
grant update on public.settings to authenticated;
grant select, delete on public.inquiries, public.orders to authenticated;
grant update (status, note) on public.inquiries to authenticated;
grant update (status, tracking, note) on public.orders to authenticated;
grant select, insert, update on public.products, public.offers, public.settings, public.inquiries, public.orders to service_role;

create policy "shop reads visible products" on public.products for select to anon using (active);
create policy "signed in reads products" on public.products for select to authenticated using (active or (select private.is_admin()));
create policy "admin adds products" on public.products for insert to authenticated with check ((select private.is_admin()));
create policy "admin edits products" on public.products for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin deletes products" on public.products for delete to authenticated using ((select private.is_admin()));
create policy "shop reads live offers" on public.offers for select to anon using (active);
create policy "signed in reads offers" on public.offers for select to authenticated using (active or (select private.is_admin()));
create policy "admin adds offers" on public.offers for insert to authenticated with check ((select private.is_admin()));
create policy "admin edits offers" on public.offers for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin deletes offers" on public.offers for delete to authenticated using ((select private.is_admin()));
create policy "everyone reads settings" on public.settings for select to anon, authenticated using (true);
create policy "admin edits settings" on public.settings for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin reads inquiries" on public.inquiries for select to authenticated using ((select private.is_admin()));
create policy "admin edits inquiries" on public.inquiries for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin deletes inquiries" on public.inquiries for delete to authenticated using ((select private.is_admin()));
create policy "admin reads orders" on public.orders for select to authenticated using ((select private.is_admin()));
create policy "admin edits orders" on public.orders for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
-- Real orders can be cancelled but never deleted.
create policy "admin deletes test orders" on public.orders for delete to authenticated using (is_test and (select private.is_admin()));

-- Lets the panel check who is signed in
create function public.am_i_admin() returns boolean language sql stable set search_path = '' as $$ select private.is_admin() $$;
revoke all on function public.am_i_admin() from public, anon;
grant execute on function public.am_i_admin() to authenticated;

-- Product photos: anyone can view, only the admin can change
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('products', 'products', true, 5242880, array['image/webp', 'image/jpeg', 'image/png']);
create policy "admin lists photos" on storage.objects for select to authenticated using (bucket_id = 'products' and (select private.is_admin()));
create policy "admin uploads photos" on storage.objects for insert to authenticated with check (bucket_id = 'products' and (select private.is_admin()));
create policy "admin deletes photos" on storage.objects for delete to authenticated using (bucket_id = 'products' and (select private.is_admin()));
