create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  normalized_email text not null unique
    check (normalized_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  email text not null
    check (char_length(email) between 3 and 254),
  company text,
  role text,
  monthly_spend_band text,
  cta_type text not null
    check (cta_type in ('meterline-consultation', 'price-drop')),
  estimated_monthly_savings_usd numeric(20, 6) not null
    check (estimated_monthly_savings_usd >= 0),
  consent_given boolean not null default false
    check (consent_given),
  report_consent_given boolean not null default false
    check (report_consent_given),
  report_link_created boolean not null default false,
  email_status text not null default 'pending'
    check (email_status in ('pending', 'sent', 'failed')),
  email_error text,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create index if not exists leads_created_at_idx
  on public.leads (created_at desc);

alter table public.leads enable row level security;

revoke all on table public.leads from public, anon, authenticated;
grant all on table public.leads to service_role;
