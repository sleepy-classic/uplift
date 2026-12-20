// Uplift — piece 79: every built site has page rhythm. Two brand surfaces that
// alternate, one accent colour for one headline word and the main button, and
// one shape rule across every button, card and badge.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createSite, PAGE_FILES } from "../shared/build.js";
import {
  RHYTHM_VERSION,
  SHAPE_RULES,
  rhythmFor,
  rhythmPairs,
  rhythmPasses,
  chooseShape,
} from "../shared/rhythm.js";
import { BUILD_STYLES } from "../shared/build.js";
import { contrastRatio } from "../shared/design.js";

const root = path.resolve(import.meta.dirname, "..");
const BRIEFS = {
  bakery: "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders",
  law: "a law firm in Berlin, contract law, employment law, open Monday to Friday",
  gym: "a gym in Hamburg, strength training, classes, open 6:00 to 22:00",
};
const LEGAL = ["impressum.html", "datenschutz.html"];

function classesOf(html, tag) {
  return [...html.matchAll(new RegExp(`<${tag}\\b[^>]*class="([^"]*)"`, "gi"))]
    .map((match) => match[1]);
}

function surfacesOf(html) {
  return classesOf(html, "section")
    .map((value) => value.split(/\s+/).find((token) => /^surface-[ab]$/.test(token)) || "")
    .filter(Boolean);
}

test("the rhythm module exposes a deterministic decision with valid shape rules", () => {
  assert.equal(RHYTHM_VERSION, 1);
  assert.deepEqual(SHAPE_RULES, ["square", "rounded", "cut"]);
  const site = createSite({ brief: BRIEFS.bakery, style: "brand", language: "en", salt: "rhythm-a" });
  const again = createSite({ brief: BRIEFS.bakery, style: "brand", language: "en", salt: "rhythm-a" });
  assert.deepEqual(site.rhythm, again.rhythm);
  assert.equal(site.rhythm.version, 1);
  assert.ok(["light", "dark"].includes(site.rhythm.start));
  assert.ok(["square", "rounded", "cut"].includes(site.rhythm.shape.key));
  assert.ok(site.files["assets/style.css"].includes(`--shape-radius: ${site.rhythm.shape.radius};`));
  assert.ok(site.files["assets/style.css"].includes(`--shape-cut: ${site.rhythm.shape.cut};`));
});

