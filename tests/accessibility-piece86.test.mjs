// Uplift — piece 86: keyboard, screen reader and reduced-motion fixes.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseHTML } from "linkedom";
import { createSite, PAGE_FILES } from "../shared/build.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

const BRIEFS = {
  bakery: {
    en: "a bakery in Leipzig, dark bread, Lindenstraße 14, 04105 Leipzig, Mon-Fri 6:30-18:00, Sat 7:00-13:00, phone 0341 123456, since 1992, 15 sorts, 3 branches",
    de: "eine Bäckerei in Leipzig, dunkles Brot, Lindenstraße 14, 04105 Leipzig, Mo-Fr 6:30-18:00, Sa 7:00-13:00, Telefon 0341 123456, seit 1992, 15 Sorten, 3 Filialen",
  },
  law: {
    en: "a law firm in Leipzig, contract law and family law, email hello@kanzlei.example",
    de: "eine Anwaltskanzlei in Leipzig, Vertragsrecht und Familienrecht, E-Mail hallo@kanzlei.example",
  },
  gym: {
    en: "a gym in Dresden, strength training and monthly pass, phone 0351 987654, open 6:00 to 22:00",
    de: "ein Fitnessstudio in Dresden, Krafttraining und Monatskarte, Telefon 0351 987654, geöffnet 6:00 bis 22:00",
  },
};

const site = (name, lang) => createSite({ brief: BRIEFS[name][lang], style: "brand", language: lang });

function contrastRatio(a, b) {
  const lum = (hex) => {
    const value = hex.replace("#", "");
    const rgb = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  };
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

test("built hours tables use real row headers in English and German", () => {
  for (const lang of ["en", "de"]) {
    const built = site("bakery", lang);
    for (const file of ["index.html", "contact.html"]) {
      const { document } = parseHTML(built.files[file]);
      const tables = [...document.querySelectorAll("table.hours-table")];
      assert.ok(tables.length >= 1, `${lang}/${file}: hours table exists`);
      for (const table of tables) {
        assert.ok(table.querySelector("caption"), `${lang}/${file}: caption exists`);
        const rows = [...table.querySelectorAll("tbody tr")];
        assert.ok(rows.length >= 6, `${lang}/${file}: day rows exist`);
        for (const row of rows) {
          const header = row.querySelector('th[scope="row"]');
          assert.ok(header, `${lang}/${file}: every hours row has a row header`);
          assert.match(header.textContent, lang === "de" ? /Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag/ : /Monday|Tuesday|Wednesday|Thursday|Friday|Saturday/);
          assert.ok(row.querySelector("td"), `${lang}/${file}: row keeps its hours cell`);
        }
      }
    }
  }
  const plain = site("gym", "en").files["index.html"];
  assert.match(plain, /<tr><th scope="row">Hours<\/th><td>6:00–22:00<\/td><\/tr>/);
  const closed = createSite({ brief: "a bakery in Leipzig, Mon-Sat 6:30-18:00, Sun closed", style: "brand", language: "en" }).files["index.html"];
  assert.match(closed, /<tr class="is-closed"><th scope="row">Sunday<\/th><td>Closed<\/td><\/tr>/);
});

test("built phone and email links all state their action", () => {
  for (const name of Object.keys(BRIEFS)) {
    for (const lang of ["en", "de"]) {
      const built = site(name, lang);
      for (const file of PAGE_FILES) {
        const html = built.files[file];
        if (!html) continue;
        const { document } = parseHTML(html);
        for (const link of document.querySelectorAll('a[href^="tel:"], a[href^="mailto:"]')) {
          const nameText = (link.getAttribute("aria-label") || link.textContent || "").replace(/\s+/g, " ").trim();
          assert.match(
            nameText,
            /(?:call|anrufen|email|e-mail)/i,
            `${name}/${lang}/${file}: ${link.getAttribute("href")} is announced as "${nameText}"`,
          );
        }
      }
    }
  }
  const bakeryEn = site("bakery", "en");
  assert.match(bakeryEn.files["index.html"], /href="tel:0341123456" aria-label="Call 0341 123456"/);
  assert.match(bakeryEn.files["contact.html"], /href="tel:0341123456" aria-label="Call 0341 123456"/);
  assert.match(bakeryEn.files["accessibility.html"], /href="tel:0341123456" aria-label="Call 0341 123456"/);
  const lawDe = site("law", "de");
  assert.match(lawDe.files["index.html"], /href="mailto:hallo@kanzlei\.example" aria-label="E-Mail an hallo@kanzlei\.example"/);
  assert.match(lawDe.files["contact.html"], /href="mailto:hallo@kanzlei\.example" aria-label="E-Mail an hallo@kanzlei\.example"/);
});

test("the built route link has an underline and a larger touch target", () => {
  const css = site("bakery", "en").files["assets/style.css"];
  assert.match(css, /\.route-link\s*\{[^}]*min-height:\s*44px[^}]*font-weight:\s*700[^}]*text-decoration:\s*underline[^}]*text-decoration-thickness:\s*2px/);
});

