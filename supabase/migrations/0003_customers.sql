-- Shoppers who create an account. Sign-in itself is handled by Supabase Auth.
create table public.customers (
  id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  name text not null,
  country text not null default 'IN',
  country_code text not null default '91',
  phone text not null,
  -- Last delivery details used, to fill in the next checkout
  email text not null default '',
  address text not null default '',
  city text not null default '',
  state text not null default '',
  pincode text not null default '',
  unique (country_code, phone)
);
alter table public.customers enable row level security;
revoke all on public.customers from anon, authenticated;
grant select on public.customers to authenticated;
grant select, insert, update on public.customers to service_role;
grant select on public.admins to service_role;
create policy "admin reads customers" on public.customers for select to authenticated using ((select private.is_admin()));

alter table public.orders
  add column country_code text not null default '91',
  add column customer_id uuid references public.customers on delete set null;
create index on public.orders (customer_id);
