create table if not exists public.rate_limit_buckets (
  key_hash text primary key check (key_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  expires_at timestamptz not null
);

create index if not exists rate_limit_buckets_expires_at_idx
  on public.rate_limit_buckets (expires_at);

alter table public.rate_limit_buckets enable row level security;
revoke all on table public.rate_limit_buckets from public, anon, authenticated;
grant all on table public.rate_limit_buckets to service_role;

create or replace function public.consume_rate_limit(
  p_key_hash text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_started_at timestamptz;
  v_count integer;
begin
  if p_key_hash is null
     or p_limit is null
     or p_window_seconds is null
     or p_key_hash !~ '^[0-9a-f]{64}$'
     or p_limit < 1 or p_limit > 1000
     or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'Invalid rate-limit parameters';
  end if;

  insert into public.rate_limit_buckets as buckets (
    key_hash, window_started_at, request_count, expires_at
  ) values (
    p_key_hash,
    v_now,
    1,
    v_now + pg_catalog.make_interval(secs => p_window_seconds)
  )
  on conflict (key_hash) do update set
    window_started_at = case
      when v_now >= buckets.window_started_at
        + pg_catalog.make_interval(secs => p_window_seconds) then v_now
      else buckets.window_started_at
    end,
    request_count = case
      when v_now >= buckets.window_started_at
        + pg_catalog.make_interval(secs => p_window_seconds) then 1
      else buckets.request_count + 1
    end,
    expires_at = case
      when v_now >= buckets.window_started_at
        + pg_catalog.make_interval(secs => p_window_seconds)
        then v_now + pg_catalog.make_interval(secs => p_window_seconds)
      else buckets.expires_at
    end
  returning buckets.window_started_at, buckets.request_count
    into v_started_at, v_count;

  if pg_catalog.random() < 0.01 then
    delete from public.rate_limit_buckets
      where expires_at < v_now;
  end if;

  return query select
    v_count <= p_limit,
    greatest(
      1,
      ceil(
        extract(epoch from (
          v_started_at + pg_catalog.make_interval(secs => p_window_seconds) - v_now
        ))
      )::integer
    );
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer)
  to service_role;

create table if not exists public.public_reports (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default pg_catalog.now(),
  expires_at timestamptz not null,
  consent_given boolean not null check (consent_given),
  workload_input jsonb not null,
  analysis jsonb not null
);

create index if not exists public_reports_expires_at_idx
  on public.public_reports (expires_at);

alter table public.public_reports enable row level security;
revoke all on table public.public_reports from public, anon, authenticated;
grant all on table public.public_reports to service_role;
