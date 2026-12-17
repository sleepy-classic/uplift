// Uplift — the phone pass. Rules that a browser check found and a source test
// can hold: the menu controls, 44 px buttons, result cards, the generated
// header and the sticky call button.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { buildUpgradeReport } from "../shared/upgrade.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

const SHOP_PAGE = `<!doctype html>
<html lang="de">
<head>
  <title>Bäckerei Sommer — Brot aus Leipzig</title>
  <meta name="description" content="Bäckerei Sommer in Leipzig backt täglich Brot und Brötchen mit frischen Zutaten.">
  <meta name="viewport" content="width=device-width, initial-scale=1">
</head>
<body>
  <h1>Bäckerei Sommer</h1>
  <p>Wir backen seit 1987 jeden Morgen frisches Brot in Leipzig.</p>
  <p>Rufen Sie uns an unter +49 341 555 1234. Wir beraten Sie gern.</p>
  <p>Preisliste: Brot 4,50 €, Brötchen 0,80 €.</p>
  <p>Adresse: Lindenstraße 14, 04105 Leipzig. Öffnungszeiten: Mo–Fr 7:00–18:00.</p>
  <a href="/kontakt">Kontakt</a>
</body>
</html>`;

const report = buildUpgradeReport({ html: SHOP_PAGE, url: "https://baeckerei.example/" });

test("the phone menu offers language and theme controls on every page and stays legible in light mode", async () => {
  const nav = await read("docs/assets/js/nav.js");
  const stage = await read("docs/assets/js/stage.js");
  const css = await read("docs/assets/css/uplift.css");

  assert.match(nav, /function addMenuControls\(panel, header\)/);
  assert.match(nav, /const existing = document\.getElementById\(panelId\);\s*if \(existing\) \{\s*addMenuControls\(existing, header\);/);
  assert.match(nav, /className = "site-nav__controls"/);
  assert.match(nav, /const lang = sourceLang\.cloneNode\(true\)/);
  assert.match(nav, /const theme = sourceTheme\.cloneNode\(true\)/);
  assert.match(nav, /button\.dataset\.langSwitch.*\?\.click\(\)/);
  assert.match(nav, /sourceTheme\.click\(\)/);
  assert.match(stage, /panel\.querySelectorAll\("a\[href\], button:not\(\[disabled\]\)"\)/);

  assert.match(css, /\.site-nav__controls \{/);
  assert.match(css, /\.site-nav__note a \{ display: inline-flex; align-items: center; min-height: 44px;/);
  assert.match(css, /@media \(max-width: 900px\) and \(max-height: 700px\)/);
  const navBlock = /\.site-nav \{\s*([\s\S]*?)\n\s*position: fixed;/.exec(css)?.[1] || "";
  assert.match(navBlock, /--text: #f5f2ea;/, "the dark menu sets its own light text token");
  assert.match(navBlock, /--bg: #07080a;/, "the dark menu sets its own dark surface token");
  assert.match(navBlock, /--accent: #f2c879;/);
});

test("every small phone control on the home, build and wall pages reaches 44 px", async () => {
  const stage = await read("docs/assets/css/stage.css");
  const build = await read("docs/assets/css/build.css");
  const wall = await read("docs/assets/css/wall.css");
  assert.match(stage, /\.hero__signin \.text-link \{[^}]*min-height: 44px;/);
  assert.match(build, /\.build-lang button \{[^}]*min-height: 44px;/);
  assert.match(build, /\.page-tabs button, \.preview-device \{[^}]*min-height: 44px;/);
  assert.match(wall, /\.wall-reaction \{[^}]*min-height: 44px;/);
});

test("the result cards cannot stretch the publish control and the preview clips its own call bar", async () => {
  const css = await read("docs/assets/css/result.css");
  const html = await read("docs/result.html");
  assert.match(css, /\.upgrade-result \{ display: grid; grid-template-columns: minmax\(0, 1fr\); gap: var\(--s-6\); \}/);
  assert.match(css, /\.upgrade-result > \* \{ min-width: 0; \}/);
  assert.match(css, /\.a11y-block,\s*\.changes \{\s*min-width: 0;\s*\}/);
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/html\.cv [^{}]*\{[^{}]*\}/g, ""), /content-visibility/, "result content-visibility must stay behind the html.cv gate");
  assert.match(css, /\.preview__frame \{\s*width: 100%; max-width: 390px; height: clamp\(430px, 68svh, 650px\); overflow: hidden;/);
  assert.ok(html.indexOf("data-preview-iframe") < html.indexOf("data-publish-upgrade"), "the preview sits before the publish control");
});

test("the sticky call button reserves space below the last control on a small screen", () => {
  const html = report.html;
  const media = /@media \(max-width:640px\)\{([\s\S]*?)body\{padding-bottom:calc\((\d+)px \+ env\(safe-area-inset-bottom\)\)\}/.exec(html);
  assert.ok(media, "the phone call bar and body spacing are present");
  const bar = /\.call-bar\{display:inline-flex;position:fixed;right:12px;bottom:calc\((\d+)px \+ env\(safe-area-inset-bottom\)\);z-index:60;min-height:(\d+)px/.exec(html);
  assert.ok(bar, "the fixed call bar stays on the phone only");
  const reserved = Number(media[2]);
  const needed = Number(bar[1]) + Number(bar[2]);
  assert.ok(reserved > needed, `body reserves ${reserved}px; the call bar needs ${needed}px at the bottom`);
  assert.match(html, /data-call-bar/);
});

test("the generated phone header gives the wordmark a full row and never lets the call link crowd it", () => {
  const html = report.html;
  assert.match(
    html,
    /\.top-row:has\(\.head-call\)\{grid-template-columns:minmax\(0,1fr\) auto;row-gap:8px\}\.top-row:has\(\.head-call\) \.brand\{grid-column:1\/-1;grid-row:1\}\.top-row:has\(\.head-call\) \.head-call\{grid-column:1;grid-row:2;justify-self:start\}\.top-row:has\(\.head-call\) \.menu-toggle\{grid-column:2;grid-row:2;justify-self:end\}/,
  );
  assert.match(
    html,
    /@media \(max-width:340px\)\{\.top-row\{grid-template-columns:minmax\(0,1fr\) auto;row-gap:8px\}\.top-row \.brand\{grid-column:1\/-1;grid-row:1;gap:8px;font-size:\.92rem\}\.top-row \.brand img\{max-width:60px;height:30px;padding:2px 4px\}/,
  );
  assert.match(html, /h2\{[^}]*overflow-wrap:anywhere\}/);
  assert.match(html, /\.contact-grid\{display:grid;grid-template-columns:minmax\(0,1fr\);gap:24px\}/);
  assert.match(html, /\.contact-list\{display:grid;grid-template-columns:minmax\(0,1fr\);gap:8px;min-width:0\}/);
});

test("the generated page script reads only the section nav and guards phone links", () => {
  const html = report.html;
  assert.ok(html.includes('document.querySelectorAll(".nav[data-nav] a")'), "the html data-nav attribute is not mistaken for a nav container");
  assert.equal(html.includes('document.querySelectorAll("[data-nav] a")'), false);
  assert.ok(html.includes('if(href.charAt(0)!=="#")return null;try{return document.querySelector(href)}catch(e){return null}'));
});

test("home sections clip their own decorative glow instead of widening the page", async () => {
  const css = await read("docs/assets/css/uplift.css");
  assert.match(css, /\.section \{ scroll-margin-top: 80px; overflow-x: clip; \}/);
});
