// Uplift 1.50.0 — sign in on every page, and one free site per account.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { loadAllLanguages, tFor } from "../docs/assets/js/i18n.js";

await loadAllLanguages();

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

test("the four pages carry a sign-in slot, a hero button and the dialog", async () => {
  for (const page of ["docs/index.html", "docs/build.html", "docs/result.html", "docs/wall.html"]) {
    const html = await read(page);
    assert.match(html, /data-auth-slot/, `${page} has a header slot`);
    assert.match(html, /data-signin/, `${page} has a sign-in button`);
    assert.match(html, /assets\/js\/pages\/[a-z.-]+\.min\.js\?v=1\.51\.0/, `${page} loads the page bundle`);
    const name = /pages\/([a-z.-]+)\.min\.js/.exec(html)?.[1];
    assert.ok(name, `${page} names its bundle`);
    const bundle = await readFile(path.join(root, "docs/assets/js/pages", `${name}.min.js`), "utf8");
    assert.match(bundle, /signin/, `${page} bundle carries the dialog`);
  }
});

test("the dialog has both ways in, a plain error line and a 30 s resend", async () => {
  const js = await read("docs/assets/js/signin.js");
  assert.match(js, /signInPassword/);
  assert.match(js, /sendMagicLink/);
  assert.match(js, /resendLeft = 30/);
  assert.match(tFor("signin.magicSent", "en"), /spam folder/);
  assert.match(js, /role="alert"/);
  assert.match(js, /data-auth-menu/);
  assert.match(js, /data-auth-signout/);
});

test("the account and the builder show the free-site state", async () => {
  const account = await read("docs/account.html");
  const accountJs = await read("docs/assets/js/account.js");
  const publishJs = await read("docs/assets/js/publish.js");
  assert.match(account, /data-free-card/);
  assert.match(accountJs, /Free site: 1 of 1 free, not used yet\./);
  assert.match(accountJs, /Free site: used on/);
  assert.match(publishJs, /Your first published site is free\./);
  assert.match(publishJs, /action=free-site/);
});

test("the server counts the free site and refuses a second one", async () => {
  const publish = await read("shared/publish.js");
  const migration = await read("supabase/migrations/0012_upl_free_sites.sql");
  assert.match(publish, /FREE_SITE_PRICE = "19 €"/);
  assert.match(publish, /FREE_USED/);
  assert.match(publish, /Your free site is used\. Another published site costs/);
  assert.match(publish, /upl_free_sites/);
  assert.match(migration, /create table if not exists public\.upl_free_sites/);
  assert.match(migration, /used_at/);
  assert.match(migration, /site_id/);
  assert.match(migration, /upl_free_site_grant/);
  assert.match(migration, /after insert on auth\.users/);
});