test("pricing badge and muted note keep 4.5:1 in both themes", async () => {
  const stage = await read("docs/assets/css/stage.css");
  assert.match(stage, /\.plan-badge\s*\{[\s\S]*?background:\s*var\(--cyan\);[\s\S]*?color:\s*var\(--accent-ink\);/);
  assert.doesNotMatch(stage, /\.plan-badge\s*\{[^}]*color:\s*#04191d/);
  assert.ok(contrastRatio("#0b6b80", "#fdfaf4") >= 4.5, "light cyan badge with light accent ink passes");
  assert.ok(contrastRatio("#6fe6ff", "#14110b") >= 4.5, "dark cyan badge with dark accent ink passes");
  assert.match(stage, /:root\[data-theme="light"\] \.pricing-note\s*\{ color: var\(--text-2\); \}/);
  assert.match(stage, /:root:not\(\[data-theme="dark"\]\) \.pricing-note\s*\{ color: var\(--text-2\); \}/);
});

test("result cards and result score labels use readable colour in both themes", async () => {
  const result = await read("docs/assets/css/result.css");
  const build = await read("docs/assets/css/build.css");
  assert.match(result, /\.score-scale\s*\{[^}]*color:\s*var\(--text\)/);
  assert.match(result, /\.score-meta\s*\{[^}]*color:\s*var\(--text\)/);
  assert.match(result, /\.result-note\s*\{[^}]*color:\s*var\(--text\)/);
  assert.match(build, /\.result-score__out\s*\{[^}]*color:\s*var\(--text-2\)/);
  const resultMin = await read("docs/assets/css/result.min.css");
  const buildMin = await read("docs/assets/css/build.min.css");
  assert.match(resultMin, /\.score-scale\{[^}]*color:var\(--text\)/);
  assert.match(resultMin, /\.result-note\{[^}]*color:var\(--text\)/);
  assert.match(buildMin, /\.result-score__out\{[^}]*color:var\(--text-2\)/);
});

test("publish and home intake inputs show their own focus outline", async () => {
  const publish = await read("docs/assets/css/publish.css");
  const uplift = await read("docs/assets/css/uplift.css");
  const publishMin = await read("docs/assets/css/publish.min.css");
  const upliftMin = await read("docs/assets/css/uplift.min.css");
  assert.match(publish, /\.publish-slug input:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--accent\)/);
  assert.match(uplift, /\.intake__input:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--accent\)/);
  assert.match(publishMin, /\.publish-slug input:focus-visible\{[^}]*outline:2px solid var\(--accent\)/);
  assert.match(upliftMin, /\.intake__input:focus-visible\{[^}]*outline:2px solid var\(--accent\)/);
});

test("reduced motion turns off the result loading spinner", async () => {
  const result = await read("docs/assets/css/result.css");
  const resultMin = await read("docs/assets/css/result.min.css");
  assert.match(result, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.skeleton-ring \{ animation: none; \}/);
  assert.match(resultMin, /@media\(prefers-reduced-motion:reduce\)\{[^}]*\.upgrade-progress__track span\{animation:none;width:100%\}[^}]*\.skeleton-ring\{animation:none\}/);
});

test("pricing and keep email errors are linked to their field and marked invalid", async () => {
  const pricingHtml = await read("docs/pricing.html");
  const pricingJs = await read("docs/assets/js/pricing.js");
  const buildHtml = await read("docs/build.html");
  const buildJs = await read("docs/assets/js/build.js");
  const { document: pricing } = parseHTML(pricingHtml);
  const email = pricing.querySelector("#plan-email");
  const msg = pricing.querySelector("#plan-email-msg");
  assert.ok(email && msg);
  assert.equal(email.getAttribute("aria-describedby"), "plan-email-msg");
  assert.equal(msg.getAttribute("role"), "status");
  assert.match(pricingJs, /email\?\.setAttribute\("aria-invalid", "true"\)/);
  const { document: build } = parseHTML(buildHtml);
  const keepEmail = build.querySelector("#keep-email");
  const keepError = build.querySelector("#keep-error");
  assert.ok(keepEmail && keepError);
  assert.equal(keepEmail.getAttribute("aria-describedby"), "keep-error");
  assert.match(buildJs, /els\.keepEmail\.setAttribute\("aria-invalid", "true"\)/);
});

test("build result page tabs use one tab stop and arrow-key movement", async () => {
  const js = await read("docs/assets/js/build.js");
  assert.match(js, /button\.tabIndex = activeFile === file \? 0 : -1;/);
  assert.match(js, /if \(!\["ArrowRight", "ArrowLeft", "Home", "End"\]\.includes\(event\.key\)\) return;/);
  assert.match(js, /next\.focus\(\);\s*next\.click\(\);/);
  assert.match(js, /trapDialogFocus\(els\.keepDialog\)/);
  assert.match(js, /function trapDialogFocus\(box\)/);
  const pricingJs = await read("docs/assets/js/pricing.js");
  const publishJs = await read("docs/assets/js/publish.js");
  assert.match(pricingJs, /trapDialogFocus\(dialog\)/);
  assert.match(publishJs, /trapDialogFocus\(dialog\)/);
});
