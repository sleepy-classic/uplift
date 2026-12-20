-- Uplift database deploy for 2026-12-20.
-- Runs migrations 0026 to 0030 in one transaction, in the order the code needs.
-- Paste this whole file into the Supabase SQL editor once.
-- Every change is guarded, so a second paste is safe.
-- The verify query is after commit so its table is the last result shown.

begin;

-- 0026_upl_mail_day: one day counter for outbound mail.
create table if not exists public.upl_mail_day (
  day date primary key,
  sent integer not null default 0 check (sent >= 0),
  updated_at timestamptz not null default now()
);

alter table public.upl_mail_day enable row level security;
revoke all on public.upl_mail_day from anon, authenticated;
grant select, insert, update on public.upl_mail_day to service_role;

create or replace function public.upl_mail_day_take(p_limit integer default 250)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit integer := greatest(1, coalesce(p_limit, 250));
  v_day date := (now() at time zone 'utc')::date;
  v_count integer;
begin
  delete from public.upl_mail_day where day < v_day - 7;

  insert into public.upl_mail_day as d (day, sent, updated_at)
  values (v_day, 1, now())
  on conflict (day) do update
    set sent = d.sent + 1,
        updated_at = now()
  returning sent into v_count;

  if v_count > v_limit then
    return jsonb_build_object(
      'ok', false,
      'reason', 'daily_limit_near',
      'sent', v_count,
      'limit', v_limit
    );
  end if;

  return jsonb_build_object('ok', true, 'sent', v_count, 'limit', v_limit);
end;
$$;

revoke all on function public.upl_mail_day_take(integer) from public, anon, authenticated;
grant execute on function public.upl_mail_day_take(integer) to service_role;

-- 0027_upl_build_facts: every build keeps its fact report.
alter table public.upl_builds
  add column if not exists facts jsonb;

comment on column public.upl_builds.facts is
  'Fact report for this build: checked brief facts, invented details, problem counts and repair status. Null when the brief had no facts.';

-- 0028_upl_build_legal: keep the legal details a customer enters for the generated site.
alter table public.upl_builds
  add column if not exists legal jsonb;

comment on column public.upl_builds.legal is
  'Legal details for the generated impressum and datenschutz pages: name, street, postcode, city, email and optional vatId.';

-- 0029_upl_build_rhythm: keep the page rhythm decisions with the build report.
alter table public.upl_builds
  add column if not exists rhythm jsonb;

comment on column public.upl_builds.rhythm is
  'Page rhythm chosen before the page HTML: two brand surfaces, one accent colour, one shape rule and the plain-language report.';

-- 0030_upl_build_third_party: store the third-party guard report with the saved build.
alter table public.upl_builds
  add column if not exists third_party jsonb;

commit;

-- Verify: expect five OK lines, one per migration. A missing object shows
-- exactly which table, function or column is absent.

select migration, expected, status
from (
  select
    1 as ord,
    '0026_upl_mail_day' as migration,
    'table public.upl_mail_day and function public.upl_mail_day_take(integer)' as expected,
    case
      when to_regclass('public.upl_mail_day') is not null
       and to_regprocedure('public.upl_mail_day_take(integer)') is not null then 'OK'
      when to_regclass('public.upl_mail_day') is null
       and to_regprocedure('public.upl_mail_day_take(integer)') is null
        then 'MISSING table public.upl_mail_day and function public.upl_mail_day_take(integer)'
      when to_regclass('public.upl_mail_day') is null
        then 'MISSING table public.upl_mail_day'
      else 'MISSING function public.upl_mail_day_take(integer)'
    end as status
  union all
  select
    2,
    '0027_upl_build_facts',
    'column public.upl_builds.facts',
    case
      when exists (
        select 1
        from information_schema.columns
        where table_schema = 'public'
          and table_name = 'upl_builds'
          and column_name = 'facts'
      ) then 'OK'
      else 'MISSING column public.upl_builds.facts'
    end
  union all
  select
    3,
    '0028_upl_build_legal',
    'column public.upl_builds.legal',
    case
      when exists (
        select 1
        from information_schema.columns
        where table_schema = 'public'
          and table_name = 'upl_builds'
          and column_name = 'legal'
      ) then 'OK'
      else 'MISSING column public.upl_builds.legal'
    end
  union all
  select
    4,
    '0029_upl_build_rhythm',
    'column public.upl_builds.rhythm',
    case
      when exists (
        select 1
        from information_schema.columns
        where table_schema = 'public'
          and table_name = 'upl_builds'
          and column_name = 'rhythm'
      ) then 'OK'
      else 'MISSING column public.upl_builds.rhythm'
    end
  union all
  select
    5,
    '0030_upl_build_third_party',
    'column public.upl_builds.third_party',
    case
      when exists (
        select 1
        from information_schema.columns
        where table_schema = 'public'
          and table_name = 'upl_builds'
          and column_name = 'third_party'
      ) then 'OK'
      else 'MISSING column public.upl_builds.third_party'
    end
) as checks
order by ord;
