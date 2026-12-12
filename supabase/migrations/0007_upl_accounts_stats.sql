-- Uplift 1.11.0 — optional accounts, saved work, public numbers and the wall.
-- Every personal table is protected by row level security. The public stats
-- function uses the service role and returns aggregates only: no email, no IP.

-- ---------------------------------------------------------------------------
-- Profiles and referrals
-- ---------------------------------------------------------------------------
create table if not exists public.upl_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Friend' check (char_length(name) between 1 and 80),
  avatar_url text,
  language text not null default 'en' check (language in ('en', 'de')),
  theme text not null default 'system' check (theme in ('system', 'dark', 'light')),
  email_notices jsonb not null default '{"checks":true,"upgrades":true,"referrals":true,"product":false}'::jsonb,
  referral_code text not null unique check (referral_code ~ '^UP-[A-Z0-9]{5}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.upl_profiles enable row level security;

drop policy if exists "profiles read own" on public.upl_profiles;
create policy "profiles read own" on public.upl_profiles
  for select using (id = auth.uid());

drop policy if exists "profiles write own" on public.upl_profiles;
create policy "profiles write own" on public.upl_profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

grant select, update on public.upl_profiles to authenticated;
revoke all on public.upl_profiles from anon;

create table if not exists public.upl_referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users(id) on delete cascade,
  referred_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (referrer_id <> referred_id)
);

alter table public.upl_referrals enable row level security;

drop policy if exists "referrals read own" on public.upl_referrals;
create policy "referrals read own" on public.upl_referrals
  for select using (referrer_id = auth.uid());

grant select on public.upl_referrals to authenticated;
revoke all on public.upl_referrals from anon;

-- ---------------------------------------------------------------------------
-- Saved sites, upgrades and downloads
-- ---------------------------------------------------------------------------
create table if not exists public.upl_saved_sites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  host text not null check (host ~ '^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?$'),
  title text not null default '' check (char_length(title) <= 120),
  score integer not null check (score between 0 and 100),
  history integer[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, host)
);

alter table public.upl_saved_sites enable row level security;

drop policy if exists "saved sites read own" on public.upl_saved_sites;
create policy "saved sites read own" on public.upl_saved_sites
  for select using (user_id = auth.uid());
drop policy if exists "saved sites insert own" on public.upl_saved_sites;
create policy "saved sites insert own" on public.upl_saved_sites
  for insert with check (user_id = auth.uid());
drop policy if exists "saved sites update own" on public.upl_saved_sites;
create policy "saved sites update own" on public.upl_saved_sites
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "saved sites delete own" on public.upl_saved_sites;
create policy "saved sites delete own" on public.upl_saved_sites
  for delete using (user_id = auth.uid());

grant select, update, delete on public.upl_saved_sites to authenticated;
revoke all on public.upl_saved_sites from anon;

create table if not exists public.upl_upgrades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  host text not null,
  style text not null default 'brand' check (char_length(style) <= 40),
  score_before integer not null check (score_before between 0 and 100),
  score_after integer not null check (score_after between 0 and 100),
  html text not null check (char_length(html) <= 220000),
  share_id text,
  created_at timestamptz not null default now()
);

alter table public.upl_upgrades enable row level security;

drop policy if exists "upgrades read own" on public.upl_upgrades;
create policy "upgrades read own" on public.upl_upgrades
  for select using (user_id = auth.uid());
drop policy if exists "upgrades delete own" on public.upl_upgrades;
create policy "upgrades delete own" on public.upl_upgrades
  for delete using (user_id = auth.uid());

grant select, delete on public.upl_upgrades to authenticated;
revoke all on public.upl_upgrades from anon;

create table if not exists public.upl_downloads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  host text not null,
  style text not null default 'brand' check (char_length(style) <= 40),
  html text not null check (char_length(html) <= 220000),
  created_at timestamptz not null default now()
);

alter table public.upl_downloads enable row level security;

drop policy if exists "downloads read own" on public.upl_downloads;
create policy "downloads read own" on public.upl_downloads
  for select using (user_id = auth.uid());
drop policy if exists "downloads delete own" on public.upl_downloads;
create policy "downloads delete own" on public.upl_downloads
  for delete using (user_id = auth.uid());

grant select, delete on public.upl_downloads to authenticated;
revoke all on public.upl_downloads from anon;

-- ---------------------------------------------------------------------------
-- Events and public wall sites. Service role only.
-- ---------------------------------------------------------------------------
create table if not exists public.upl_events (
  id bigint generated by default as identity primary key,
  kind text not null check (kind in ('page_view', 'check', 'upgrade_shown', 'upgrade_shared', 'waitlist', 'download')),
  host text not null default '' check (char_length(host) <= 253),
  hashed_ip text check (hashed_ip is null or hashed_ip ~ '^[a-f0-9]{64}$'),
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists upl_events_created_idx on public.upl_events (created_at desc);
create index if not exists upl_events_kind_created_idx on public.upl_events (kind, created_at desc);
create index if not exists upl_events_ip_day_idx on public.upl_events (hashed_ip, created_at desc);

alter table public.upl_events enable row level security;
revoke all on public.upl_events from anon, authenticated;

create table if not exists public.upl_sites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  host text not null check (char_length(host) between 1 and 253),
  title text not null default '' check (char_length(title) <= 120),
  score_before integer not null check (score_before between 0 and 100),
  score_after integer not null check (score_after between 0 and 100),
  style text not null default 'brand' check (char_length(style) <= 40),
  took_upgrade boolean not null default false,
  visits integer not null default 0 check (visits >= 0),
  share_id text check (share_id is null or share_id ~ '^[a-z0-9]{10}$'),
  public_html text check (public_html is null or char_length(public_html) <= 220000),
  created_at timestamptz not null default now()
);

