// Uplift — one plain honesty line about AI on the result page and customer mail.
// Generated customer pages stay free of AI labels.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { fillTemplate } from "../shared/mail.js";
import { MAIL_TEMPLATES } from "../shared/mail-templates.js";
import { buildUpgradeReport } from "../shared/upgrade.js";
import { createSite } from "../shared/build.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

const EN_NOTE = "Text and layout were generated with AI. Read and edit it before you publish.";
const DE_NOTE = "Text und Gestaltung wurden mit KI erstellt. Lesen und bearbeiten Sie sie, bevor Sie veröffentlichen.";

test("the result page carries the AI note as static HTML beside the publish and download actions", async () => {
  const html = await read("docs/result.html");
  const note = /<p class="small muted" data-ai-note>([^<]+)<\/p>/.exec(html);
  assert.ok(note, "the result page needs one static AI note");
  assert.equal(note[1], EN_NOTE);
  assert.doesNotMatch(note[0], /data-i18n/, "the note is static text, not a dictionary key");

  const at = html.indexOf("data-ai-note");
  assert.ok(at > html.indexOf("data-ready-card"), "the note sits with the built page result");
  assert.ok(at < html.indexOf('<div class="upgrade-actions">'), "the note comes before the action row");
  assert.ok(at < html.indexOf("data-publish-upgrade"), "the note comes before the publish button");
  assert.ok(at < html.indexOf("data-upgrade-download"), "the note comes before the code download");
  assert.ok(at < html.indexOf("data-upgrade-copy"), "the note comes before the code copy");

  for (const file of ["docs/assets/js/result.js", "docs/assets/js/pages/result.min.js"]) {
    const js = await read(file);
    assert.equal(js.includes(EN_NOTE), false, `${file} keeps the note in HTML, not in a JS string`);
  }
});

test("the customer mail template includes the same AI line in English and German without new links", async () => {
  const html = await read("mail/waitlist.html");
  const paragraphs = [...html.matchAll(/<p\b[^>]*>([^<]*)<\/p>/g)].map((match) => match[1]);
  assert.ok(paragraphs.includes(EN_NOTE), "the mail has the English AI line");
  assert.ok(paragraphs.includes(DE_NOTE), "the mail has the German AI line");
  assert.equal((html.match(/<a\b/gi) || []).length, 1, "the mail keeps only its existing unsubscribe link");
  assert.equal((html.match(/href\s*=/gi) || []).length, 1, "the AI line adds no link");

  assert.ok(MAIL_TEMPLATES.waitlist.includes(EN_NOTE), "the bundled mail carries the English line");
  assert.ok(MAIL_TEMPLATES.waitlist.includes(DE_NOTE), "the bundled mail carries the German line");
  const filled = fillTemplate(MAIL_TEMPLATES.waitlist, {
    email: "owner@shop.de",
    siteUrl: "https://uplift-nro00c.freebuff.site",
  });
  assert.ok(filled.includes(EN_NOTE));
  assert.ok(filled.includes(DE_NOTE));

  const fn = await read("supabase/functions/upl-mail/index.ts");
  assert.ok(fn.includes(EN_NOTE), "the upl-mail edge function carries the English line");
  assert.ok(fn.includes(DE_NOTE), "the upl-mail edge function carries the German line");
});

test("generated customer pages carry no AI label", async () => {
  const source = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Bloom Bakery</title><meta name="description" content="Fresh bread in Leipzig, open every morning."></head><body><h1>Bloom Bakery</h1><p>Fresh bread and rolls in Leipzig, open 6:30 to 18:00. Call 0341 123456 or write to hello@bloom.example.</p><p><a href="tel:+49341123456">0341 123456</a></p></body></html>`;
  const report = buildUpgradeReport({ html: source, url: "https://bloom.example/" });
  assert.equal(report.html.includes("data-ai-note"), false, "upgraded pages have no AI note attribute");
  assert.equal(report.html.includes(EN_NOTE), false, "upgraded pages have no English AI note");
  assert.equal(report.html.includes(DE_NOTE), false, "upgraded pages have no German AI note");
  assert.doesNotMatch(report.html, /generated with AI|mit KI erstellt/i);

  for (const lang of ["en", "de"]) {
    const brief = lang === "de"
      ? "eine Bäckerei in Leipzig, dunkles Brot, geöffnet 6:30 bis 18:00, Vorbestellungen"
      : "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders";
    const site = createSite({ brief, style: "brand", language: lang });
    const output = Object.values(site.files).join("\n");
    assert.equal(output.includes("data-ai-note"), false, `${lang} built pages have no AI note attribute`);
    assert.equal(output.includes(EN_NOTE), false, `${lang} built pages have no English AI note`);
    assert.equal(output.includes(DE_NOTE), false, `${lang} built pages have no German AI note`);
    assert.doesNotMatch(output, /generated with AI|mit KI erstellt/i);
  }
});
