create extension if not exists pg_cron;

create or replace function public.purge_expired_tokenwise_data()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_utc_date date := (v_now at time zone 'UTC')::date;
begin
  delete from public.public_reports
    where expires_at <= v_now;

  delete from public.rate_limit_buckets
    where expires_at <= v_now;

  delete from public.ai_daily_budget_reservations
    where budget_date < v_utc_date - 90;

  delete from public.ai_daily_budgets
    where budget_date < v_utc_date - 90;
end;
$$;

revoke all on function public.purge_expired_tokenwise_data()
  from public, anon, authenticated, service_role;

select cron.schedule(
  'tokenwise-expired-data-cleanup',
  '17 3 * * *',
  'select public.purge_expired_tokenwise_data()'
);
