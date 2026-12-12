-- Uplift — owner area.
-- Demo copy is read by the public demo pages through the upl-owner function.
-- The browser never reads this table directly: RLS is on and there is no policy.

create table if not exists public.upl_demo_copy (
  demo text primary key,
  copy jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint upl_demo_copy_demo_allowed check (demo in ('sommer', 'meyer', 'feld')),
  constraint upl_demo_copy_is_object check (jsonb_typeof(copy) = 'object'),
  constraint upl_demo_copy_size check (pg_column_size(copy) <= 30000)
);

alter table public.upl_demo_copy enable row level security;
revoke all on public.upl_demo_copy from anon, authenticated;
grant all on public.upl_demo_copy to service_role;

comment on table public.upl_demo_copy is 'Uplift demo copy. One JSON object per demo. Service role only.';

-- Owner key attempts. Five wrong keys in ten minutes blocks the IP for ten minutes.
create table if not exists public.upl_owner_guard (
  ip text primary key,
  failures integer not null default 0,
  window_start timestamptz not null default now(),
  blocked_until timestamptz,
  constraint upl_owner_guard_failures_nonnegative check (failures >= 0),
  constraint upl_owner_guard_ip_length check (length(ip) between 1 and 64)
);

alter table public.upl_owner_guard enable row level security;
revoke all on public.upl_owner_guard from anon, authenticated;
grant all on public.upl_owner_guard to service_role;

comment on table public.upl_owner_guard is 'Uplift owner key rate limit. Service role only. No public policy.';
