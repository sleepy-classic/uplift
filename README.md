# Uplift

Paste your site. Get a better one.

**No ads on this site.**

Uplift reads a public web page, shows a rule-based audit with a score out of 100,
and rebuilds the page: same words, new design, one self-contained HTML file you
can look at, copy and download. Free while it is in beta.

## Live

- Freebuff Site: https://uplift-nro00c.freebuff.site
- GitHub: https://github.com/sleepy-classic/uplift (public, site in `docs/`)

Version 1.17.0. Optional accounts, public numbers, the wall and the owner console,
plus published sites at `/s/<slug>`, share cards, QR codes, Discord account links
and an installable PWA.

## What is here

```
docs/                        the static site (no build step)
  index.html                 landing page
  result.html                audit result screen (#u=<address> keeps the result on reload)
  account.html               /account: optional sign-in, saved sites, upgrades, downloads, referrals, settings
  wall.html                  /wall: real upgraded pages, filters, best-first sort
  owner.html                 /owner: the private console (key in, signed cookie)
  offline.html               /offline: the no-network page with the last check
  manifest.webmanifest       installable app manifest, maskable icons at 192, 512 and 1024
  assets/css/                tokens, landing, result, account, wall, owner, publish
  assets/js/                 config, ui, slider, landing, result, auth, stats, settings, account, wall, owner, publish, install
  lib/upgrade.js             the upgrade client: POSTs to upl-upgrade, returns the new page
  demo/                      the sample bakery site, before and after
  sw.js                      service worker, versioned cache, skipWaiting, clientsClaim
supabase/functions/upl-analyze/   HTML fetch + rules (index.ts is generated)
supabase/functions/upl-upgrade/   rebuilds the page: model if a key is set, rules if not (index.ts is generated)
supabase/functions/upl-assistant/ the AI chat and attachments
supabase/functions/upl-waitlist/  email capture (service role, insert only)
supabase/functions/upl-share/     temporary shared HTML
supabase/functions/upl-stats/     public GET numbers + one POST event (index.ts is generated)
supabase/functions/upl-config/    public, safe settings for every page
supabase/functions/upl-wall/      public wall list, shown rows only
supabase/functions/upl-owner/     private console API (signed bearer token), published tab
supabase/functions/upl-publish/   public publish, serve, share and offline API
supabase/migrations/0007_upl_accounts_stats.sql  profiles, saved work, events, wall, RLS, RPCs
supabase/migrations/0008_upl_owner_console.sql  wall switches, event detail, waitlist host, settings
supabase/migrations/0010_upl_published.sql      published sites, owner RLS, capped view RPC
shared/publish.js            slug rules, publish, serve, sitemap, robots, share lines
shared/png.js                QR and 1200x630 share card PNGs, app icons
shared/qr.js                 vendored MIT QR encoder
shared/stats.js              exact aggregate shape, 60 second cache, hashed IP, wall rows
shared/settings.js           four public settings, defaults, 15 second cache
shared/wall.js               shown rows, featured first, no email or HTML
shared/owner.js              owner token, guard, dashboard, wall, waitlist, inbox, settings
shared/                      audit rules and URL guard (one source, used by tests and the function)
tests/                       node:test: audit rules, accounts, RLS surface, stats, assets, secrets
scripts/bundle-functions.mjs inlines shared/*.js into the deployed function
```

## Accounts (optional)

The checker does not need an account. Signing in only saves work. Supabase Auth
handles email and password, magic links and optional GitHub. The browser uses
the publishable key; the service role key stays in the function runtime.

- `/account` is served from `account.html`.
- Saved sites use the free-plan limit in `upl_settings` (ten today); each check appends to a
  twelve-point history for the sparkline.
- Every table has RLS and an own-row policy. The user id comes from the verified
  JWT, never from a request body.
- `upl_delete_me()` removes the Auth user and cascades the saved rows.
- `upl_saved_sites`, `upl_upgrades`, `upl_downloads`, `upl_referrals` are read
  only through the signed-in session.
- Email notice switches are stored per kind. They do not send mail by
themselves; an owner-side mail job is still needed for delivery.

### Owner setup for Auth

1. Set the Supabase Auth Site URL to `https://uplift-nro00c.freebuff.site`.
2. Add `/account` (production and preview) to the redirect allowlist.
3. Email/password signups are confirmed at once, so a new account is usable
   without mail. Magic links use the built-in mailer; for reliable delivery,
   connect SMTP in Supabase Auth and set a real sender.
