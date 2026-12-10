-- Demo data for a small bakery, restorable with: select private.reset_demo_data();
-- Scheduled nightly with pg_cron so the public demo always returns to a known state.

create or replace function private.reset_demo_data()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid;
  staff_id uuid;
begin
  select id into owner_id from public.profiles where role = 'owner' order by created_at limit 1;
  select id into staff_id from public.profiles where role = 'staff' order by created_at limit 1;

  truncate public.stock_movements, public.products restart identity;

  insert into public.products (sku, name, category, unit, low_stock_threshold) values
    ('FLR-STR', 'Strong white bread flour', 'Dry goods', 'kg', 25),
    ('FLR-WHM', 'Wholemeal flour', 'Dry goods', 'kg', 10),
    ('SUG-CST', 'Caster sugar', 'Dry goods', 'kg', 8),
    ('YST-DRY', 'Dried yeast', 'Dry goods', 'pack', 6),
    ('BTR-UNS', 'Unsalted butter', 'Chilled', 'kg', 10),
    ('EGG-FR', 'Free-range eggs', 'Chilled', 'tray of 30', 4),
    ('MLK-WHL', 'Whole milk', 'Chilled', 'litre', 12),
    ('CHC-DRK', 'Dark chocolate chips', 'Dry goods', 'kg', 3),
    ('BOX-CAK', 'Cake boxes', 'Packaging', 'each', 50),
    ('BAG-PAP', 'Paper bags', 'Packaging', 'each', 200);

  if owner_id is null or staff_id is null then
    return;
  end if;

  insert into public.stock_movements (product_id, change, reason, note, created_by, created_at)
  select p.id, m.change, m.reason::public.movement_reason, m.note,
         case m.who when 'owner' then owner_id else staff_id end,
         now() - make_interval(hours => m.hours_ago)
  from (values
    ('FLR-STR', 60, 'delivery', 'Weekly order from the mill', 'owner', 170),
    ('FLR-WHM', 20, 'delivery', 'Weekly order from the mill', 'owner', 170),
    ('SUG-CST', 15, 'delivery', null, 'owner', 170),
    ('YST-DRY', 12, 'delivery', null, 'owner', 170),
    ('BTR-UNS', 18, 'delivery', 'Dairy van', 'owner', 168),
    ('EGG-FR', 10, 'delivery', 'Dairy van', 'owner', 168),
    ('MLK-WHL', 24, 'delivery', 'Dairy van', 'owner', 168),
    ('CHC-DRK', 5, 'delivery', null, 'owner', 168),
    ('BOX-CAK', 120, 'delivery', null, 'owner', 166),
    ('BAG-PAP', 500, 'delivery', null, 'owner', 166),
    ('FLR-STR', -22, 'sale', 'Used for sourdough and baguettes', 'staff', 120),
    ('BTR-UNS', -6, 'sale', 'Croissant dough', 'staff', 118),
    ('EGG-FR', -4, 'sale', 'Sponges and brioche', 'staff', 96),
    ('MLK-WHL', -10, 'sale', null, 'staff', 95),
    ('CHC-DRK', -3, 'sale', 'Cookie batch', 'staff', 72),
    ('MLK-WHL', -3, 'waste', 'Past use-by date', 'staff', 70),
    ('BOX-CAK', -85, 'sale', 'Saturday cake orders', 'staff', 48),
    ('FLR-STR', -20, 'sale', null, 'staff', 30),
    ('EGG-FR', -3, 'sale', null, 'staff', 26),
    ('BAG-PAP', -180, 'sale', null, 'staff', 20),
    ('YST-DRY', -7, 'sale', null, 'staff', 12),
    ('BTR-UNS', 1, 'correction', 'Recount in the walk-in fridge', 'owner', 6)
  ) as m(sku, change, reason, note, who, hours_ago)
  join public.products p on p.sku = m.sku
  order by m.hours_ago desc;
end;
$$;

revoke all on function private.reset_demo_data() from public, anon, authenticated;
