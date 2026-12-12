-- Uplift — a short note from the support assistant's human follow-up.
-- The email row stays the same; the note is read only by the owner.
alter table public.upl_waitlist
  add column if not exists note text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.upl_waitlist'::regclass
      and conname = 'upl_waitlist_note_shape'
  ) then
    alter table public.upl_waitlist
      add constraint upl_waitlist_note_shape
      check (note is null or length(note) <= 500);
  end if;
end $$;

comment on column public.upl_waitlist.note is
  'Optional note from the support assistant. Never exposed by the public insert path.';
