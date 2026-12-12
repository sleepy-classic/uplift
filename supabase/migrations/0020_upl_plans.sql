-- Uplift 1.41.0 — plans, monthly upgrade limits and the plan a saved page
-- carries. Prices live in shared/plans.js; this file only stores the result.
--
-- Free: 1 upgrade a month, badge, no code.
-- Premium: 5 upgrades a month, no badge, code.
-- Max: no monthly limit, research report, monthly auto-rebuild.

alter table public.upl_profiles
  add column if not exists plan text not null default 'free'
    check (plan in ('free', 'premium', 'max')),
  add column if not exists plan_since timestamptz not null default now(),
  add column if not exists upgrade_month text not null default to_char(now(), 'YYYY-MM'),
  add column if not exists upgrade_count integer not null default 0 check (upgrade_count >= 0);

alter table public.upl_saved_sites
  add column if not exists plan text not null default 'free'
    check (plan in ('free', 'premium', 'max')),
  add column if not exists last_auto_rebuild timestamptz;

alter table public.upl_upgrades
  add column if not exists plan text not null default 'free'
    check (plan in ('free', 'premium', 'max'));

alter table public.upl_downloads
  add column if not exists plan text not null default 'free'
    check (plan in ('free', 'premium', 'max'));

alter table public.upl_published
  add column if not exists plan text not null default 'free'
    check (plan in ('free', 'premium', 'max'));

create or replace function public.upl_plan_for_user(p_uid uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select plan from public.upl_profiles where id = p_uid), 'free');
$$;

create or replace function public.upl_saved_site_plan()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.plan := public.upl_plan_for_user(new.user_id);
  return new;
end;
$$;

drop trigger if exists upl_saved_site_plan on public.upl_saved_sites;
create trigger upl_saved_site_plan
  before insert or update of user_id on public.upl_saved_sites
  for each row execute function public.upl_saved_site_plan();

create or replace function public.upl_upgrade_plan()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.plan := public.upl_plan_for_user(new.user_id);
  return new;
end;
$$;

drop trigger if exists upl_upgrade_plan on public.upl_upgrades;
create trigger upl_upgrade_plan
  before insert or update of user_id on public.upl_upgrades
  for each row execute function public.upl_upgrade_plan();

drop trigger if exists upl_download_plan on public.upl_downloads;
create trigger upl_download_plan
  before insert or update of user_id on public.upl_downloads
  for each row execute function public.upl_upgrade_plan();

create or replace function public.upl_published_plan()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.plan := public.upl_plan_for_user(new.owner_id);
  return new;
end;
$$;

drop trigger if exists upl_published_plan on public.upl_published;
create trigger upl_published_plan
  before insert or update of owner_id on public.upl_published
  for each row execute function public.upl_published_plan();

-- Existing rows get the plan their owner has now.
update public.upl_saved_sites s
  set plan = public.upl_plan_for_user(s.user_id)
  where plan = 'free';
update public.upl_upgrades u
  set plan = public.upl_plan_for_user(u.user_id)
  where plan = 'free';
update public.upl_downloads d
  set plan = public.upl_plan_for_user(d.user_id)
  where plan = 'free';
update public.upl_published p
  set plan = public.upl_plan_for_user(p.owner_id)
  where plan = 'free';

-- One read for the account page and the result page.
create or replace function public.upl_plan_usage()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan text;
  v_month text := to_char(now(), 'YYYY-MM');
  v_used integer := 0;
  v_limit integer;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'auth'); end if;
  select plan, upgrade_month, upgrade_count into v_plan, v_month, v_used
  from public.upl_profiles where id = v_uid;
  v_plan := coalesce(v_plan, 'free');
  v_used := coalesce(v_used, 0);
  if v_month is distinct from to_char(now(), 'YYYY-MM') then
    v_used := 0;
    update public.upl_profiles
      set upgrade_month = to_char(now(), 'YYYY-MM'), upgrade_count = 0
      where id = v_uid;
  end if;
  v_limit := case v_plan when 'premium' then 5 when 'max' then null else 1 end;
  return jsonb_build_object(
    'ok', true,
    'plan', v_plan,
    'month', to_char(now(), 'YYYY-MM'),
    'used', v_used,
    'limit', v_limit,
    'remaining', case when v_limit is null then null else greatest(0, v_limit - v_used) end,
    'features', jsonb_build_object(
      'badge', v_plan = 'free',
      'code', v_plan in ('premium', 'max'),
      'allBuilder', v_plan in ('premium', 'max'),
      'research', v_plan = 'max',
      'autoRebuild', v_plan = 'max',
      'seats', case v_plan when 'max' then 3 else 1 end
    )
  );
