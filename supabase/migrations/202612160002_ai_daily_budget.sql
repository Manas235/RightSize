create table if not exists public.ai_daily_budgets (
  budget_date date primary key,
  reserved_micro_usd bigint not null default 0 check (reserved_micro_usd >= 0),
  spent_micro_usd bigint not null default 0 check (spent_micro_usd >= 0),
  blocked boolean not null default false,
  updated_at timestamptz not null default pg_catalog.now()
);

create table if not exists public.ai_daily_budget_reservations (
  reservation_id uuid primary key,
  budget_date date not null references public.ai_daily_budgets (budget_date),
  reserved_micro_usd bigint not null check (reserved_micro_usd > 0),
  actual_micro_usd bigint,
  status text not null check (status in ('reserved', 'settled')),
  created_at timestamptz not null default pg_catalog.now(),
  settled_at timestamptz,
  check (
    (status = 'reserved' and actual_micro_usd is null and settled_at is null)
    or (status = 'settled' and actual_micro_usd is not null and settled_at is not null)
  )
);

create index if not exists ai_daily_budget_reservations_date_idx
  on public.ai_daily_budget_reservations (budget_date);

alter table public.ai_daily_budgets enable row level security;
alter table public.ai_daily_budget_reservations enable row level security;
revoke all on table public.ai_daily_budgets from public, anon, authenticated;
revoke all on table public.ai_daily_budget_reservations from public, anon, authenticated;
grant all on table public.ai_daily_budgets to service_role;
grant all on table public.ai_daily_budget_reservations to service_role;

create or replace function public.reserve_ai_daily_budget(
  p_budget_date date,
  p_reservation_id uuid,
  p_reserved_micro_usd bigint
)
returns table (allowed boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_current_utc_date date := (v_now at time zone 'UTC')::date;
begin
  if p_budget_date is null
     or p_reservation_id is null
     or p_reserved_micro_usd is null
     or p_budget_date <> v_current_utc_date
     or p_reserved_micro_usd < 1
     or p_reserved_micro_usd > 5000000 then
    raise exception 'Invalid daily AI budget reservation';
  end if;

  delete from public.ai_daily_budget_reservations
    where budget_date < p_budget_date - 90;
  delete from public.ai_daily_budgets
    where budget_date < p_budget_date - 90;

  insert into public.ai_daily_budgets (budget_date)
    values (p_budget_date)
    on conflict (budget_date) do nothing;

  update public.ai_daily_budgets as budgets
    set reserved_micro_usd = budgets.reserved_micro_usd + p_reserved_micro_usd,
        updated_at = v_now
    where budgets.budget_date = p_budget_date
      and not budgets.blocked
      and budgets.spent_micro_usd
        + budgets.reserved_micro_usd
        + p_reserved_micro_usd <= 5000000;

  if not found then
    return query select false;
    return;
  end if;

  insert into public.ai_daily_budget_reservations (
    reservation_id, budget_date, reserved_micro_usd, status
  ) values (
    p_reservation_id, p_budget_date, p_reserved_micro_usd, 'reserved'
  );

  return query select true;
end;
$$;

revoke all on function public.reserve_ai_daily_budget(date, uuid, bigint)
  from public, anon, authenticated;
grant execute on function public.reserve_ai_daily_budget(date, uuid, bigint)
  to service_role;

create or replace function public.settle_ai_daily_budget(
  p_reservation_id uuid,
  p_actual_micro_usd bigint
)
returns table (over_budget boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reservation public.ai_daily_budget_reservations%rowtype;
  v_blocked boolean;
begin
  if p_reservation_id is null
     or p_actual_micro_usd is null
     or p_actual_micro_usd < 0
     or p_actual_micro_usd > 1000000000000 then
    raise exception 'Invalid daily AI budget settlement';
  end if;

  select * into v_reservation
    from public.ai_daily_budget_reservations
    where reservation_id = p_reservation_id
    for update;
  if not found then
    raise exception 'AI budget reservation does not exist';
  end if;

  if v_reservation.status = 'settled' then
    if v_reservation.actual_micro_usd <> p_actual_micro_usd then
      raise exception 'AI budget reservation was settled with a different amount';
    end if;
    select blocked into v_blocked
      from public.ai_daily_budgets
      where budget_date = v_reservation.budget_date;
    return query select v_blocked;
    return;
  end if;

  update public.ai_daily_budgets as budgets
    set reserved_micro_usd = budgets.reserved_micro_usd - v_reservation.reserved_micro_usd,
        spent_micro_usd = budgets.spent_micro_usd + p_actual_micro_usd,
        blocked = budgets.blocked
          or p_actual_micro_usd > v_reservation.reserved_micro_usd
          or budgets.spent_micro_usd + p_actual_micro_usd > 5000000,
        updated_at = pg_catalog.clock_timestamp()
    where budgets.budget_date = v_reservation.budget_date
      and budgets.reserved_micro_usd >= v_reservation.reserved_micro_usd
    returning budgets.blocked into v_blocked;
  if not found then
    raise exception 'AI budget reservation accounting is inconsistent';
  end if;

  update public.ai_daily_budget_reservations
    set actual_micro_usd = p_actual_micro_usd,
        status = 'settled',
        settled_at = pg_catalog.clock_timestamp()
    where reservation_id = p_reservation_id;

  return query select v_blocked;
end;
$$;

revoke all on function public.settle_ai_daily_budget(uuid, bigint)
  from public, anon, authenticated;
grant execute on function public.settle_ai_daily_budget(uuid, bigint)
  to service_role;
