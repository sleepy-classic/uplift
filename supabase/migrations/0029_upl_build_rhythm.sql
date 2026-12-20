-- 0029: keep the page rhythm decisions with the build report.
-- Fields: start, surfaces, accent, shape, sequence and the plain-language report.

alter table public.upl_builds
  add column if not exists rhythm jsonb;

comment on column public.upl_builds.rhythm is
  'Page rhythm chosen before the page HTML: two brand surfaces, one accent colour, one shape rule and the plain-language report.';
