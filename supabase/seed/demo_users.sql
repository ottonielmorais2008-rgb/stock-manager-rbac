-- Creates the two public demo accounts and their roles, then loads the bakery data.
-- The passwords are deliberately public (they are in the README) and only unlock demo data.
-- Run once with the SQL editor or psql as the postgres role. Safe to re-run.

do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('owner.demo@example.com', 'BakeryOwner-Demo-2026', 'Olivia (owner)', 'owner'),
      ('staff.demo@example.com', 'BakeryStaff-Demo-2026', 'Sam (staff)', 'staff')
    ) as t(email, password, display_name, role)
  loop
    if not exists (select 1 from auth.users where email = u.email) then
      insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new, email_change)
      values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
        u.email, extensions.crypt(u.password, extensions.gen_salt('bf')), now(),
        '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', '');

      insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
      select gen_random_uuid(), au.id, au.id::text,
        jsonb_build_object('sub', au.id::text, 'email', au.email, 'email_verified', true),
        'email', now(), now(), now()
      from auth.users au where au.email = u.email;
    end if;

    insert into public.profiles (id, display_name, role)
    select au.id, u.display_name, u.role::public.app_role from auth.users au where au.email = u.email
    on conflict (id) do update set display_name = excluded.display_name, role = excluded.role;
  end loop;
end $$;

select private.reset_demo_data();
