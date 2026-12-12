// Uplift — the owner's answers, the kept functions and the full page.
import test from "node:test";
import assert from "node:assert/strict";
import { buildUpgradeReport, extractPage } from "../shared/upgrade.js";
import { upgradeWithAi, buildWritePrompt, extractFacts } from "../shared/ai.js";
import { normalizeAnswers, answersFromFeatures } from "../shared/answers.js";
import { detectFeatures, verifyFeatures } from "../shared/features.js";
import { MODEL_TIMEOUT_MS, providerPlan } from "../shared/model-providers.js";

const RICH = `<!doctype html>
<html lang="de">
<head>
  <title>Bäckerei Sommer in Leipzig — frisches Brot</title>
  <meta name="description" content="Frische Brötchen, Kuchen und Brot aus der eigenen Backstube in Leipzig. Kommen Sie vorbei, wir freuen uns auf Sie.">
</head>
<body>
  <header>
    <img src="/logo.png" alt="Bäckerei Sommer Logo" width="180" height="60">
    <nav><a href="/sortiment">Sortiment</a><a href="/kontakt">Kontakt</a><a href="https://example.org">Partner</a></nav>
  </header>
  <main>
    <h1>Bäckerei Sommer</h1>
    <p>Seit 1987 backen wir jeden Morgen frisches Brot und Brötchen in unserer eigenen Backstube in Leipzig. Wir arbeiten mit Mehl aus der Region, ohne Zusatzstoffe und mit viel Zeit für den Teig.</p>
    <h2>Unser Sortiment</h2>
    <p>Jeden Tag frisch: Sauerteigbrot, Körnerbrötchen, Croissants, Streuselkuchen und Saisontorten. Im Shop können Sie Brot vorbestellen.</p>
    <ul><li>Sauerteigbrot 4,50 €</li><li>Nusskuchen 12,00 €</li><li>Körnerbrötchen 0,80 €</li></ul>
    <h2>Öffnungszeiten</h2>
    <p>Mo–Fr 9:00–18:00</p>
    <p>Sa 9:00–13:00</p>
    <h2>So finden Sie uns</h2>
    <p>Lindenstraße 14, 04105 Leipzig</p>
    <img src="/backstube.jpg" alt="Unsere Backstube" width="800" height="600">
    <img src="/brot.jpg" alt="Frisches Brot" width="800" height="600">
    <div class="gallery"><img src="/laden.jpg" alt="Unser Laden" width="600" height="400"></div>
    <h2>Termin und Kontakt</h2>
    <p>Buchen Sie einen Termin für Ihre Torte oder schreiben Sie uns. Rufen Sie uns an unter +49 341 555 1234 oder schreiben Sie an hallo@baeckerei-sommer.de.</p>
    <a href="tel:+493415551234">+49 341 555 1234</a>
    <a href="mailto:hallo@baeckerei-sommer.de">hallo@baeckerei-sommer.de</a>
    <div class="tabs" role="tablist"><button role="tab">Angebot</button></div>
    <div class="settings">Einstellungen</div>
    <div class="blog">News aus der Backstube</div>
    <audio controls src="/musik.mp3"></audio>
    <form action="/kontakt" method="post">
      <label for="mail">E-Mail</label><input id="mail" type="email" name="email">
      <label for="search">Suche</label><input id="search" type="search" name="q">
      <label for="filter">Filter</label><select id="filter" name="filter"><option>Brot</option></select>
    </form>
  </main>
</body>
</html>`;

const ANSWERS = {
  colours: "new",
  visuals: "keep",
  features: ["contact", "prices", "shop", "bookings", "hours", "gallery", "player", "blog", "settings"],
  tone: "bold",
  lang: "de",
  brief: "Eine warme Bäckerseite mit Preisen und einem großen Kontaktknopf.",
};

test("answers are cleaned, capped and kept in the page", () => {
  const answers = normalizeAnswers({ colours: "new", features: ["shop", "shop", "nope"], tone: "loud", lang: "de-DE", brief: "x".repeat(900) }, { lang: "de" });
  assert.equal(answers.colours, "new");
  assert.equal(answers.visuals, "keep");
  assert.deepEqual(answers.features, ["shop"]);
  assert.equal(answers.tone, "calm");
  assert.equal(answers.lang, "de-de");
  assert.equal(answers.brief.length, 600);
  assert.equal(normalizeAnswers(null).colours, "keep");
  assert.deepEqual(answersFromFeatures([{ kind: "shop" }, { kind: "hours" }]).features, ["shop", "hours"]);
});

test("the reader finds every working part on a rich page", () => {
  const kinds = new Set(detectFeatures(RICH, "https://baeckerei-sommer.de/").map((item) => item.kind));
  for (const kind of ["contact", "prices", "shop", "bookings", "hours", "gallery", "player", "blog", "settings", "menu", "tabs", "form", "filters", "search", "external", "list"]) {
    assert.ok(kinds.has(kind), `missing ${kind}`);
  }
});

