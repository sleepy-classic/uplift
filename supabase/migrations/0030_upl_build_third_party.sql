-- Piece 84: store the third-party guard report with the saved build.
alter table public.upl_builds add column if not exists third_party jsonb;
