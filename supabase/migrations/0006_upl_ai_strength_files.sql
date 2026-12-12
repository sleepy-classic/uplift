-- Uplift — weighted AI usage and the hourly attachment limit.
-- Max answers count as three requests. File handling is stateless; only a
-- SHA-256 IP hash is stored for the limit, never the file or its name.

alter table public.upl_assistant_usage
  drop constraint if exists upl_assistant_scope;

alter table public.upl_assistant_usage
  add constraint upl_assistant_scope
  check (scope in ('ip_hour', 'global_day', 'file_ip_hour'));

create or replace function public.upl_assistant_hit(
  p_subject text,
  p_weight integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hour timestamptz := date_trunc('hour', now());
  v_day timestamptz := date_trunc('day', now());
  v_weight integer := greatest(1, least(3, coalesce(p_weight, 1)));
  v_ip_count integer := 0;
  v_global_count integer := 0;
  v_retry integer;
begin
  if p_subject is null or p_subject !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'input');
  end if;

  perform pg_advisory_xact_lock(hashtext('upl-assistant'));
  delete from public.upl_assistant_usage where bucket < v_day - interval '2 days';

  select coalesce(max(count), 0) into v_ip_count
    from public.upl_assistant_usage
    where scope = 'ip_hour' and bucket = v_hour and subject = p_subject;

  select coalesce(max(count), 0) into v_global_count
    from public.upl_assistant_usage
    where scope = 'global_day' and bucket = v_day and subject = 'all';

  if v_ip_count + v_weight > 20 then
    v_retry := greatest(1, extract(epoch from (v_hour + interval '1 hour') - now())::integer);
    return jsonb_build_object('ok', false, 'reason', 'ip', 'retryAfter', v_retry);
  end if;

  if v_global_count + v_weight > 300 then
    v_retry := greatest(1, extract(epoch from (v_day + interval '1 day') - now())::integer);
    return jsonb_build_object('ok', false, 'reason', 'global', 'retryAfter', v_retry);
  end if;

  insert into public.upl_assistant_usage (scope, bucket, subject, count)
    values ('ip_hour', v_hour, p_subject, v_weight)
    on conflict (scope, bucket, subject) do update set count = public.upl_assistant_usage.count + v_weight;

  insert into public.upl_assistant_usage (scope, bucket, subject, count)
    values ('global_day', v_day, 'all', v_weight)
    on conflict (scope, bucket, subject) do update set count = public.upl_assistant_usage.count + v_weight;

  return jsonb_build_object(
    'ok', true,
    'ip', v_ip_count + v_weight,
    'global', v_global_count + v_weight,
    'retryAfter', 0
  );
end;
$$;

revoke all on function public.upl_assistant_hit(text, integer) from public, anon, authenticated;
grant execute on function public.upl_assistant_hit(text, integer) to service_role;

create or replace function public.upl_attachment_hit(p_subject text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hour timestamptz := date_trunc('hour', now());
  v_count integer := 0;
  v_retry integer;
begin
  if p_subject is null or p_subject !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'input');
  end if;

  perform pg_advisory_xact_lock(hashtext('upl-attachments'));
  delete from public.upl_assistant_usage where bucket < v_hour - interval '2 hours';

  select coalesce(max(count), 0) into v_count
    from public.upl_assistant_usage
    where scope = 'file_ip_hour' and bucket = v_hour and subject = p_subject;

  if v_count >= 20 then
    v_retry := greatest(1, extract(epoch from (v_hour + interval '1 hour') - now())::integer);
    return jsonb_build_object('ok', false, 'reason', 'file', 'retryAfter', v_retry);
  end if;

  insert into public.upl_assistant_usage (scope, bucket, subject, count)
    values ('file_ip_hour', v_hour, p_subject, 1)
    on conflict (scope, bucket, subject) do update set count = public.upl_assistant_usage.count + 1;

  return jsonb_build_object('ok', true, 'files', v_count + 1, 'retryAfter', 0);
end;
$$;

revoke all on function public.upl_attachment_hit(text) from public, anon, authenticated;
grant execute on function public.upl_attachment_hit(text) to service_role;

comment on function public.upl_assistant_hit(text, integer) is
  'Atomically checks and increments weighted assistant limits: 20/hour per hashed IP, 300/day total. Max weight is 3.';
comment on function public.upl_attachment_hit(text) is
  'Checks and increments the attachment limit: 20 files/hour per hashed IP. No file is stored.';
