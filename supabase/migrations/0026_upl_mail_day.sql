-- Uplift — one day counter for outbound mail.
-- The mail function takes one slot before each send. When the count passes
-- 250, sign-in codes stop before the provider's free daily cap and retry queue.
-- Only the service role (the function) may read or write this table.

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
