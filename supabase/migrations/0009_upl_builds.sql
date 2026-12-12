-- Uplift 1.13.0 — the builder.
-- Every build is a group of page files. A signed-in owner reads only their own
-- builds; a signed-out build is reached only with the random cookie key. The
-- edge function writes with the service role, never the browser.

create table if not exists public.upl_builds (
  id uuid primary key default gen_random_uuid(),
  build_key text not null check (build_key ~ '^[a-f0-9]{24,64}$'),
  owner_id uuid references auth.users(id) on delete cascade,
  visitor_hash text check (visitor_hash is null or visitor_hash ~ '^[a-f0-9]{64}$'),
  brief text not null check (char_length(brief) between 1 and 1200),
  style text not null default 'brand' check (char_length(style) between 1 and 40),
  seed text not null default '' check (char_length(seed) <= 16),
  language text not null default 'en' check (language in ('en', 'de')),
  version integer not null default 1 check (version between 1 and 1000),
  files jsonb not null,
  score integer not null check (score between 0 and 100),
  placeholders jsonb not null default '[]'::jsonb,
  image jsonb,
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  unique (build_key, version)
);

create index if not exists upl_builds_owner_idx
  on public.upl_builds (owner_id, created_at desc);
create index if not exists upl_builds_key_idx
  on public.upl_builds (build_key, version desc);
create index if not exists upl_builds_visitor_idx
  on public.upl_builds (visitor_hash, created_at desc);
create index if not exists upl_builds_expiry_idx
  on public.upl_builds (expires_at)
  where expires_at is not null;

alter table public.upl_builds enable row level security;

-- A person may read only their own saved builds. There is intentionally no
-- anonymous policy: the edge function is the only door for a signed-out build.
drop policy if exists "builds read own" on public.upl_builds;
create policy "builds read own" on public.upl_builds
  for select using (owner_id is not null and owner_id = auth.uid());

revoke all on public.upl_builds from anon, authenticated;
grant select on public.upl_builds to authenticated;
grant all on public.upl_builds to service_role;

comment on table public.upl_builds is
  'Builder versions, keyed by owner_id or a 24-hour random cookie. Service role writes; owners read their own rows.';

-- Remove expired signed-out builds. Safe to call from the edge function.
create or replace function public.upl_builds_purge()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  delete from public.upl_builds
  where owner_id is null and expires_at is not null and expires_at < now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.upl_builds_purge() from public, anon, authenticated;
grant execute on function public.upl_builds_purge() to service_role;
