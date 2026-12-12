-- Uplift — real limits for the AI assistant. No IP address is stored, only a
-- SHA-256 hash. The function takes one transaction lock so two requests cannot
-- race past the limits.
create table if not exists public.upl_assistant_usage (
  scope text not null,
  bucket timestamptz not null,
  subject text not null,
  count integer not null default 0,
  primary key (scope, bucket, subject),
  constraint upl_assistant_scope check (scope in ('ip_hour', 'global_day')),
  constraint upl_assistant_count check (count >= 0),
  constraint upl_assistant_subject check (subject = 'all' or subject ~ '^[0-9a-f]{64}$')
);

create index if not exists upl_assistant_usage_bucket_idx
  on public.upl_assistant_usage (bucket);

alter table public.upl_assistant_usage enable row level security;
revoke all on table public.upl_assistant_usage from anon, authenticated;
grant all on table public.upl_assistant_usage to service_role;

create or replace function public.upl_assistant_hit(p_subject text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hour timestamptz := date_trunc('hour', now());
  v_day timestamptz := date_trunc('day', now());
  v_ip_count integer := 0;
  v_global_count integer := 0;
  v_retry integer;
begin
  if p_subject is null or p_subject !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'input');
  end if;

  -- One short lock serialises the counter. The limit is 300/day, so this is cheap.
  perform pg_advisory_xact_lock(hashtext('upl-assistant'));
  delete from public.upl_assistant_usage where bucket < v_day - interval '2 days';

  select coalesce(max(count), 0) into v_ip_count
    from public.upl_assistant_usage
    where scope = 'ip_hour' and bucket = v_hour and subject = p_subject;

  select coalesce(max(count), 0) into v_global_count
    from public.upl_assistant_usage
    where scope = 'global_day' and bucket = v_day and subject = 'all';

  if v_ip_count >= 20 then
    v_retry := greatest(1, extract(epoch from (v_hour + interval '1 hour') - now())::integer);
    return jsonb_build_object('ok', false, 'reason', 'ip', 'retryAfter', v_retry);
  end if;

  if v_global_count >= 300 then
    v_retry := greatest(1, extract(epoch from (v_day + interval '1 day') - now())::integer);
    return jsonb_build_object('ok', false, 'reason', 'global', 'retryAfter', v_retry);
  end if;

  insert into public.upl_assistant_usage (scope, bucket, subject, count)
    values ('ip_hour', v_hour, p_subject, 1)
    on conflict (scope, bucket, subject) do update set count = public.upl_assistant_usage.count + 1;

  insert into public.upl_assistant_usage (scope, bucket, subject, count)
    values ('global_day', v_day, 'all', 1)
    on conflict (scope, bucket, subject) do update set count = public.upl_assistant_usage.count + 1;

  return jsonb_build_object(
    'ok', true,
    'ip', v_ip_count + 1,
    'global', v_global_count + 1,
    'retryAfter', 0
  );
end;
$$;

revoke all on function public.upl_assistant_hit(text) from public, anon, authenticated;
grant execute on function public.upl_assistant_hit(text) to service_role;

comment on table public.upl_assistant_usage is
  'Uplift assistant limits. Service role only. Subjects are SHA-256 IP hashes, never raw addresses.';
comment on function public.upl_assistant_hit(text) is
  'Atomically checks and increments the assistant limits: 20/hour per hashed IP, 300/day total.';
