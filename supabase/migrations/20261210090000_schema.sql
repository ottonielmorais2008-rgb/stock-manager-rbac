-- Stock Manager RBAC: core schema.
-- Roles live in public.profiles; quantities only change through stock_movements.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create type public.app_role as enum ('owner', 'staff');
create type public.movement_reason as enum ('delivery', 'sale', 'waste', 'correction', 'return');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  role public.app_role not null,
  created_at timestamptz not null default now()
);

create table public.products (
  id bigint generated always as identity primary key,
  sku text not null unique check (sku ~ '^[A-Z0-9-]{2,20}$'),
  name text not null check (char_length(name) between 1 and 80),
  category text not null default 'General' check (char_length(category) between 1 and 40),
  unit text not null default 'each' check (char_length(unit) between 1 and 20),
  quantity integer not null default 0 check (quantity >= 0),
  low_stock_threshold integer not null default 0 check (low_stock_threshold between 0 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

create table public.stock_movements (
  id bigint generated always as identity primary key,
  product_id bigint references public.products (id) on delete set null,
  product_sku text not null,
  product_name text not null,
  change integer not null check (change <> 0 and change between -10000 and 10000),
  quantity_after integer not null check (quantity_after >= 0),
  reason public.movement_reason not null,
  note text check (note is null or char_length(note) <= 200),
  created_by uuid not null references public.profiles (id) on delete restrict default auth.uid(),
  created_at timestamptz not null default now()
);

create index stock_movements_product_id_idx on public.stock_movements (product_id);
create index stock_movements_created_by_idx on public.stock_movements (created_by);
create index stock_movements_created_at_idx on public.stock_movements (created_at desc);
create index products_updated_by_idx on public.products (updated_by);
