-- Uplift 1.38.0 — the wall people come back to.
-- One reaction per person per wall entry. Counts live on the entry row and are
-- changed by a trigger, so the browser can never make a count up.

alter table public.upl_sites
  add column if not exists wall_image text
    check (wall_image is null or (char_length(wall_image) between 1 and 2048 and wall_image ~* '^https?://')),
  add column if not exists reactions_nice integer not null default 0
    check (reactions_nice >= 0),
  add column if not exists reactions_wow integer not null default 0
    check (reactions_wow >= 0),
  add column if not exists reactions_same integer not null default 0
    check (reactions_same >= 0),
  add column if not exists reactions_total integer not null default 0
    check (reactions_total >= 0);

-- Backfill the first real picture from each kept page. No picture is made up.
update public.upl_sites
set wall_image = left(replace(substring(public_html from '<img[^>]+src="(https?://[^" ]+)"'), '&amp;', '&'), 2048)
where wall_image is null
  and public_html is not null
  and substring(public_html from '<img[^>]+src="(https?://[^" ]+)"') ~* '^https?://';

update public.upl_sites
set wall_image = left(replace(substring(public_html from '<img[^>]+src=''([^'']+)'''), '&amp;', '&'), 2048)
where wall_image is null
  and public_html is not null
  and substring(public_html from '<img[^>]+src=''([^'']+)''') ~* '^https?://';

create index if not exists upl_sites_wall_image_idx
  on public.upl_sites (wall_image)
  where wall_image is not null;

create table if not exists public.upl_wall_reactions (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.upl_sites(id) on delete cascade,
  person_id text not null check (person_id ~ '^[a-f0-9]{64}$'),
  kind text not null check (kind in ('nice', 'wow', 'same')),
  created_at timestamptz not null default now(),
  unique (site_id, person_id)
);

create index if not exists upl_wall_reactions_site_idx
  on public.upl_wall_reactions (site_id, kind);
create index if not exists upl_wall_reactions_person_idx
  on public.upl_wall_reactions (person_id, created_at desc);

alter table public.upl_wall_reactions enable row level security;
revoke all on public.upl_wall_reactions from public, anon, authenticated;
grant all on public.upl_wall_reactions to service_role;

comment on table public.upl_wall_reactions is
  'One reaction kind per person per wall entry. Only the service role reads or writes it; counts are kept on upl_sites by a trigger.';

-- Keep all four counters exact after insert, change and delete.
create or replace function public.upl_wall_reaction_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.upl_sites
    set reactions_nice = reactions_nice + (new.kind = 'nice')::integer,
        reactions_wow = reactions_wow + (new.kind = 'wow')::integer,
        reactions_same = reactions_same + (new.kind = 'same')::integer,
        reactions_total = reactions_total + 1
    where id = new.site_id;
    return null;
  end if;

  if tg_op = 'UPDATE' then
    if new.kind is distinct from old.kind then
      update public.upl_sites
      set reactions_nice = greatest(0, reactions_nice
            - (old.kind = 'nice')::integer + (new.kind = 'nice')::integer),
          reactions_wow = greatest(0, reactions_wow
            - (old.kind = 'wow')::integer + (new.kind = 'wow')::integer),
          reactions_same = greatest(0, reactions_same
            - (old.kind = 'same')::integer + (new.kind = 'same')::integer)
      where id = new.site_id;
    end if;
    return null;
  end if;

  if tg_op = 'DELETE' then
    update public.upl_sites
    set reactions_nice = greatest(0, reactions_nice - (old.kind = 'nice')::integer),
        reactions_wow = greatest(0, reactions_wow - (old.kind = 'wow')::integer),
        reactions_same = greatest(0, reactions_same - (old.kind = 'same')::integer),
        reactions_total = greatest(0, reactions_total - 1)
    where id = old.site_id;
    return null;
  end if;

  return null;
end;
$$;

drop trigger if exists upl_wall_reaction_count on public.upl_wall_reactions;
create trigger upl_wall_reaction_count
  after insert or update of kind or delete on public.upl_wall_reactions
  for each row execute function public.upl_wall_reaction_count();

revoke all on function public.upl_wall_reaction_count() from public, anon, authenticated;