create index if not exists upl_sites_created_idx on public.upl_sites (created_at desc);
create index if not exists upl_sites_host_idx on public.upl_sites (host, created_at desc);

alter table public.upl_sites enable row level security;

drop policy if exists "sites read own" on public.upl_sites;
create policy "sites read own" on public.upl_sites
  for select using (user_id is not null and user_id = auth.uid());

grant select on public.upl_sites to authenticated;
revoke all on public.upl_sites from anon;

-- ---------------------------------------------------------------------------
-- Profile creation and referral attribution
-- ---------------------------------------------------------------------------
create or replace function public.upl_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_name text;
  v_avatar text;
  v_referrer uuid;
  v_ref text;
  v_try integer := 0;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Friend'
  );
  v_name := left(v_name, 80);
  v_avatar := nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), '');
  if v_avatar is not null and v_avatar !~ '^https://' then v_avatar := null; end if;
  if v_avatar is not null then v_avatar := left(v_avatar, 500); end if;

  loop
    v_try := v_try + 1;
    v_code := 'UP-' || upper(substr(md5(new.id::text || random()::text || clock_timestamp()::text), 1, 5));
    begin
      insert into public.upl_profiles (id, name, avatar_url, referral_code)
      values (new.id, coalesce(nullif(v_name, ''), 'Friend'), v_avatar, v_code)
      on conflict (id) do nothing;
      exit;
    exception when unique_violation then
      if v_try >= 8 then raise; end if;
    end;
  end loop;

  v_ref := upper(trim(coalesce(new.raw_user_meta_data ->> 'referred_by', '')));
  if v_ref ~ '^UP-[A-Z0-9]{5}$' then
    select id into v_referrer from public.upl_profiles where referral_code = v_ref;
    if v_referrer is not null and v_referrer <> new.id then
      insert into public.upl_referrals (referrer_id, referred_id)
      values (v_referrer, new.id)
      on conflict (referred_id) do nothing;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists upl_on_auth_user_created on auth.users;
create trigger upl_on_auth_user_created
  after insert on auth.users
  for each row execute function public.upl_handle_new_user();

-- ---------------------------------------------------------------------------
-- Account RPCs. The user id always comes from the verified JWT, never a body.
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
    if v_count >= 10 then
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

create or replace function public.upl_save_upgrade(
  p_host text, p_style text, p_before integer, p_after integer, p_html text, p_share_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_count integer;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'auth'); end if;
  if p_before is null or p_after is null or p_before < 0 or p_before > 100 or p_after < 0 or p_after > 100 then
    return jsonb_build_object('ok', false, 'reason', 'score');
  end if;
  if p_html is null or length(p_html) < 20 or length(p_html) > 220000 then
    return jsonb_build_object('ok', false, 'reason', 'html');
  end if;
  select count(*) into v_count from public.upl_upgrades where user_id = v_uid;
  if v_count >= 100 then return jsonb_build_object('ok', false, 'reason', 'limit'); end if;
  insert into public.upl_upgrades (user_id, host, style, score_before, score_after, html, share_id)
  values (v_uid, left(coalesce(p_host, ''), 253), left(coalesce(p_style, 'brand'), 40), p_before, p_after, p_html,
          case when p_share_id ~ '^[a-z0-9]{10}$' then p_share_id else null end)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

create or replace function public.upl_save_download(p_host text, p_style text, p_html text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_count integer;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'auth'); end if;
  if p_html is null or length(p_html) < 20 or length(p_html) > 220000 then
    return jsonb_build_object('ok', false, 'reason', 'html');
  end if;
  select count(*) into v_count from public.upl_downloads where user_id = v_uid;
  if v_count >= 100 then return jsonb_build_object('ok', false, 'reason', 'limit'); end if;
  insert into public.upl_downloads (user_id, host, style, html)
  values (v_uid, left(coalesce(p_host, ''), 253), left(coalesce(p_style, 'brand'), 40), p_html)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

create or replace function public.upl_delete_me()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'auth'); end if;
  delete from auth.users where id = v_uid;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.upl_save_site(text, text, integer) from public, anon;
revoke all on function public.upl_save_upgrade(text, text, integer, integer, text, text) from public, anon;
revoke all on function public.upl_save_download(text, text, text) from public, anon;
revoke all on function public.upl_delete_me() from public, anon;
grant execute on function public.upl_save_site(text, text, integer) to authenticated;
grant execute on function public.upl_save_upgrade(text, text, integer, integer, text, text) to authenticated;
grant execute on function public.upl_save_download(text, text, text) to authenticated;
grant execute on function public.upl_delete_me() to authenticated;

