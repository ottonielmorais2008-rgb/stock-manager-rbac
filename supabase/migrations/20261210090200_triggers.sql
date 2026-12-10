-- Apply each movement to the product quantity atomically and snapshot the product for the audit trail.
create or replace function private.apply_stock_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.products%rowtype;
begin
  select * into p from public.products where id = new.product_id for update;
  if not found then
    raise exception 'Product % not found', new.product_id using errcode = 'P0002';
  end if;
  if p.quantity + new.change < 0 then
    raise exception 'Not enough stock: % has % %', p.name, p.quantity, p.unit using errcode = '23514';
  end if;

  update public.products set quantity = quantity + new.change where id = p.id;

  new.product_sku := p.sku;
  new.product_name := p.name;
  new.quantity_after := p.quantity + new.change;
  return new;
end;
$$;

create trigger stock_movements_apply
  before insert on public.stock_movements
  for each row execute function private.apply_stock_movement();

create or replace function private.touch_product()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := (select auth.uid());
  return new;
end;
$$;

create trigger products_touch
  before insert or update of sku, name, category, unit, low_stock_threshold on public.products
  for each row execute function private.touch_product();

revoke all on function private.apply_stock_movement() from public;
revoke all on function private.touch_product() from public;
