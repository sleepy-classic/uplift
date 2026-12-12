-- Uplift 1.12.0 — the owner console.
-- Settings are private: RLS is on, no browser role may read or write them.
-- The public config function reads one safe row with the service role.
-- Wall control and inbox metadata live on the existing public tables.

-- ---------------------------------------------------------------------------
-- Wall control
-- ---------------------------------------------------------------------------
alter table public.upl_sites
  add column if not exists shown_on_wall boolean not null default true,
  add column if not exists featured boolean not null default false,
  add column if not exists industry text not null default ''
    check (char_length(industry) <= 40);

create index if not exists upl_sites_wall_order_idx
  on public.upl_sites (shown_on_wall, featured desc, created_at desc);

-- ---------------------------------------------------------------------------
-- Inbox metadata
-- ---------------------------------------------------------------------------
alter table public.upl_events
  add column if not exists score_before integer check (score_before between 0 and 100),
  add column if not exists score_after integer check (score_after between 0 and 100),
  add column if not exists style text check (style is null or char_length(style) <= 40),
  add column if not exists took_upgrade boolean;

-- The waitlist can carry the host a person asked about, and one contact mark.
alter table public.upl_waitlist
  add column if not exists host text,
  add column if not exists contacted_at timestamptz;

alter table public.upl_waitlist
  drop constraint if exists upl_waitlist_host_shape;
alter table public.upl_waitlist
  add constraint upl_waitlist_host_shape
  check (host is null or host ~ '^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?$');

-- ---------------------------------------------------------------------------
-- Settings. One row, id = 1. Service role only.
-- ---------------------------------------------------------------------------
create table if not exists public.upl_settings (
  id smallint primary key default 1 check (id = 1),
  price_line text not null default 'Free to look. 29 € to keep the code.'
    check (char_length(price_line) between 1 and 160),
  free_site_limit integer not null default 10
    check (free_site_limit between 1 and 100),
  daily_check_cap integer not null default 600
    check (daily_check_cap between 1 and 10000),
  wall_headline text not null default 'Real shops. Better pages.'
    check (char_length(wall_headline) between 1 and 120),
  updated_at timestamptz not null default now()
);

alter table public.upl_settings enable row level security;
revoke all on public.upl_settings from anon, authenticated;
grant all on public.upl_settings to service_role;

insert into public.upl_settings (id) values (1) on conflict (id) do nothing;

comment on table public.upl_settings is
  'Owner console settings. RLS on, no browser policy. Only the service role reads or writes.';

-- ---------------------------------------------------------------------------
-- The free-site limit and the daily check cap now come from settings.
-- ---------------------------------------------------------------------------
create or replace function public.upl_save_site(p_host text, p_title text, p_score integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_host text := lower(trim(coalesce(p_host, '')));
  v_title text := left(trim(coalesce(p_title, '')), 120);
  v_id uuid;
  v_history integer[];
  v_count integer;
  v_limit integer := coalesce((select free_site_limit from public.upl_settings where id = 1), 10);
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'auth'); end if;
  if v_host !~ '^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?$' then
    return jsonb_build_object('ok', false, 'reason', 'host');
  end if;
  if p_score is null or p_score < 0 or p_score > 100 then
    return jsonb_build_object('ok', false, 'reason', 'score');
  end if;

  select id, history into v_id, v_history
  from public.upl_saved_sites where user_id = v_uid and host = v_host;

  if v_id is null then
    select count(*) into v_count from public.upl_saved_sites where user_id = v_uid;
    if v_count >= v_limit then
      return jsonb_build_object('ok', false, 'reason', 'limit');
    end if;
    insert into public.upl_saved_sites (user_id, host, title, score, history)
    values (v_uid, v_host, v_title, p_score, array[p_score])
    returning id into v_id;
  else
    v_history := coalesce(v_history, '{}'::integer[]) || p_score;
    if cardinality(v_history) > 12 then
      v_history := v_history[cardinality(v_history) - 11 : cardinality(v_history)];
    end if;
    update public.upl_saved_sites
      set title = case when v_title = '' then title else v_title end,
          score = p_score,
          history = v_history,
          updated_at = now()
      where id = v_id and user_id = v_uid;
  end if;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