-- ---------------------------------------------------------------------------
-- Service-side event helpers
-- ---------------------------------------------------------------------------
create or replace function public.upl_record_event(
  p_kind text, p_host text, p_hash text, p_user uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id bigint;
  v_count integer;
begin
  if p_kind not in ('page_view', 'check', 'upgrade_shown', 'upgrade_shared', 'waitlist', 'download') then
    return jsonb_build_object('ok', false, 'reason', 'kind');
  end if;
  if p_hash is not null and p_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'hash');
  end if;
  if p_hash is not null then
    select count(*) into v_count from public.upl_events
    where hashed_ip = p_hash and created_at >= date_trunc('day', now());
    if v_count >= 600 then return jsonb_build_object('ok', false, 'reason', 'cap'); end if;
  end if;
  insert into public.upl_events (kind, host, hashed_ip, user_id)
  values (p_kind, left(coalesce(p_host, ''), 253), p_hash, p_user)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

create or replace function public.upl_site_visit(p_share_id text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_host text;
begin
  update public.upl_sites s
  set visits = s.visits + 1
  where s.id = (
    select id from public.upl_sites
    where share_id = p_share_id and share_id is not null
    order by created_at desc limit 1
  )
  returning s.host into v_host;
  return v_host;
end;
$$;

create or replace function public.upl_site_shared(p_host text, p_style text, p_share_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.upl_sites
  set share_id = p_share_id
  where id = (
    select id from public.upl_sites
    where host = p_host and (p_style = '' or style = p_style)
    order by created_at desc limit 1
  );
end;
$$;

create or replace function public.upl_site_downloaded(p_host text, p_style text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.upl_sites
  set took_upgrade = true
  where id = (
    select id from public.upl_sites
    where host = p_host and (p_style = '' or style = p_style)
    order by created_at desc limit 1
  );
end;
$$;

revoke all on function public.upl_record_event(text, text, text, uuid) from public, anon, authenticated;
revoke all on function public.upl_site_visit(text) from public, anon, authenticated;
revoke all on function public.upl_site_shared(text, text, text) from public, anon, authenticated;
revoke all on function public.upl_site_downloaded(text, text) from public, anon, authenticated;
grant execute on function public.upl_record_event(text, text, text, uuid) to service_role;
grant execute on function public.upl_site_visit(text) to service_role;
grant execute on function public.upl_site_shared(text, text, text) to service_role;
grant execute on function public.upl_site_downloaded(text, text) to service_role;

-- ---------------------------------------------------------------------------
-- Public aggregates for GET /upl-stats. No personal data is selected.
-- ---------------------------------------------------------------------------
create or replace function public.upl_stats_summary()
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'visitors', jsonb_build_object(
      'today', (select count(distinct hashed_ip) from public.upl_events where kind = 'page_view' and hashed_ip is not null and created_at >= date_trunc('day', now())),
      'week', (select count(distinct hashed_ip) from public.upl_events where kind = 'page_view' and hashed_ip is not null and created_at >= date_trunc('week', now())),
      'total', (select count(distinct hashed_ip) from public.upl_events where kind = 'page_view' and hashed_ip is not null)
    ),
    'checks', jsonb_build_object(
      'today', (select count(*) from public.upl_events where kind = 'check' and created_at >= date_trunc('day', now())),
      'total', (select count(*) from public.upl_events where kind = 'check')
    ),
    'upgrades', jsonb_build_object(
      'today', (select count(*) from public.upl_sites where created_at >= date_trunc('day', now())),
      'total', (select count(*) from public.upl_sites)
    ),
    'shares', (select count(*) from public.upl_events where kind = 'upgrade_shared'),
    'downloads', (select count(*) from public.upl_events where kind = 'download'),
    'waitlist', (select count(*) from public.upl_waitlist),
    'avgScoreBefore', (select coalesce(round(avg(score_before)::numeric, 1), 0) from public.upl_sites),
    'avgScoreAfter', (select coalesce(round(avg(score_after)::numeric, 1), 0) from public.upl_sites),
    'sites', coalesce((
      select jsonb_agg(jsonb_build_object(
        'host', host,
        'title', title,
        'scoreBefore', score_before,
        'scoreAfter', score_after,
        'style', style,
        'tookUpgrade', took_upgrade,
        'when', created_at,
        'visits', visits
      ) order by created_at desc)
      from (
        select host, title, score_before, score_after, style, took_upgrade, visits, created_at
        from public.upl_sites
        order by created_at desc
        limit 60
      ) s
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.upl_stats_summary() from public, anon, authenticated;
grant execute on function public.upl_stats_summary() to service_role;

-- Password/username hints for the Auth UI. No email is returned.
comment on table public.upl_events is 'Aggregate events only. Hashed IP is stored for the daily cap, never exposed.';
comment on table public.upl_sites is 'Public upgraded-site wall rows and private owner rows. RLS protects personal rows; stats uses service role.';
