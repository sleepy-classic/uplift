-- 0013: every build keeps its own look.
-- The design layer picks colours, faces, layout, radius, border, section order
-- and motion from the build input plus a salt. The full pick is stored here so
-- a published site always renders the same, and the last 20 keys can be read
-- to stop a repeated combination.

alter table public.upl_builds
  add column if not exists design jsonb;

comment on column public.upl_builds.design is
  'The look picked for this build: palette, faces, layout, radius, border, order, motion and combination key.';

create index if not exists upl_builds_design_key_idx
  on public.upl_builds ((design->>'key'));
