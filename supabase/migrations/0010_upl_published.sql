-- Uplift 1.14.0 — published sites at /s/<slug>.
-- One row is one address. The files live as JSONB; the edge function serves
-- them as real static pages. A signed-out build keeps a hashed claim key and a
-- 24-hour life. A signed-in owner keeps the address. After 30 days offline the
-- name may be claimed by someone else.

create table if not exists public.upl_published (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'),
  owner_id uuid references auth.users(id) on delete set null,
  build_id uuid references public.upl_builds(id) on delete set null,
  claim_key_hash text check (claim_key_hash is null or claim_key_hash ~ '^[a-f0-9]{64}$'),
  build_version integer not null default 1 check (build_version between 1 and 1000),
  title text not null default '' check (char_length(title) <= 160),
  description text not null default '' check (char_length(description) <= 320),
  files jsonb not null,
  live boolean not null default true,
  views bigint not null default 0 check (views >= 0),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists upl_published_owner_idx on public.upl_published (owner_id, updated_at desc);
create index if not exists upl_published_live_idx on public.upl_published (live, updated_at desc);
create index if not exists upl_published_build_idx on public.upl_published (build_id);

alter table public.upl_published enable row level security;

drop policy if exists "published read own" on public.upl_published;
create policy "published read own" on public.upl_published
  for select using (owner_id is not null and owner_id = auth.uid());

revoke all on public.upl_published from anon, authenticated;
grant select on public.upl_published to authenticated;
grant all on public.upl_published to service_role;

comment on table public.upl_published is
  'One published address per row. Files are served by upl-publish; owners read only their own rows. Signed-out rows carry a hashed claim key and expire after 24 hours.';

-- One view: increment the public count, and add one page_view event with the
-- published address as host. The hash is checked against the existing daily
-- event cap, so no raw IP and no unlimited rows from one address.
create or replace function public.upl_publish_view(
  p_slug text, p_host text, p_hash text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.upl_published%rowtype;
  v_count integer;
  v_views bigint;
begin
  select * into v_row from public.upl_published where slug = lower(trim(p_slug));
  if not found then return jsonb_build_object('ok', false, 'reason', 'missing'); end if;
  if not v_row.live or (v_row.expires_at is not null and v_row.expires_at < now()) then
    return jsonb_build_object('ok', false, 'reason', 'offline');
  end if;
  update public.upl_published
    set views = views + 1
    where id = v_row.id
    returning views into v_views;
  if p_hash is not null and p_hash ~ '^[a-f0-9]{64}$' then
    select count(*) into v_count from public.upl_events
      where hashed_ip = p_hash and created_at >= date_trunc('day', now());
    if v_count < 600 then
      insert into public.upl_events (kind, host, hashed_ip)
      values ('page_view', left(coalesce(p_host, ''), 253), p_hash);
    end if;
  end if;
  return jsonb_build_object('ok', true, 'views', v_views);
end;
$$;

revoke all on function public.upl_publish_view(text, text, text) from public, anon, authenticated;
grant execute on function public.upl_publish_view(text, text, text) to service_role;
