// Uplift — the plain German checklist page. One short page explains what a
// small business site needs in Germany and what Uplift already does for it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const docs = path.join(root, "docs");
const read = (file) => readFile(path.join(root, file), "utf8");
const PAGE = "docs/germany.html";
const TITLE = "Was Ihre Website in Deutschland braucht — Uplift";
const DESC = "Eine einfache Übersicht zu Impressum, Datenschutz, Barrierefreiheit und Online-Shop. Was deutsches Recht von einer kleinen Website erwartet und was Uplift schon für Sie einrichtet.";
const URL = "https://uplift-nro00c.freebuff.site/germany.html";
const NO_ADVICE = "Diese Seite ist eine einfache Übersicht und keine Rechtsberatung.";
const HEADINGS = ["Impressum", "Datenschutz", "Barrierefreiheit", "Online-Shop", "Was Uplift für Sie macht"];

test("the German checklist page exists, is short German HTML, and has no new script tags", async () => {
  const html = await read(PAGE);
  const bytes = Buffer.byteLength(html, "utf8");
  assert.ok(bytes >= 4000 && bytes <= 16000, `germany.html is ${bytes} bytes, outside the short guide range`);
  assert.match(html, /<html lang="de">/);
  assert.match(html, /<meta charset="utf-8">/);
  assert.match(html, /<link rel="icon" href="\/assets\/img\/favicon\.svg">/);
  assert.match(html, /rel="stylesheet" href="assets\/css\/uplift\.min\.css\?v=1\.50\.0"/);

  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 3, "the page keeps only the shared bootstrap, existing page bundle and speculation rules");
  assert.equal(scripts[0][1].trim(), "", "the shared bootstrap is inline, not a new file");
  assert.match(scripts[1][1], /^ type="module" src="assets\/js\/pages\/impressum\.min\.js\?v=1\.50\.0"$/);
  assert.match(scripts[2][1], /^ type="speculationrules"$/);

  const srcs = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(srcs, ["assets/js/pages/impressum.min.js?v=1.50.0"], "the page reuses one existing bundle and adds no JS file");
  assert.doesNotMatch(html, /assets\/js\/pages\/germany/);
  assert.doesNotMatch(html, /<script type="module">/, "no inline module script is added");
});

test("the page has the five plain sections and the no-legal-advice line", async () => {
  const html = await read(PAGE);
  const headings = [...html.matchAll(/<h2>([^<]+)<\/h2>/g)].map((match) => match[1]);
  assert.deepEqual(headings, HEADINGS);
  assert.ok(html.includes(NO_ADVICE), "the closing no-legal-advice line is present");
  assert.equal(html.includes("keine Rechtsberatung"), true);
  for (const term of ["§ 5 DDG", "Art. 13 DSGVO", "§ 25 TDDDG", "BFSG", "28. Juni 2025", "Widerrufsbutton", "19. Juni 2026"]) {
    assert.ok(html.includes(term), `the page explains ${term}`);
  }
  assert.doesNotMatch(html, /\bTMG\b|\bODR\b|OS-Plattform|Online-Streitbeilegung|ec\.europa\.eu\/consumers/i);
});

test("the page carries one canonical URL and matching share tags from its title and description", async () => {
  const html = await read(PAGE);
  assert.match(html, new RegExp(`<title>${TITLE}</title>`));
  assert.match(html, new RegExp(`<meta name="description" content="${DESC}">`));
  assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
  assert.match(html, new RegExp(`<link rel="canonical" href="${URL}">`));
  for (const [attr, key] of [
    ["property", "og:title"],
    ["property", "og:description"],
    ["property", "og:url"],
    ["property", "og:type"],
    ["property", "og:site_name"],
    ["name", "twitter:title"],
    ["name", "twitter:description"],
    ["name", "twitter:card"],
  ]) {
    const re = new RegExp(`<meta ${attr}="${key}" content="([^"]+)">`, "g");
    const values = [...html.matchAll(re)].map((match) => match[1]);
    assert.equal(values.length, 1, `one ${key} tag`);
  }
  assert.match(html, new RegExp(`<meta property="og:title" content="${TITLE}">`));
  assert.match(html, new RegExp(`<meta property="og:description" content="${DESC}">`));
  assert.match(html, new RegExp(`<meta property="og:url" content="${URL}">`));
  assert.match(html, /<meta property="og:type" content="website">/);
  assert.match(html, /<meta property="og:site_name" content="Uplift">/);
  assert.match(html, new RegExp(`<meta name="twitter:title" content="${TITLE}">`));
  assert.match(html, new RegExp(`<meta name="twitter:description" content="${DESC}">`));
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(html, /<meta name="twitter:image" content="https:\/\/uplift-nro00c\.freebuff\.site\/assets\/og\/fallback\.png">/);
  assert.match(html, /<meta property="og:image" content="https:\/\/uplift-nro00c\.freebuff\.site\/assets\/og\/fallback\.png">/);
  assert.match(html, /<meta property="og:image:width" content="1200">/);
  assert.match(html, /<meta property="og:image:height" content="630">/);
  assert.match(html, /<meta property="og:image:type" content="image\/png">/);
  assert.match(html, /<meta property="og:image:alt" content="Uplift share card: [^"]+">/);
});

test("every own page with the shared footer links to the German checklist and keeps it out of the header", async () => {
  const pages = [
    ...(await readdir(docs)).filter((name) => name.endsWith(".html")).map((name) => `docs/${name}`),
    "docs/ai/index.html",
  ];
  let checked = 0;
  for (const rel of pages) {
    const html = await read(rel);
    const footer = /<footer class="site-footer[^"]*">[\s\S]*?<\/footer>/.exec(html)?.[0] || "";
    if (!footer) continue;
    checked += 1;
    assert.match(footer, /href="(?:\/|(?:\.\.\/)?)germany"/, `${rel} footer links to the German checklist`);
    const header = /<header class="site-header">[\s\S]*?<\/header>/.exec(html)?.[0] || "";
    assert.doesNotMatch(header, /germany\.html/, `${rel} keeps the link out of the main navigation`);
  }
  assert.ok(checked >= 13, `expected the footer-sharing own pages, checked ${checked}`);
});

test("the result page still serves, and shows the checklist link beside the AI note without JS changes", async () => {
  const html = await read("docs/result.html");
  assert.match(html, /<\/html>\s*$/);
  const note = html.indexOf("data-ai-note");
  const guide = html.indexOf("data-germany-guide");
  const actions = html.indexOf('<div class="upgrade-actions">');
  assert.ok(note > 0, "the result page keeps its AI note");
  assert.ok(guide > note, "the guide link sits next to the AI note");
  assert.ok(guide < actions, "the guide link comes before the action row");
  assert.match(html, /<p class="small muted" data-germany-guide><a href="\/germany">What your site needs in Germany<\/a><\/p>/);
  assert.ok(html.includes("data-publish-upgrade"), "the publish button is still there");
  const noteMatch = /<p class="small muted" data-ai-note>([^<]+)<\/p>/.exec(html);
  assert.ok(noteMatch, "the existing static AI note keeps its markup");
});
