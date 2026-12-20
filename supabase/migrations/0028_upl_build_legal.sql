-- 0028: keep the legal details a customer enters for the generated site.
-- Fields: name, street, postcode, city, email and optional vatId. Null when
-- the customer gave none and the brief had no prefilled legal fact.

alter table public.upl_builds
  add column if not exists legal jsonb;

comment on column public.upl_builds.legal is
  'Legal details for the generated impressum and datenschutz pages: name, street, postcode, city, email and optional vatId.';
