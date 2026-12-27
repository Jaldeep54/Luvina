-- Run once in Supabase: SQL Editor > New query > paste > Run.
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  created_at timestamptz not null default now(),
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'packed', 'shipped', 'delivered', 'exchange', 'cancelled')),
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
  upi_discount integer not null default 0,
  shipping integer not null default 0,
  total integer not null check (total > 0),
  payment_method text not null,
  razorpay_order_id text not null unique,
  razorpay_payment_id text unique,
  paid_at timestamptz,
  tracking text,
  note text
);
create index orders_created_at_idx on public.orders (created_at desc);

-- Customer details stay private: only the website's server can read or write orders.
alter table public.orders enable row level security;
revoke all on public.orders from anon, authenticated;
grant select, insert, update on public.orders to service_role;
