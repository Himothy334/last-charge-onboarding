create extension if not exists "pgcrypto";

create table if not exists statements (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  file_path text,
  status text not null default 'processing',
  error text,
  created_at timestamptz not null default now(),
  delete_after timestamptz not null default now() + interval '30 days'
);

create table if not exists charges (
  id uuid primary key default gen_random_uuid(),
  statement_id uuid not null references statements(id) on delete cascade,
  merchant text not null,
  amount numeric(12,2) not null,
  charge_date date,
  recurring boolean not null default false,
  next_charge_date date,
  confidence numeric(3,2) not null default 0.5,
  created_at timestamptz not null default now()
);

create table if not exists subscriptions (
  id uuid primary key default gen_random_uuid(),
  email text not null default '',
  stripe_customer_id text,
  stripe_subscription_id text unique,
  status text not null,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists email_events (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  event_type text not null,
  related_id text,
  created_at timestamptz not null default now(),
  unique(email, event_type, related_id)
);

create index if not exists idx_charges_statement on charges(statement_id);
create index if not exists idx_statements_delete on statements(delete_after);

alter table statements enable row level security;
alter table charges enable row level security;
alter table subscriptions enable row level security;
alter table email_events enable row level security;
