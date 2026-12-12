-- Uplift 1.19.0 — one free published site per account.
-- The reward is counted here, never in the browser. A row is granted when an
-- account is made. The first new published site uses it; later sites need the
-- paid plan. The row keeps the email hash so a deleted and re-made account with
-- the same address does not get a second free site.

create table if not exists public.upl_free_sites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid unique references auth.users(id) on delete set null,
  email_hash text unique check (email_hash is null or email_hash ~ '^[a-f0-9]{32}$'),
  granted_at timestamptz not null default now(),
  used_at timestamptz,
  site_id uuid references public.upl_published(id) on delete set null,
  site_slug text check (site_slug is null or char_length(site_slug) <= 40)
);

create index if not exists upl_free_sites_owner_idx on public.upl_free_sites (owner_id);

alter table public.upl_free_sites enable row level security;

drop policy if exists "free sites read own" on public.upl_free_sites;
create policy "free sites read own" on public.upl_free_sites
  for select using (owner_id is not null and owner_id = auth.uid());

revoke all on public.upl_free_sites from anon, authenticated;
grant select on public.upl_free_sites to authenticated;
grant all on public.upl_free_sites to service_role;

comment on table public.upl_free_sites is
  'One free published site per account. Granted at sign-up, marked used by upl-publish on the first new site. Service role writes; owners read their own row.';

-- Grant on sign-up. The email hash is the match key: a deleted account that
-- signs up again with the same address gets the same row back, used or not.
create or replace function public.upl_free_site_grant()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text := md5(lower(coalesce(new.email, '')));
begin
  if v_hash = md5('') then return new; end if;
  insert into public.upl_free_sites (owner_id, email_hash)
  values (new.id, v_hash)
  on conflict (email_hash) do update
    set owner_id = excluded.owner_id
    where public.upl_free_sites.owner_id is null;
  return new;
end;
$$;

drop trigger if exists upl_free_site_grant on auth.users;
create trigger upl_free_site_grant
  after insert on auth.users
  for each row execute function public.upl_free_site_grant();

-- Existing accounts get the same offer once.
insert into public.upl_free_sites (owner_id, email_hash)
select u.id, md5(lower(u.email))
from auth.users u
where u.email is not null and u.email <> ''
on conflict do nothing;

-- An account that already published a site has used its free site.
update public.upl_free_sites f
set used_at = coalesce(f.used_at, p.first_at),
    site_id = p.id,
    site_slug = p.slug
from (
  select distinct on (owner_id) owner_id, id, slug, created_at as first_at
  from public.upl_published
  where owner_id is not null
  order by owner_id, created_at asc
) p
where f.owner_id = p.owner_id and f.used_at is null;