test("the new page keeps every old function and proves it", () => {
  const report = buildUpgradeReport({ html: RICH, url: "https://baeckerei-sommer.de/", answers: ANSWERS });
  assert.equal(report.answers.colours, "new");
  assert.equal(report.features.ok, true, report.features.checks.filter((check) => !check.ok).map((check) => check.kind).join(","));
  assert.ok(report.features.total >= 10);
  assert.match(report.html, /data-shop/);
  assert.match(report.html, /data-tabs/);
  assert.match(report.html, /data-settings/);
  assert.match(report.html, /data-blog/);
  assert.match(report.html, /data-player/);
  assert.match(report.html, /data-contact-form/);
  assert.match(report.html, /data-filter/);
  assert.match(report.html, /type="search"/);
  assert.match(report.html, /data-book/);
});

test("the page is full: six sections, a hero, a form, questions and a footer", () => {
  const report = buildUpgradeReport({ html: RICH, url: "https://baeckerei-sommer.de/", answers: ANSWERS });
  assert.equal((report.html.match(/<section class="sec"/g) || []).length, 6);
  assert.match(report.html, /class="hero"/);
  assert.match(report.html, /min-height:calc\(100svh - 72px\)/);
  assert.match(report.html, /Questions|Fragen/);
  assert.match(report.html, /<footer class="site-foot"/);
  assert.match(report.html, /data-contact-form/);
  assert.match(report.html, /data-fill|quick-facts/);
});

test("the design system is in the page and in the model prompt", () => {
  const report = buildUpgradeReport({ html: RICH, url: "https://baeckerei-sommer.de/", answers: ANSWERS });
  assert.match(report.html, /--step-4:clamp\(2\.55rem,8\.8vw,5\.4rem\)/);
  assert.match(report.html, /--measure:66ch/);
  assert.match(report.html, /--target:44px/);
  assert.match(report.html, /prefers-reduced-motion/);
  assert.match(report.html, /:focus-visible/);
  const facts = extractFacts(RICH, "https://baeckerei-sommer.de/");
  const prompt = buildWritePrompt(facts, { answers: ANSWERS });
  assert.match(prompt, /DESIGN SYSTEM/);
  assert.match(prompt, /OWNER'S ANSWERS/);
  assert.match(prompt, /full page, never a quarter page/);
  assert.match(prompt, /shop/);
});

test("the saved page carries the answers for the next rebuild", () => {
  const report = buildUpgradeReport({ html: RICH, url: "https://baeckerei-sommer.de/", answers: ANSWERS });
  const page = extractPage(report.html, "https://baeckerei-sommer.de/");
  assert.equal(page.savedAnswers.colours, "new");
  assert.equal(page.savedAnswers.tone, "bold");
  assert.deepEqual(page.savedAnswers.features, ANSWERS.features);
  const again = buildUpgradeReport({ html: report.html, url: "https://baeckerei-sommer.de/" });
  assert.equal(again.answers.colours, "new");
  assert.equal(again.answers.brief, ANSWERS.brief);
});

test("a new palette is not the old accent, and the old logo stays when asked", () => {
  const report = buildUpgradeReport({ html: RICH, url: "https://baeckerei-sommer.de/", answers: { ...ANSWERS, visuals: "keep" } });
  assert.match(report.html, /logo\.png/);
  assert.notEqual(report.brand.accent, "#294cae");
  const fresh = buildUpgradeReport({ html: RICH, url: "https://baeckerei-sommer.de/", answers: { ...ANSWERS, visuals: "new" } });
  assert.doesNotMatch(fresh.html, /logo\.png/);
  assert.doesNotMatch(fresh.html, /backstube\.jpg/);
});

test("the model path returns the answers and the feature proof", async () => {
  const result = await upgradeWithAi({ html: RICH, url: "https://baeckerei-sommer.de/", answers: ANSWERS });
  assert.equal(result.mode, "rules");
  assert.equal(result.answers.colours, "new");
  assert.equal(result.answers.tone, "bold");
  assert.ok(result.features.total >= 10);
  assert.equal(result.features.ok, true, result.features.checks.filter((check) => !check.ok).map((check) => check.kind).join(","));
});

test("providers run NVIDIA, then Gemini, then OpenRouter, with a 60 s cap", () => {
  assert.equal(MODEL_TIMEOUT_MS, 60_000);
  const plan = providerPlan({ nvidia: "n", gemini: "g", openrouter: "o", openai: "a" });
  assert.deepEqual(plan.map((item) => item.id), ["nvidia", "gemini", "openrouter", "openai"]);
  assert.deepEqual(providerPlan({ gemini: "g" }).map((item) => item.id), ["gemini"]);
  assert.deepEqual(providerPlan({}), []);
});