4. GitHub is shown in the UI only when `/auth/v1/settings` reports it enabled.
   If you want it, paste the GitHub client id and secret in Supabase Auth,
   enable the provider, and add this callback to the GitHub OAuth app:
   `https://lwxtgbleoysggleccprd.supabase.co/auth/v1/callback`.
   The app redirect after sign-in is the allowlisted `/account`.

## Numbers and the wall

`GET /functions/v1/upl-stats` returns exactly the shape the Discord bot reads:
visitors today/week/total, checks, upgrades, shares, downloads, waitlist,
average scores, `updatedAt` and up to 60 sites. It is cached for 60 seconds and
allows only the site origins. It never returns an email or an IP.

`POST /functions/v1/upl-stats` records one event: `page_view`, `check`,
`upgrade_shown`, `upgrade_shared`, `waitlist` or `download`. The raw IP is
hashed with SHA-256 before the daily cap check; only the hash stays in
`upl_events`. Upgrades also insert a `upl_sites` row with the public HTML so a
wall card can open `/upgrade/<host>`. A share visit through `worker/index.js`
counts once per 30 minute session cookie.

`/wall` is served from `wall.html` and reads `GET /functions/v1/upl-wall`. Cards
are featured first, then newest; three per row on desktop and one on a phone.
Style and industry are read from the row. `best first` sorts by the after score.
The owner wall switch takes a card off the public wall at once; the wall response
is never cached.

`GET /functions/v1/upl-config` returns the four settings every page uses: price
line, free-plan site limit, daily check cap and wall headline. The defaults are
today's values when the `upl_settings` row is missing.

## Owner console

`/owner` is private. Enter the `OWNER_KEY` project secret; the Worker checks it
through `upl-owner`, then sets a signed, HttpOnly, Secure, SameSite=Lax session
cookie for 12 hours. No email is needed. A wrong key waits one second. Ten wrong
tries lock that hashed address for ten minutes. Every console API route is closed
without the cookie, and the Worker forwards the token as a Bearer header.

The console has seven rooms: numbers from the live `upl-stats` function with two
30-day gold charts from `upl_events`; wall switches, featured stars and title or
industry edits; live published addresses; Discord links with a count and one-click
unlink; the waitlist with search, copy-all, iPhone-friendly CSV and a contacted
mark; the last 200 events with kind/day filters, hide-from-wall and
open-shared-page buttons; and settings for the price line, site limit, daily cap
and wall headline. Charts refresh every 60 seconds. The numbers also render in
the `/owner` HTML for JavaScript-off reading when the cookie is present.

The migration `0008_upl_owner_console.sql` must run before these functions.
`upl_owner_guard` stores only SHA-256 hashes of addresses, never raw IPs. Never
put `OWNER_KEY` in a file or a browser.

## Run it

```bash
python3 -m http.server 3000 --directory docs   # site
node --test tests/*.test.mjs                   # rules and checks
npm run bundle                                 # rebuild the generated function index.ts files
```

No install step and no dependencies. The site has no build step.

## After a deploy

Run the live check against the public address:

```bash
tools/check-uplift-live.sh https://uplift-nro00c.freebuff.site
```

It creates one real test site on the live site each time it runs.

## Deploy the functions

The functions are deployed already (project `lwxtgbleoysggleccprd`).
After any change to `shared/`:

```bash
npm run bundle
npx supabase functions deploy upl-analyze --project-ref lwxtgbleoysggleccprd --no-verify-jwt
npx supabase functions deploy upl-upgrade --project-ref lwxtgbleoysggleccprd --no-verify-jwt
npx supabase functions deploy upl-upgrade-job --project-ref lwxtgbleoysggleccprd --no-verify-jwt
npx supabase functions deploy upl-assistant --project-ref lwxtgbleoysggleccprd --no-verify-jwt
npx supabase functions deploy upl-waitlist --project-ref lwxtgbleoysggleccprd --no-verify-jwt
npx supabase functions deploy upl-share --project-ref lwxtgbleoysggleccprd --no-verify-jwt
npx supabase functions deploy upl-stats --project-ref lwxtgbleoysggleccprd --no-verify-jwt
npx supabase functions deploy upl-config --project-ref lwxtgbleoysggleccprd --no-verify-jwt
npx supabase functions deploy upl-wall --project-ref lwxtgbleoysggleccprd --no-verify-jwt
npx supabase functions deploy upl-owner --project-ref lwxtgbleoysggleccprd --no-verify-jwt
npx supabase functions deploy upl-build --project-ref lwxtgbleoysggleccprd --no-verify-jwt
npx supabase functions deploy upl-publish --project-ref lwxtgbleoysggleccprd --no-verify-jwt
npx supabase functions deploy upl-link --project-ref lwxtgbleoysggleccprd --no-verify-jwt
```

