# Uplift

Paste your site. Get a better one.

Uplift reads a public web page, shows a rule-based audit with a score out of 100,
and rebuilds the page: same words, new design, one self-contained HTML file you
can look at, copy and download. Free while it is in beta.

## Live

- Freebuff Site: https://uplift-nro00c.freebuff.site
- GitHub: https://github.com/sleepy-classic/uplift (public, site in `docs/`)

Version 1.4.0.

## What is here

```
docs/                        the static site (no build step)
  index.html                 landing page
  result.html                audit result screen (#u=<address> keeps the result on reload)
  assets/css/                tokens, landing, result
  assets/js/                 config, ui, slider, landing, result
  lib/upgrade.js             the upgrade client: POSTs to upl-upgrade, returns the new page
  demo/                      the sample bakery site, before and after
  sw.js                      service worker, versioned cache, skipWaiting, clientsClaim
supabase/functions/upl-analyze/   HTML fetch + rules (index.ts is generated)
supabase/functions/upl-upgrade/   rebuilds the page: model if a key is set, rules if not (index.ts is generated)
supabase/functions/upl-waitlist/  email capture (service role, insert only)
supabase/migrations/0001_upl_waitlist.sql
shared/                      audit rules and URL guard (one source, used by tests and the function)
tests/                       node:test: audit rules, URL guard, asset versions, secrets
scripts/bundle-functions.mjs inlines shared/*.js into the deployed function
```

## Run it

```bash
python3 -m http.server 3000 --directory docs   # site
node --test tests/*.test.mjs                   # rules and checks
npm run bundle                                 # rebuild both function index.ts files
```

No install step and no dependencies. The site has no build step.

## Deploy the functions

The three functions are deployed already (project `lwxtgbleoysggleccprd`).
After any change to `shared/`:

```bash
npm run bundle
npx supabase functions deploy upl-analyze --project-ref lwxtgbleoysggleccprd --no-verify-jwt
npx supabase functions deploy upl-upgrade --project-ref lwxtgbleoysggleccprd --no-verify-jwt
npx supabase functions deploy upl-waitlist --project-ref lwxtgbleoysggleccprd --no-verify-jwt
```

Both open functions must run with JWT verification off.

## The upgrade engine

`upl-upgrade` builds a new page from the HTML of the audited page. If
`GEMINI_API_KEY` (or `OPENAI_API_KEY`) is in the Supabase secrets, the model
rewrites the copy only; the HTML, CSS and every audit fix come from
`shared/upgrade.js`. If there is no key, or the model fails or runs past 20
seconds, the same function builds the page with rules. The response says which
path ran (`engine`: `model` or `rules`). The key is never in the browser or in
the repo.

Both functions must run with **JWT verification off**: the browser calls them
without a key. A redeploy from the dashboard turns verification back on, so set
it off again. No key is ever in the browser.

The database table `public.upl_waitlist` has row-level security with one policy:
insert only. The function writes with the service role from the Supabase runtime.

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

Change the version in `docs/assets/js/config.js`, `docs/sw.js`, every `?v=`
in the HTML and the module imports, and run the tests. `tests/assets.test.mjs`
fails when a local asset has no `?v=` or when the service worker version drifts.
