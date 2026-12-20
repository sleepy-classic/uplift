// Uplift — piece 80: full build flow checks from a real browser walk.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseHTML } from "linkedom";
import { extractFacts } from "../shared/facts.js";
import { checkFacts } from "../shared/facts-check.js";
import { buildFactVisibleText } from "../shared/build-facts.js";
import { createSite } from "../shared/build.js";
import { shareLines } from "../shared/publish.js";
import { keptReport, renderKeptCard } from "../docs/assets/js/kept-card.js";
import { BUILD_EXTRA } from "../docs/assets/js/i18n-build-extra.js";
import { bindPreviewLinks, resolvePreviewPage } from "../docs/assets/js/preview-links.js";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => readFile(path.join(root, file), "utf8");

test("German opening hours with a umlaut label stay kept in the fact check", () => {
  const brief = "eine Bäckerei in Leipzig, dunkles Brot, geöffnet 6:30 bis 18:00, Vorbestellungen";
  const site = createSite({ brief, style: "brand", language: "de" });
  const pageText = buildFactVisibleText(site.files);
  assert.match(pageText, /Öffnungszeiten 6:30–18:00/);
  const pageHours = extractFacts(pageText).filter((fact) => fact.kind === "hours");
  assert.ok(pageHours.some((fact) => fact.text.includes("6:30")), "hours after Öffnungszeiten are extracted");
  const checked = checkFacts(extractFacts(brief), pageText);
  assert.ok(checked.every((row) => row.status === "kept"), JSON.stringify(checked));
  const report = keptReport({ brief, html: site.files["index.html"], lang: "de" });
  assert.equal(report.allKept, true);
  assert.equal(report.rows.length, 2);
});

