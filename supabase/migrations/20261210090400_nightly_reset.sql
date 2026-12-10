-- Restore the public demo every night at 03:00 UTC.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;

select cron.schedule('reset-demo-data', '0 3 * * *', $$select private.reset_demo_data();$$);
