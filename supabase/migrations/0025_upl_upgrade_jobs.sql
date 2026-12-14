-- Uplift — the upgrade job store.
-- One row per upgrade. The function upl-upgrade-job reads and writes it with
-- the service role key. No browser can read this table directly.

create table if not exists public.upl_upgrade_jobs (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  style text not null default 'brand',
  answers jsonb,
  steps jsonb not null default '{"read":"pending","write":"pending"}'::jsonb,
  html text,
  result jsonb,
  error jsonb,
  status text not null default 'running'
    check (status in ('running', 'done', 'failed', 'too_large')),
  attempts integer not null default 0,
  locked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists upl_upgrade_jobs_created_idx
  on public.upl_upgrade_jobs (created_at desc);

alter table public.upl_upgrade_jobs enable row level security;

-- No policies on purpose: only the service role (the function) may read or
-- write. The browser never talks to this table.
revoke all on public.upl_upgrade_jobs from anon, authenticated;

-- Old jobs can be pruned by hand or by a scheduled job:
--   delete from public.upl_upgrade_jobs where created_at < now() - interval '7 days';