test("every built page names its own icon so no browser asks for a missing favicon.ico", () => {
  const site = createSite({ brief: "eine Bäckerei in Leipzig, dunkles Brot", style: "brand", language: "de" });
  const pages = Object.keys(site.files).filter((name) => name.endsWith(".html"));
  assert.ok(pages.includes("impressum.html") && pages.includes("datenschutz.html"));
  for (const page of pages) {
    assert.match(site.files[page], /<link rel="icon" href="data:image\/svg\+xml,/, `${page} has an inline icon`);
    assert.doesNotMatch(site.files[page], /href="\/favicon\.ico"/, `${page} never points at a missing root icon`);
  }
});

test("the kept card renders the stored fact report and shows the all-kept line", async () => {
  const stored = {
    total: 2,
    kept: 2,
    allKept: true,
    results: [
      { kind: "hours", text: "6:30–18:00", source: "brief", status: "kept" },
      { kind: "city", text: "Leipzig", source: "brief", status: "kept" },
    ],
    invented: [],
  };
  const de = keptReport({ storedReport: stored, lang: "de" });
  assert.equal(de.allKept, true);
  assert.equal(de.line, "Alle 2 Angaben aus Ihrem Briefing stehen auf Ihrer Seite.");
  const { document } = parseHTML(`<section class="kept-card" data-kept-card hidden>
    <h3 data-kept-title></h3><p data-kept-all hidden></p><ul data-kept-list hidden></ul>
  </section>`);
  const card = document.querySelector("[data-kept-card]");
  renderKeptCard(card, { storedReport: stored, lang: "de" });
  assert.equal(card.hidden, false);
  assert.equal(card.querySelector("[data-kept-title]").textContent, "Was Ihre Seite behalten hat");
  assert.equal(card.querySelector("[data-kept-all]").textContent, de.line);
  assert.equal(card.querySelector("[data-kept-all]").hidden, false);

  const html = await read("docs/build.html");
  const js = await read("docs/assets/js/build.js");
  const css = await read("docs/assets/css/build.css");
  assert.match(html, /data-result[\s\S]*data-kept-card[\s\S]*data-kept-title/);
  assert.match(js, /import \{ renderKeptCard \} from "\.\/kept-card\.js\?v=/);
  assert.match(js, /storedReport: build\?\.facts \|\| null/);
  assert.match(js, /renderKept\(build\)/);
  assert.match(css, /\.kept-card\s*\{/);
});

test("built preview legal links route to the built pages and never the parent page", async () => {
  const previews = {
    "index.html": "<html></html>",
    "impressum.html": "<html><h1>Impressum</h1></html>",
    "datenschutz.html": "<html><h1>Datenschutz</h1></html>",
  };
  assert.equal(resolvePreviewPage("impressum.html", previews), "impressum.html");
  assert.equal(resolvePreviewPage("./datenschutz.html#top", previews), "datenschutz.html");
  assert.equal(resolvePreviewPage("/s/demo/impressum.html", previews), "impressum.html");
  assert.equal(resolvePreviewPage("https://example.com/impressum.html", previews), "");
  assert.equal(resolvePreviewPage("mailto:mail@shop.de", previews), "");
  assert.equal(resolvePreviewPage("other.html", previews), "");

  let handler = null;
  const doc = {
    addEventListener(type, fn) { if (type === "click") handler = fn; },
    removeEventListener() {},
  };
  const visited = [];
  bindPreviewLinks(doc, previews, (page) => visited.push(page));
  const click = (href) => {
    let prevented = false;
    const link = {
      getAttribute: (name) => (name === "href" ? href : null),
      hasAttribute: () => false,
      closest: () => link,
    };
    handler({ defaultPrevented: false, button: 0, target: { closest: () => link }, preventDefault() { prevented = true; } });
    return prevented;
  };
  assert.equal(click("impressum.html"), true);
  assert.equal(click("datenschutz.html"), true);
  assert.equal(click("https://example.com/impressum.html"), false);
  assert.deepEqual(visited, ["impressum.html", "datenschutz.html"]);

  const js = await read("docs/assets/js/build.js");
  assert.match(js, /import \{ bindPreviewLinks, resolvePreviewPage \} from "\.\/preview-links\.js\?v=/);
  assert.match(js, /bindPreviewLinks\(els\.iframe\.contentDocument, state\.build\?\.previews \|\| \{\}, openPreviewPage\)/);
});

test("the publish dialog is German in German mode and resets stale checks at once", async () => {
  const publish = await read("docs/assets/js/publish.js");
  assert.match(publish, /import \{ getLang \} from "\.\/i18n\.js\?v=/);
  for (const phrase of [
    "Geben Sie ihr einen Namen.",
    "Online stellen",
    "Wird geprüft…",
    "Wird veröffentlicht…",
    "Ihre Website ist online.",
    "QR-Code herunterladen",
    "Teilen-Karte herunterladen",
    "Kopieren",
    "Kurz",
  ]) {
    assert.ok(publish.includes(phrase), `publish dialog has ${phrase}`);
  }
  assert.match(publish, /function scheduleCheck\(\) \{[\s\S]*?setCheck\(words\(\)\.checking, "checking", true\)/);
  assert.match(publish, /const byReason = \{[\s\S]*?taken: w\.taken/);
  assert.match(publish, /els\.form\.addEventListener\("submit", publish\)/);

  const env = { PUBLIC_ORIGIN: "https://uplift.test" };
  const de = shareLines(env, "baeckerei-leipzig", "Bäckerei Leipzig", "de");
  assert.match(de.whatsapp, /ist online: https:\/\/uplift\.test\/s\/baeckerei-leipzig — gemacht mit Uplift\./);
  assert.match(de.instagram, /ist live\. Tippen Sie auf den Link in meinem Profil/);
  assert.match(de.instagram, /Gemacht mit Uplift\./);
  assert.match(shareLines(env, "my-shop", "My Shop", "en").whatsapp, /is online/);

  const shared = await read("shared/publish.js");
  assert.match(shared, /shareLines\(env, rule\.slug, title, buildInfoLang\(build, briefInfo\)\)/);
});

test("the builder result panel has no hardcoded English and all languages carry the new keys", async () => {
  const js = await read("docs/assets/js/build.js");
  assert.doesNotMatch(js, /The last five versions stay here\./);
  assert.doesNotMatch(js, /This free build stays in this browser for 24 hours/);
  assert.doesNotMatch(js, /Only the pages that needed it changed\./);
  assert.doesNotMatch(js, /button\.textContent = label;/);
  assert.match(js, /t\("build\.versionNote"\)/);
  assert.match(js, /t\("build\.limitFree"\)/);
  assert.match(js, /t\("build\.changeDone"\)/);
  assert.match(js, /build\.pageStart/);
  assert.match(js, /if \(!cachedBuild && !session\?\.access_token\) return false;/);
  const keys = [
    "build.pageStart", "build.pageServices", "build.pageAbout", "build.pageContact",
    "build.pageLegal", "build.pagePrivacy", "build.versionOption", "build.versionNote",
    "build.changeDone", "build.limitFree", "build.limitAccount", "build.limitAccountOne",
  ];
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    for (const key of keys) {
      assert.equal(typeof BUILD_EXTRA[lang]?.[key], "string", `${lang} ${key}`);
      assert.ok(BUILD_EXTRA[lang][key].length > 0, `${lang} ${key} is filled`);
    }
  }
  assert.notEqual(BUILD_EXTRA.de["build.pageServices"], BUILD_EXTRA.en["build.pageServices"]);
  assert.notEqual(BUILD_EXTRA.de["build.versionNote"], BUILD_EXTRA.en["build.versionNote"]);
  assert.notEqual(BUILD_EXTRA.de["build.limitFree"], BUILD_EXTRA.en["build.limitFree"]);
});

test("the phone menu says Menu, Konto, Preise and Meine Seiten in German", async () => {
  const nav = await read("docs/assets/js/nav.js");
  assert.doesNotMatch(nav, /from "\.\/i18n\.js/);
  assert.match(nav, /globalThis\.__upliftLang/);
  assert.match(nav, /globalThis\.__upliftTranslations/);
  for (const phrase of [
    'menu: "Menü"',
    'account: "Konto"',
    'plans: "Preise"',
    'mySites: "Meine Seiten"',
    "Laden Sie einen Shop mit dem Code",
  ]) {
    assert.ok(nav.includes(phrase), `nav has ${phrase}`);
  }
  assert.match(nav, /document\.addEventListener\("uplift:lang", applyNavWords\)/);
  assert.match(nav, /label\.dataset\.navWord = navWord/);
  const html = await read("docs/build.html");
  assert.match(html, /data-my-sites data-nav-word="mySites"/);
});