test("the shape rule comes from the brief and stays one of the three rules", () => {
  assert.equal(chooseShape(BRIEFS.law).key, "square");
  assert.equal(chooseShape(BRIEFS.gym).key, "rounded");
  assert.equal(chooseShape(BRIEFS.bakery).key, "cut");
  for (const brief of [...Object.values(BRIEFS), "a florist in Bonn", "an accountant in Köln"]) {
    const shape = chooseShape(brief);
    assert.ok(["square", "rounded", "cut"].includes(shape.key));
    if (shape.key === "rounded") {
      const px = Number.parseInt(shape.radius, 10);
      assert.ok(px >= 8 && px <= 12, `radius ${shape.radius} is between 8 and 12 px`);
    } else {
      assert.equal(shape.radius, "0px");
    }
    if (shape.key === "cut") {
      assert.match(shape.cut, /^polygon\(/);
      assert.equal(shape.angle, 45);
    } else {
      assert.equal(shape.cut, "none");
    }
  }
});

test("surfaces always alternate on home and inner pages, and hero and final CTA share the start surface", () => {
  for (const [name, brief] of Object.entries(BRIEFS)) {
    const site = createSite({ brief, style: "brand", language: "en", salt: `alt-${name}` });
    const home = site.files["index.html"];
    const surfaces = surfacesOf(home);
    assert.ok(surfaces.length >= 5, `${name}: home has at least five surface sections`);
    assert.equal(surfaces[0], "surface-a", `${name}: home starts on surface a`);
    assert.equal(surfaces[surfaces.length - 1], "surface-a", `${name}: final CTA closes on the start surface`);
    for (let index = 1; index < surfaces.length; index += 1) {
      assert.notEqual(surfaces[index], surfaces[index - 1], `${name}: home section ${index} alternates`);
    }
    for (const file of ["services.html", "about.html", "contact.html", "accessibility.html"]) {
      const seq = surfacesOf(site.files[file]);
      assert.ok(seq.length >= 3, `${name} ${file}: has three surface sections`);
      assert.equal(seq[0], "surface-a");
      assert.equal(seq[seq.length - 1], "surface-a");
      for (let index = 1; index < seq.length; index += 1) {
        assert.notEqual(seq[index], seq[index - 1], `${name} ${file}: section ${index} alternates`);
      }
    }
  }
});

test("legal pages stay on one quiet surface", () => {
  for (const lang of ["en", "de"]) {
    const brief = lang === "de"
      ? "eine Bäckerei in Leipzig, dunkles Brot, geöffnet 6:30 bis 18:00, Vorbestellungen"
      : BRIEFS.bakery;
    const site = createSite({ brief, style: "brand", language: lang, salt: "legal-quiet" });
    for (const file of LEGAL) {
      const html = site.files[file];
      assert.match(html, /<body class="page-legal">/, `${lang} ${file}: marked as a legal page`);
      assert.match(html, /<main id="main" class="quiet-surface">/, `${lang} ${file}: one quiet surface`);
      assert.equal(surfacesOf(html).length, 0, `${lang} ${file}: no alternating surface sections`);
      assert.doesNotMatch(html, /surface-b/, `${lang} ${file}: no second surface`);
      assert.doesNotMatch(html, /class="accent-word"/, `${lang} ${file}: legal pages stay quiet`);
      assert.doesNotMatch(html, /class="button"/, `${lang} ${file}: no accent button`);
    }
  }
});

test("one accent marks at most one word in a headline and the single main button only", () => {
  for (const [name, brief] of Object.entries(BRIEFS)) {
    const site = createSite({ brief, style: "brand", language: "en", salt: `accent-${name}` });
    for (const file of PAGE_FILES) {
      const html = site.files[file];
      for (const match of html.matchAll(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
        const inner = match[2];
        const count = (inner.match(/class="accent-word"/g) || []).length;
        assert.ok(count <= 1, `${name} ${file}: at most one accent word in a headline`);
        if (count) assert.match(inner, /^[^<]*<span class="accent-word">[^<]+<\/span>[^<]*$/, `${name} ${file}: accent wraps one word`);
      }
      const buttons = (html.match(/class="button"/g) || []).length;
      if (LEGAL.includes(file)) assert.equal(buttons, 0, `${name} ${file}: legal has no main button`);
      else assert.equal(buttons, 1, `${name} ${file}: exactly one main button`);
    }
    const home = site.files["index.html"];
    assert.match(home, /<h1>[^<]*<span class="accent-word">[^<]+<\/span>[^<]*<\/h1>/, `${name}: hero headline carries one accent word`);
    const button = home.match(/<a class="button"[^>]*>/)?.[0] || "";
    assert.match(button, /href="contact\.html"/, `${name}: main button is the contact call to action`);
    assert.doesNotMatch(home, /class="[^"]*button[^"]*"[^>]*>[\s\S]*?class="button"/, `${name}: only one main button`);
  }
});

test("generated CSS uses the accent only for the accent word and the main button, and one shape rule everywhere", () => {
  const site = createSite({ brief: BRIEFS.gym, style: "solar", language: "en", salt: "shape-solar" });
  const css = site.files["assets/style.css"];
  const accentUses = [...css.matchAll(/([^{}]+)\{[^{}]*var\(--accent\)[^{}]*\}/g)].map((match) => match[1].trim());
  for (const selector of accentUses) {
    assert.ok(
      selector.includes(".button") || selector.includes(".accent-word"),
      `accent CSS is limited to the main button and accent word: ${selector}`,
    );
  }
  for (const selector of [".button", ".card", ".fact-card", ".badge", ".brand-mark", ".legal-card", ".media"]) {
    assert.ok(css.includes(selector), `shape rule lists ${selector}`);
  }
  const shapeRule = css.match(/([^{}]+)\{[^{}]*border-radius: var\(--shape-radius\); clip-path: var\(--shape-cut\);[^{}]*\}/)?.[1] || "";
  for (const selector of [".button", ".card", ".fact-card", ".badge", ".brand-mark", ".legal-card", ".media"]) {
    assert.ok(shapeRule.includes(selector), `${selector} shares the one shape rule`);
  }
  assert.doesNotMatch(css, /border-radius:\s*(?:999px|50%|var\(--radius\))/, "no pill, circle or old radius in generated CSS");
  assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*animation:\s*none\s*!important/);
  assert.doesNotMatch(css, /section-alt/, "no alternate surface shortcut");
});

test("every surface contrast pair passes, including ink, muted text, accent and button text", () => {
  const briefs = Object.values(BRIEFS);
  for (const style of BUILD_STYLES) {
    const site = createSite({ brief: briefs[0], style: style.key, language: "en", salt: `pairs-${style.key}` });
    assert.ok(rhythmPasses(site.rhythm), `${style.key}: rhythm passes`);
    for (const pair of rhythmPairs(site.rhythm)) {
      assert.ok(contrastRatio(pair.fg, pair.bg) >= pair.min, `${style.key}: ${pair.name}`);
    }
    assert.ok(contrastRatio(site.rhythm.surfaces.a.ink, site.rhythm.surfaces.a.background) >= 7);
    assert.ok(contrastRatio(site.rhythm.surfaces.b.ink, site.rhythm.surfaces.b.background) >= 7);
    assert.ok(contrastRatio(site.rhythm.surfaces.a.muted, site.rhythm.surfaces.a.background) >= 4.5);
    assert.ok(contrastRatio(site.rhythm.surfaces.b.muted, site.rhythm.surfaces.b.background) >= 4.5);
    assert.ok(contrastRatio(site.rhythm.accent.colour, site.rhythm.surfaces.a.background) >= 4.5);
    assert.ok(contrastRatio(site.rhythm.accent.colour, site.rhythm.surfaces.b.background) >= 4.5);
  }
  const darkAccent = createSite({ brief: briefs[0], style: "brand", language: "en", seed: "#1f6b4a", salt: "fallback" });
  assert.ok(rhythmPasses(darkAccent.rhythm));
  assert.equal(darkAccent.rhythm.mode, "two-light", "a darker surface that fails contrast falls back to two light tints");
  assert.equal(darkAccent.rhythm.surfaces.a.role, "light");
  assert.equal(darkAccent.rhythm.surfaces.b.role, "light");
});

test("the rhythm report is plain words, has no jargon, and appears on the result page", async () => {
  for (const [name, brief] of Object.entries(BRIEFS)) {
    const site = createSite({ brief, style: "brand", language: "en", salt: `plain-${name}` });
    const plain = site.rhythm.report.plain;
    assert.match(plain, /(?:Two|A light)[^.]*accent[^.]*corners\.$/, `${name}: plain sentence names surfaces, accent and corners`);
    assert.doesNotMatch(plain + " " + site.rhythm.report.detail, /\b(?:radius|clip-path|polygon|WCAG|HSL|RGB|hex|token|CSS|contrast ratio|palette)\b/i, `${name}: no jargon`);
    assert.ok(plain.includes("corner"), `${name}: names the shape in plain words`);
    assert.ok(site.rhythm.report.de.includes("Akzent"), `${name}: German report is plain`);
    assert.doesNotMatch(site.rhythm.report.de, /\b(?:Radius|Clip-Path|Polygon|WCAG|HSL|RGB|Hex|Token|CSS|Kontrastverhältnis|Palette)\b/i);
  }
  const html = await readFile(path.join(root, "docs/build.html"), "utf8");
  const js = await readFile(path.join(root, "docs/assets/js/build.js"), "utf8");
  const css = await readFile(path.join(root, "docs/assets/css/uplift.css"), "utf8");
  assert.match(html, /data-rhythm-line/);
  assert.match(js, /function renderRhythm\(/);
  assert.match(js, /build\?\.rhythm\?\.report/);
  assert.match(js, /els\.rhythmLine\.textContent = text/);
  assert.match(css, /\.result-rhythm/);
});