end;
$$;

-- The upgrade save is the real gate. The browser checks first, but a direct
-- call cannot go past the monthly limit.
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
  v_plan text;
  v_limit integer;
  v_used integer;
  v_month text := to_char(now(), 'YYYY-MM');
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'auth'); end if;
  if p_before is null or p_after is null or p_before < 0 or p_before > 100 or p_after < 0 or p_after > 100 then
    return jsonb_build_object('ok', false, 'reason', 'score');
  end if;
  if p_html is null or length(p_html) < 20 or length(p_html) > 220000 then
    return jsonb_build_object('ok', false, 'reason', 'html');
  end if;

  select plan, upgrade_month, upgrade_count into v_plan, v_month, v_used
  from public.upl_profiles where id = v_uid for update;
  v_plan := coalesce(v_plan, 'free');
  if v_month is distinct from to_char(now(), 'YYYY-MM') then
    v_used := 0;
    v_month := to_char(now(), 'YYYY-MM');
  end if;
  v_limit := case v_plan when 'premium' then 5 when 'max' then null else 1 end;
  if v_limit is not null and v_used >= v_limit then
    return jsonb_build_object(
      'ok', false, 'reason', 'plan_limit', 'plan', v_plan,
      'used', v_used, 'limit', v_limit, 'month', v_month
    );
  end if;

  select count(*) into v_count from public.upl_upgrades where user_id = v_uid;
  if v_count >= 100 then return jsonb_build_object('ok', false, 'reason', 'limit'); end if;

  insert into public.upl_upgrades (user_id, host, style, score_before, score_after, html, share_id, plan)
  values (v_uid, left(coalesce(p_host, ''), 253), left(coalesce(p_style, 'brand'), 40), p_before, p_after, p_html,
          case when p_share_id ~ '^[a-z0-9]{10}$' then p_share_id else null end, v_plan)
  returning id into v_id;

  update public.upl_profiles
    set upgrade_month = v_month, upgrade_count = v_used + 1
    where id = v_uid;

  return jsonb_build_object(
    'ok', true, 'id', v_id, 'plan', v_plan, 'month', v_month,
    'used', v_used + 1, 'limit', v_limit,
    'remaining', case when v_limit is null then null else greatest(0, v_limit - (v_used + 1)) end
  );
end;
$$;

-- Max keeps every saved site fresh once a month. The scheduler calls this,
-- reads the due list, rebuilds each page and marks it. No browser can mark it.
create or replace function public.upl_auto_rebuild_due()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan text;
  v_rows jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'auth'); end if;
  select plan into v_plan from public.upl_profiles where id = v_uid;
  if coalesce(v_plan, 'free') <> 'max' then
    return jsonb_build_object('ok', false, 'reason', 'plan', 'plan', coalesce(v_plan, 'free'));
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'host', host, 'title', title, 'score', score,
    'lastAutoRebuild', last_auto_rebuild
  ) order by updated_at asc), '[]'::jsonb)
  into v_rows
  from public.upl_saved_sites
  where user_id = v_uid
    and (last_auto_rebuild is null or last_auto_rebuild < date_trunc('month', now()));
  return jsonb_build_object('ok', true, 'plan', 'max', 'sites', v_rows);
end;
$$;

create or replace function public.upl_auto_rebuild_mark(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan text;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'reason', 'auth'); end if;
  select plan into v_plan from public.upl_profiles where id = v_uid;
  if coalesce(v_plan, 'free') <> 'max' then
    return jsonb_build_object('ok', false, 'reason', 'plan');
  end if;
  update public.upl_saved_sites
    set last_auto_rebuild = now(), updated_at = now()
    where id = p_id and user_id = v_uid;
  return jsonb_build_object('ok', true, 'id', p_id);
end;
$$;

revoke all on function public.upl_plan_for_user(uuid) from public, anon;
revoke all on function public.upl_plan_usage() from public, anon;
revoke all on function public.upl_auto_rebuild_due() from public, anon;
revoke all on function public.upl_auto_rebuild_mark(uuid) from public, anon;
grant execute on function public.upl_plan_usage() to authenticated;
grant execute on function public.upl_auto_rebuild_due() to authenticated;
grant execute on function public.upl_auto_rebuild_mark(uuid) to authenticated;
