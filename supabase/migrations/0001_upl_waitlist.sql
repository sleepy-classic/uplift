-- Uplift — waitlist table. Insert only. No reads from the browser, ever.
create table if not exists public.upl_waitlist (
  email text primary key,
  source text not null default 'landing',
  created_at timestamptz not null default now(),
  constraint upl_waitlist_email_shape check (
    email = lower(email)
    and length(email) between 6 and 254
    and email ~* '^[^@\s]+@[^@\s]+\.[a-z]{2,}$'
  ),
  constraint upl_waitlist_source_shape check (length(source) between 1 and 40)
);

alter table public.upl_waitlist enable row level security;

-- One policy: insert. No select, no update, no delete.
drop policy if exists "upl_waitlist_insert_only" on public.upl_waitlist;
create policy "upl_waitlist_insert_only"
  on public.upl_waitlist
  for insert
  to anon, authenticated
  with check (true);

-- The edge function writes with the service role, so it is not limited by RLS.
revoke all on public.upl_waitlist from anon, authenticated;
grant insert on public.upl_waitlist to anon, authenticated;
grant all on public.upl_waitlist to service_role;

comment on table public.upl_waitlist is 'Uplift waitlist. Insert only. Duplicate emails are ignored, never an error.';
