// Uplift — accounts are optional and private. These checks pin the surface,
// the row level security, the one-confirm delete and the wall's filter shape.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

test("the account page offers password, magic link and a hidden conditional GitHub", async () => {
  const html = await read("docs/account.html");
  const js = await read("docs/assets/js/account.js");
  assert.match(html, /id="account-email"/);
  assert.match(html, /id="account-password"/);
  assert.match(html, /data-magic/);
  assert.match(html, /data-github hidden/);
  assert.match(js, /authSettings\(\)/);
  assert.match(js, /state\.github/);
  assert.match(js, /sendMagicLink/);
  assert.match(js, /signInGithub/);
  assert.match(js, /captureHashSession/);
});

test("saved sites, upgrades, downloads, referrals and settings are all on the page", async () => {
  const html = await read("docs/account.html");
  const js = await read("docs/assets/js/account.js");
  for (const attr of [
    "data-sites",
    "data-upgrades",
    "data-downloads",
    "data-referral-code",
    "data-referral-count",
    "data-notice=\"checks\"",
    "data-export",
    "data-delete-account",
    "data-avatar-initials",
  ]) {
    assert.ok(html.includes(attr), `account.html is missing ${attr}`);
  }
  assert.match(js, /upl_saved_sites/);
  assert.match(js, /upl_upgrades/);
  assert.match(js, /upl_downloads/);
  assert.match(js, /upl_referrals/);
  assert.match(js, /sparkline/);
  assert.match(js, /JSON\.stringify/);
  assert.match(js, /window\.confirm/);
  assert.equal((js.match(/window\.confirm/g) || []).length, 4, "account delete, Discord disconnect and the two published actions ask once each");
});

test("account writes always go through the verified session and never a body user id", async () => {
  const js = await read("docs/assets/js/account.js");
  const auth = await read("docs/assets/js/auth.js");
  assert.match(js, /accountRequest/);
  assert.match(js, /accountRpc/);
  assert.doesNotMatch(js, /p_user|p_user_id|user_id\s*:/);
  assert.match(auth, /authorization: `Bearer \$\{token\}`/);
  assert.match(auth, /uplift:auth:1\.11/);
  assert.doesNotMatch(auth, /localStorage\.setItem\([^)]*password/);
});

test("every personal table has RLS, an own-row policy and no anon grant", async () => {
  const sql = await read("supabase/migrations/0007_upl_accounts_stats.sql");
  for (const table of [
    "upl_profiles",
    "upl_referrals",
    "upl_saved_sites",
    "upl_upgrades",
    "upl_downloads",
    "upl_sites",
    "upl_events",
  ]) {
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`, "i"));
  }
  assert.match(sql, /id = auth\.uid\(\)/);
  assert.match(sql, /user_id = auth\.uid\(\)/);
  assert.match(sql, /referrer_id = auth\.uid\(\)/);
  assert.match(sql, /revoke all on public\.upl_events from anon, authenticated/i);
  assert.match(sql, /revoke all on public\.upl_profiles from anon/i);
  assert.match(sql, /v_count >= 10/);
  assert.match(sql, /delete from auth\.users where id = v_uid/);
});

test("the wall has group and style chips and three sorts, with a JS-off state", async () => {
  const html = await read("docs/wall.html");
  const js = await read("docs/assets/js/wall.js");
  const model = await read("docs/assets/js/wall-model.js");
  const css = await read("docs/assets/css/wall.css");
  assert.match(html, /data-wall-filters/);
  assert.match(html, /data-style-filters/);
  assert.match(html, /data-sort="best"/);
  assert.match(html, /data-sort="likes"/);
  assert.match(html, /data-sort="new"/);
  assert.match(html, /<noscript>/);
  assert.match(js, /filterSites/);
  assert.match(js, /sortSites/);
  assert.match(js, /WALL_FILTERS/);
  assert.match(model, /categoryOf/);
  assert.match(model, /filterSites/);
  assert.match(model, /sortSites/);
  assert.match(js, /\/upgrade\/\$\{encodeURIComponent\(host\)\}/);
  assert.match(css, /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(css, /@media \(min-width: 980px\)[\s\S]*grid-template-columns:\s*repeat\(3/);
});

test("the worker serves clean account and wall URLs and the kept page route", async () => {
  const worker = await read("worker/index.js");
  assert.match(worker, /url\.pathname === "\/account"/);
  assert.match(worker, /url\.pathname === "\/wall"/);
  assert.match(worker, /url\.pathname === "\/wall\/api"/);
  assert.match(worker, /url\.pathname === "\/wall\/card"/);
  assert.match(worker, /\/upgrade\\\/\(\[\^\/\]\+\)/);
  assert.match(worker, /\$\{STATS\}\?site=/);
  assert.match(worker, /upl_sess=1/);
  assert.match(worker, /shareId: id/);
});

test("every new surface is linked from the header or footer", async () => {
  const index = await read("docs/index.html");
  const result = await read("docs/result.html");
  assert.match(index, /href="wall\/"/);
  assert.match(index, /href="account\/"/);
  assert.match(result, /href="wall\/"/);
  assert.match(result, /href="account\/"/);
  assert.match(await read("docs/wall.html"), /href="\/account"/);
});
