-- Rightsize database schema (Postgres / Neon). Idempotent: safe to run repeatedly.
-- Apply with:  npm run db:migrate   (uses DATABASE_URL)

create table if not exists reports (
  id               text primary key,
  created_at       timestamptz not null default now(),
  catalog_version  text not null,
  workload         jsonb not null,          -- models, volumes, shares. Never contact details.
  result           jsonb not null,          -- engine output snapshot at creation time
  monthly_current  numeric(14, 2) not null,
  monthly_savings  numeric(14, 2) not null
);

create index if not exists reports_created_at_idx on reports (created_at desc);

create table if not exists leads (
  id               bigserial primary key,
  created_at       timestamptz not null default now(),
  report_id        text not null references reports (id) on delete cascade,
  kind             text not null check (kind in ('save_report', 'meterline_call', 'price_alert')),
  email            text not null check (char_length(email) between 3 and 254),
  company          text check (char_length(company) <= 120),
  role             text check (char_length(role) <= 80),
  spend_band       text,
  monthly_savings  numeric(14, 2) not null,
  email_status     text not null default 'pending' check (email_status in ('pending', 'sent', 'failed')),
  unique (report_id, email, kind)
);

-- Sales works the list biggest-savings-first.
create index if not exists leads_savings_idx on leads (monthly_savings desc, created_at desc);
