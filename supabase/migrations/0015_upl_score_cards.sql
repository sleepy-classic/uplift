-- Uplift 1.22.0 — score cards.
-- One PNG per site and card version, rendered once by upl-card and kept here.
-- The score columns stay on the wall row: the card never reads a score from
-- the browser.

alter table public.upl_sites
  add column if not exists fixes jsonb
    check (fixes is null or jsonb_typeof(fixes) = 'array');

create table if not exists public.upl_cards (
  key text primary key check (char_length(key) between 1 and 320),
  host text not null check (char_length(host) between 1 and 253),
  png text not null,
  bytes integer not null check (bytes > 0),
  created_at timestamptz not null default now()
);

create index if not exists upl_cards_created_idx on public.upl_cards (created_at desc);

alter table public.upl_cards enable row level security;
revoke all on public.upl_cards from public, anon, authenticated;
grant all on public.upl_cards to service_role;

comment on table public.upl_cards is
  'Rendered 1200x630 score cards, base64 PNG. upl-card reads and writes this table with the service role only.';
