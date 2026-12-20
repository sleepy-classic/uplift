-- 0027: every build keeps its fact report.
-- The report lists each brief fact with its status (kept, missing, changed,
-- broken) plus invented details and whether one repair ran or was skipped.
-- Builds whose brief has no facts leave this column null.

alter table public.upl_builds
  add column if not exists facts jsonb;

comment on column public.upl_builds.facts is
  'Fact report for this build: checked brief facts, invented details, problem counts and repair status. Null when the brief had no facts.';