drop function if exists public.upl_record_event(text, text, text, uuid);

create or replace function public.upl_record_event(
  p_kind text,
  p_host text,
  p_hash text,
  p_user uuid default null,
  p_score_before integer default null,
  p_score_after integer default null,
  p_style text default null,
  p_took boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id bigint;
  v_count integer;
  v_cap integer := coalesce((select daily_check_cap from public.upl_settings where id = 1), 600);
begin
  if p_kind not in ('page_view', 'check', 'upgrade_shown', 'upgrade_shared', 'waitlist', 'download') then
    return jsonb_build_object('ok', false, 'reason', 'kind');
  end if;
  if p_hash is not null and p_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'hash');
  end if;

  if p_hash is not null and p_kind = 'check' then
    select count(*) into v_count from public.upl_events
    where kind = 'check' and hashed_ip = p_hash and created_at >= date_trunc('day', now());
    if v_count >= v_cap then return jsonb_build_object('ok', false, 'reason', 'cap'); end if;
  elsif p_hash is not null then
    select count(*) into v_count from public.upl_events
    where hashed_ip = p_hash and created_at >= date_trunc('day', now());
    if v_count >= 600 then return jsonb_build_object('ok', false, 'reason', 'cap'); end if;
  end if;

  insert into public.upl_events (
    kind, host, hashed_ip, user_id, score_before, score_after, style, took_upgrade
  )
  values (
    p_kind,
    left(coalesce(p_host, ''), 253),
    p_hash,
    p_user,
    case when p_score_before between 0 and 100 then p_score_before end,
    case when p_score_after between 0 and 100 then p_score_after end,
    left(nullif(trim(coalesce(p_style, '')), ''), 40),
    p_took
  )
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke all on function public.upl_record_event(text, text, text, uuid, integer, integer, text, boolean) from public, anon, authenticated;
grant execute on function public.upl_record_event(text, text, text, uuid, integer, integer, text, boolean) to service_role;

-- Thirty days of checks and upgrades, one point per day, for the owner charts.
create or replace function public.upl_owner_series(p_days integer default 30)
returns jsonb
language sql
security definer
set search_path = public
as $$
  with params as (
    select least(greatest(coalesce(p_days, 30), 1), 90) as days
  ),
  days as (
    select generate_series(current_date - ((select days from params) - 1), current_date, interval '1 day')::date as day
  ),
  checks as (
    select created_at::date as day, count(*)::integer as n
    from public.upl_events
    where kind = 'check'
      and created_at >= current_date - ((select days from params) - 1)
    group by 1
  ),
  upgrades as (
    select created_at::date as day, count(*)::integer as n
    from public.upl_events
    where kind = 'upgrade_shown'
      and created_at >= current_date - ((select days from params) - 1)
    group by 1
  )
  select jsonb_build_object(
    'checks', coalesce((
      select jsonb_agg(jsonb_build_object('date', d.day, 'count', coalesce(c.n, 0)) order by d.day)
      from days d left join checks c on c.day = d.day
    ), '[]'::jsonb),
    'upgrades', coalesce((
      select jsonb_agg(jsonb_build_object('date', d.day, 'count', coalesce(u.n, 0)) order by d.day)
      from days d left join upgrades u on u.day = d.day
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.upl_owner_series(integer) from public, anon, authenticated;
grant execute on function public.upl_owner_series(integer) to service_role;

-- The guard now stores a hash, never an address.
delete from public.upl_owner_guard;
comment on table public.upl_owner_guard is
  'Owner key rate limit keyed by a SHA-256 address hash. Service role only.';