**Gemini key tier:** If `GEMINI_API_KEY` is ever moved to a free-tier Google Cloud project, either change the privacy page first or stop sending customer briefs through it, because the free tier may use prompts to improve Google's products.

For tonight's deploy, paste `supabase/deploy-2026-12-20.sql` into the Supabase SQL editor, read the five `OK` lines from the verify block, then redeploy the six functions (`upl-upgrade`, `upl-build`, `upl-publish`, `upl-analyze`, `upl-assistant`, `upl-mail`), and only then deploy the site.

Apply `supabase/migrations/0010_upl_published.sql` before `upl-publish` and
`0011_upl_links.sql` before `upl-link` or the account Discord card.

### Keep the Free project awake

A Supabase Free project pauses after 7 days without activity. Send one small
health GET per day from outside the browser. The route returns `200` with
`{"ok":true,"version":"1.51.0"}` and reads no database row.

Run the script from any outside scheduler, or call the same URL with curl:

```bash
node scripts/keep-alive.mjs
curl -fsS "https://lwxtgbleoysggleccprd.supabase.co/functions/v1/upl-build?action=health"
```

Daily cron line at 06:00 UTC:

```cron
0 6 * * * cd /path/to/uplift && /usr/bin/node scripts/keep-alive.mjs >> /tmp/uplift-keep-alive.log 2>&1
```

The same call can be scheduled in Supabase. In the SQL editor, run this once
(it needs the `pg_cron` and `pg_net` extensions):

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'uplift-keep-alive',
  '0 6 * * *',
  $$
  select net.http_get(
    url := 'https://lwxtgbleoysggleccprd.supabase.co/functions/v1/upl-build?action=health',
    headers := '{"accept":"application/json"}'::jsonb,
    timeout_milliseconds := 10000
  );
  $$
);
```

Check it with `select jobname, schedule, active from cron.job where jobname =
'uplift-keep-alive';`. Remove it with `select
cron.unschedule('uplift-keep-alive');`. Nothing in the browser schedules this.

### Discord links

The bot calls `upl-link` with the `x-upl-bot-key` header. The value must equal the
`UPL_BOT_KEY` project secret; the key is never read from a query string. Actions
are `exchange`, `me` and `unlink`, all POST JSON. Codes are six digits, hashed in
`upl_links`, valid for ten minutes and usable once. The payload holds only the
linked account's name, creation date, sites, builds and score counts. Both link
tables have RLS on, no browser grants and service-role access only. Set
`UPL_BOT_KEY` in Supabase function secrets; do not put it in the repo. The
Worker serves published files at `/s/<slug>` and proxies the same-origin
`/publish/api` door. `view` calls increment `upl_published.views` and insert a
capped `page_view` event with the address as `host`.

Every public function must run with JWT verification off. `upl-stats` must too.

## The upgrade engine

`upl-upgrade` builds a new page from the HTML of the audited page. If
`GEMINI_API_KEY` (or `OPENAI_API_KEY`) is in the Supabase secrets, the model
rewrites the copy only; the HTML, CSS and every audit fix come from
`shared/upgrade.js`. If there is no key, or the model fails or runs past 20
seconds, the same function builds the page with rules. The response says which
path ran (`engine`: `model` or `rules`). The key is never in the browser or in
the repo.

The public functions must run with **JWT verification off**: the browser calls
them without a key. A redeploy from the dashboard turns verification back on,
so set it off again. No key is ever in the browser.

The database table `public.upl_waitlist` has row-level security with one policy:
insert only. The function writes with the service role from the Supabase runtime.
The account tables add own-row policies; `upl_events` and the service helpers are
service-role only. Apply `0007_upl_accounts_stats.sql` before deploying
`upl-stats` or the account page.

## GitHub Pages

The repository keeps the site in `docs/` and has a Pages workflow
(`.github/workflows/pages.yml`). Pages must be switched on once, by the owner:
Settings → Pages → Build and deployment → Source: **GitHub Actions**. After that
the workflow deploys on every push to `main`, and the site is at
https://sleepy-classic.github.io/uplift/.

If you prefer a branch instead: Settings → Pages → Source: Deploy from a branch →
`main` / `docs`, and delete the workflow. All asset paths are relative, so the
site works at `username.github.io/repo/` either way.

## Bump the version

Set `version` in `package.json`; that is the one source the server health answer
reads through `shared/version.js`. Set the same version in
`docs/assets/js/config.js`, `docs/sw.js`, every `?v=` in the HTML and module
imports, and every footer mark, then run the tests. `tests/asset-version.test.mjs`
fails when the health answer, footer, config, service worker or asset tokens drift.
