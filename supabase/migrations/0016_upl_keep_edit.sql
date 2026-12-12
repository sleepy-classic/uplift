-- Uplift 1.38.0 — a free kept page and its private edit key.
-- The key is never stored: only its SHA-256 hash. A kept page has no owner and
-- no expiry. The edit column holds the current headline, short line and the
-- three colours, so the private page can open with the right values.

alter table public.upl_published
  add column if not exists edit_key_hash text
    check (edit_key_hash is null or edit_key_hash ~ '^[a-f0-9]{64}$');

alter table public.upl_published
  add column if not exists edit jsonb
    check (edit is null or jsonb_typeof(edit) = 'object');

create index if not exists upl_published_edit_key_idx
  on public.upl_published (edit_key_hash)
  where edit_key_hash is not null;

comment on column public.upl_published.edit_key_hash is
  'SHA-256 of the private edit key. The key itself stays on the person''s device.';

comment on column public.upl_published.edit is
  'The editable words and colours of a kept page: headline, line and three colours.';
