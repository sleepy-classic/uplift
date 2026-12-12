-- Uplift 1.40.0 — real first-paint numbers for the speed chip.
-- Both values are milliseconds measured by the checker. Null means no chip.

alter table public.upl_sites
  add column if not exists first_paint_before integer
    check (first_paint_before is null or first_paint_before > 0),
  add column if not exists first_paint_after integer
    check (first_paint_after is null or first_paint_after > 0);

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
    'wall', (
      select count(*) from public.upl_sites where shown_on_wall = true
    ),
    'published', (
      select count(*) from public.upl_published
      where live = true
        and (expires_at is null or expires_at > now())
    ),
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('date', day, 'checks', checks) order by day)
      from (
        select d::date as day,
          (select count(*) from public.upl_events e
            where e.kind = 'check'
              and e.created_at >= d
              and e.created_at < d + interval '1 day') as checks
        from generate_series(current_date - interval '6 days', current_date, interval '1 day') d
      ) s
    ), '[]'::jsonb),
    'newest', (
      select jsonb_build_object(
        'host', host,
        'title', title,
        'slug', slug,
        'when', created_at
      )
      from public.upl_published
      where live = true
        and (expires_at is null or expires_at > now())
        and host is not null
      order by created_at desc
      limit 1
    ),
    'lastCheck', (
      select jsonb_build_object(
        'host', host,
        'score', score_before,
        'when', created_at
      )
      from public.upl_events
      where kind = 'check'
        and host <> ''
        and score_before is not null
      order by created_at desc
      limit 1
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
        'firstPaintBefore', first_paint_before,
        'firstPaintAfter', first_paint_after,
        'style', style,
        'tookUpgrade', took_upgrade,
        'when', created_at,
        'visits', visits
      ) order by created_at desc)
      from (
        select host, title, score_before, score_after, first_paint_before, first_paint_after, style, took_upgrade, visits, created_at
        from public.upl_sites
        order by created_at desc
        limit 60
      ) s
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.upl_stats_summary() from public, anon, authenticated;
grant execute on function public.upl_stats_summary() to service_role;
