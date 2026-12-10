-- Role helpers live in the unexposed "private" schema so the Data API cannot call them directly.

create or replace function private.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = (select auth.uid());
$$;

create or replace function private.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select private.current_app_role()) = 'owner', false);
$$;

create or replace function private.has_app_role()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.current_app_role()) is not null;
$$;

revoke all on function private.current_app_role() from public;
revoke all on function private.is_owner() from public;
revoke all on function private.has_app_role() from public;
grant execute on function private.current_app_role() to authenticated;
grant execute on function private.is_owner() to authenticated;
grant execute on function private.has_app_role() to authenticated;

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.stock_movements enable row level security;

-- Table privileges: nothing for anon; only what each table needs for authenticated.
revoke all on public.profiles, public.products, public.stock_movements from anon, authenticated;
grant select on public.profiles to authenticated;
grant select, delete on public.products to authenticated;
grant insert (sku, name, category, unit, low_stock_threshold) on public.products to authenticated;
grant update (sku, name, category, unit, low_stock_threshold) on public.products to authenticated;
grant select on public.stock_movements to authenticated;
grant insert (product_id, change, reason, note) on public.stock_movements to authenticated;

-- profiles: any member can read names (for the audit trail); nobody changes roles from the client.
create policy "Members can read profiles"
  on public.profiles for select to authenticated
  using ((select private.has_app_role()));

-- products: members read; only owners create, edit and delete.
create policy "Members can read products"
  on public.products for select to authenticated
  using ((select private.has_app_role()));

create policy "Owners can create products"
  on public.products for insert to authenticated
  with check ((select private.is_owner()));

create policy "Owners can update products"
  on public.products for update to authenticated
  using ((select private.is_owner()))
  with check ((select private.is_owner()));

create policy "Owners can delete products"
  on public.products for delete to authenticated
  using ((select private.is_owner()));

-- stock_movements: append-only audit log. Members read and record their own movements.
create policy "Members can read movements"
  on public.stock_movements for select to authenticated
  using ((select private.has_app_role()));

create policy "Members can record their own movements"
  on public.stock_movements for insert to authenticated
  with check ((select private.has_app_role()) and created_by = (select auth.uid()));
