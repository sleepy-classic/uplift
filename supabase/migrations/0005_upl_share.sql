-- Uplift — temporary public pages for "Open the full site".
-- One short id, one generated HTML file, one expiry. No raw IP address is
-- stored; only a SHA-256 hash, and only for the per-IP write limit.
create table if not exists public.upl_shared_pages (
  id text primary key,
  html text not null,
  ip_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  constraint upl_shared_id_shape check (id ~ '^[a-z0-9]{10}$'),
  constraint upl_shared_ip_shape check (ip_hash ~ '^[0-9a-f]{64}$'),
  constraint upl_shared_html_size check (octet_length(html) <= 200000)
);

create index if not exists upl_shared_pages_created_idx
  on public.upl_shared_pages (created_at);
create index if not exists upl_shared_pages_expiry_idx
  on public.upl_shared_pages (expires_at);
create index if not exists upl_shared_pages_ip_idx
  on public.upl_shared_pages (ip_hash, created_at);

alter table public.upl_shared_pages enable row level security;
revoke all on table public.upl_shared_pages from anon, authenticated;
grant all on table public.upl_shared_pages to service_role;

create or replace function public.upl_share_create(
  p_id text,
  p_html text,
  p_ip_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
  v_expires timestamptz := now() + interval '24 hours';
begin
  if p_id is null or p_id !~ '^[a-z0-9]{10}$' then
    return jsonb_build_object('ok', false, 'reason', 'input');
  end if;
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'input');
  end if;
  if p_html is null or octet_length(p_html) > 200000 then
    return jsonb_build_object('ok', false, 'reason', 'size');
  end if;

  -- One short lock makes the limit real when two tabs submit at once.
  perform pg_advisory_xact_lock(hashtext('upl-share'));
  delete from public.upl_shared_pages where expires_at <= now();

  select count(*) into v_count
    from public.upl_shared_pages
    where ip_hash = p_ip_hash and created_at > now() - interval '1 hour';

  if v_count >= 10 then
    return jsonb_build_object('ok', false, 'reason', 'ip', 'retryAfter', 3600);
  end if;

  insert into public.upl_shared_pages (id, html, ip_hash, expires_at)
    values (p_id, p_html, p_ip_hash, v_expires);

  return jsonb_build_object('ok', true, 'expiresAt', v_expires);
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'reason', 'input');
end;
$$;

revoke all on function public.upl_share_create(text, text, text) from public, anon, authenticated;
grant execute on function public.upl_share_create(text, text, text) to service_role;

comment on table public.upl_shared_pages is
  'Temporary public copies made by the result page. Service role only; expires after 24 hours.';
comment on function public.upl_share_create(text, text, text) is
  'Stores one generated page, enforces the 200 KB cap and the 10/hour per-IP write limit.';
