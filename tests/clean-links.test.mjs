// Uplift — internal links use the clean URLs. No clickable link points at a
// .html file or a trailing-slash path that then answers with a redirect.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

const SITE_PAGES = [
  "index.html", "build.html", "result.html", "pricing.html", "account.html",
  "wall.html", "search.html", "best.html", "best.template.html", "bot.html",
  "invite.html", "mine.html", "status.html", "statement.html", "owner.html",
  "germany.html", "impressum.html", "datenschutz.html", "ai/index.html",
  "preview/free.html", "preview/keep.html", "preview/new-shop.html",
  "example/index.html", "example/services.html", "example/about.html",
  "example/contact.html", "example/imprint.html", "example/privacy.html",
  "demos/feld/index.html", "demos/meyer/index.html", "demos/sommer/index.html",
];

const anchors = (html) => [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map((m) => m[1]);
const internal = (href) => !/^(https?:|mailto:|tel:|#|javascript:|data:)/.test(href);

function cleanPath(href) {
  const leaf = href.split("#")[0].split("?")[0];
  if (!leaf) return true;
  if (/\.html?$/i.test(leaf)) return false;
  if (/^(?:\/?(?:build|wall|account))\/$/.test(leaf)) return false;
  return true;
}

test("every clickable internal link on the audited pages uses a clean URL", async () => {
  for (const page of SITE_PAGES) {
    const html = await read(`docs/${page}`);
    const bad = anchors(html).filter((href) => internal(href) && !cleanPath(href));
    assert.deepEqual(bad, [], `${page} still links to a redirecting path`);
  }
});

test("home, build, result and legal pages point at their clean targets", async () => {
  const index = await read("docs/index.html");
  const result = await read("docs/result.html");
  const germany = await read("docs/germany.html");
  const impressum = await read("docs/impressum.html");
  const datenschutz = await read("docs/datenschutz.html");
  const build = await read("docs/build.html");
  for (const [name, html, hrefs] of [
    ["index", index, ["/result", "/impressum", "/datenschutz", "/germany", "/build", "/wall", "/account"]],
    ["result", result, ["/impressum", "/datenschutz", "/germany", "/build", "/wall", "/account"]],
    ["germany", germany, ["/impressum", "/datenschutz", "/germany"]],
    ["impressum", impressum, ["/impressum", "/datenschutz", "/germany"]],
    ["datenschutz", datenschutz, ["/impressum", "/datenschutz", "/germany"]],
    ["build", build, ["/impressum", "/datenschutz", "/germany", "/example/"]],
  ]) {
    for (const href of hrefs) {
      assert.ok(anchors(html).includes(href), `${name} links to ${href}`);
    }
  }
  assert.match(build, /data-src="\/example\/"/, "the example iframe uses the clean example URL");
});

test("account and home navigation go straight to /result without a file hop", async () => {
  const accountJs = await read("docs/assets/js/account.js");
  const appJs = await read("docs/assets/js/app.js");
  assert.match(accountJs, /again\.href = `\/result#u=\$\{encodeURIComponent\(site\.host\)\}`/);
  assert.match(appJs, /window\.location\.href = `\/result#\$\{hash\}`/);
  assert.doesNotMatch(accountJs, /result\.html#/);
  assert.doesNotMatch(appJs, /result\.html#/);
});

test("the three preview pages name the site icon so the browser asks for no 404", async () => {
  for (const name of ["free", "keep", "new-shop"]) {
    const html = await read(`docs/preview/${name}.html`);
    assert.match(html, /<link rel="icon" href="\/assets\/img\/favicon\.svg">/, `${name} has the icon`);
  }
});

test("the example site links stay inside its own clean URLs", async () => {
  const expected = ["services", "about", "contact", "imprint", "privacy", "./"];
  for (const name of ["index", "services", "about", "contact", "imprint", "privacy"]) {
    const links = anchors(await read(`docs/example/${name}.html`));
    for (const target of expected) assert.ok(links.includes(target), `${name} links to ${target}`);
  }
});
