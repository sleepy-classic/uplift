-- Uplift 1.21.0 — Best of the week.
-- A wall row can point at the published copy of the same host. The public view
-- exposes only the columns the static /best page needs, and only for real
-- upgrades from the last seven days. No personal data leaves this view.

alter table public.upl_published
  add column if not exists host text
    check (host is null or host ~ '^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?$');

alter table public.upl_sites
  add column if not exists slug text
    check (slug is null or slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$');

create index if not exists upl_sites_slug_idx on public.upl_sites (slug);

-- Called by upl-publish after a site is saved. The newest wall row for the
-- same host gets the address, so /best can link the live page and the copy.
create or replace function public.upl_link_published(p_host text, p_slug text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_host is null or p_host !~ '^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?$' then
    return;
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$' then
    return;
  end if;
  update public.upl_sites
  set slug = p_slug
  where id = (
    select id from public.upl_sites
    where host = p_host
    order by created_at desc limit 1
  );
end;
$$;

revoke all on function public.upl_link_published(text, text) from public, anon, authenticated;
grant execute on function public.upl_link_published(text, text) to service_role;

-- Public read model for the static build. Only real upgrades with a published
-- copy, only the last seven days, only the columns the page shows.
create or replace view public.upl_best_week as
select
  host,
  slug,
  score_before,
  score_after,
  style,
  visits,
  created_at
from public.upl_sites
where took_upgrade = true
  and slug is not null
  and created_at >= now() - interval '7 days';

revoke all on public.upl_best_week from public, anon, authenticated;
grant select on public.upl_best_week to anon, authenticated;

comment on view public.upl_best_week is
  'The last seven days of real upgrades that have a published copy. Read by scripts/build-best.mjs.';
