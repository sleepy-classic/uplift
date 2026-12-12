// Local demo only. Fetches three real pages and runs the real upgrade engine.
// The model answer is a local fixture built only from the page's own facts, so
// the strict check, the renderer and both screen sizes can be checked without a
// live model key. Replace the fixture with the deployed function for the real
// AI path.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { extractFacts, upgradeWithAi } from "../shared/ai.js";
import { FALLBACK_NOTE, applySections } from "../shared/sections.js";
import { buildRulesPlan, extractBrand, extractPage, renderUpgrade } from "../shared/upgrade.js";

const SITES = [
  ["baeckerei-sommer", "https://www.baeckerei-sommer.de/"],
  ["dachdecker-innung", "https://www.dachdecker-innung.de/"],
  ["elektro-meyer", "https://www.elektro-meyer.de/"],
];

function fixtureSections(facts) {
  const lang = String(facts.lang || "en").slice(0, 2);
  const sections = [];
  if (facts.prices.length) {
    sections.push({
      type: "services",
      label: lang === "de" ? "Aus dem Angebot" : "From the offer",
      headline: lang === "de" ? "Das können Sie bestellen" : "What you can order",
      lines: facts.prices.slice(0, 5),
    });
  }
  if (facts.hours.length) {
    sections.push({
      type: "hours",
      label: lang === "de" ? "Wann wir da sind" : "When we are here",
      headline: lang === "de" ? "Unsere Zeiten" : "Our times",
      lines: facts.hours.slice(0, 5),
    });
  }
  if (facts.addresses.length) {
    sections.push({
      type: "location",
      label: lang === "de" ? "Mitten in der Stadt" : "In town",
      headline: lang === "de" ? "So kommen Sie zu uns" : "How to reach us",
      lines: facts.addresses.slice(0, 2),
    });
  }
  if (facts.paragraphs.length >= 3) {
    sections.push({
      type: "steps",
      label: lang === "de" ? "So läuft es" : "How it works",
      headline: lang === "de" ? "So läuft es" : "How it works",
      lines: facts.paragraphs.filter((line) => line.length < 160).slice(0, 3),
    });
  }
  const phone = facts.phones[0];
  if (phone) {
    sections.push({
      type: "cta",
      label: lang === "de" ? "Ein Anruf genügt" : "One call",
      headline: lang === "de" ? "Sprechen Sie mit uns" : "Talk to us",
      lines: [lang === "de" ? "Rufen Sie uns an, wir helfen gern." : "Call us, we are glad to help.", phone],
    });
  }
  return { sections };
}

const outDir = path.join(process.cwd(), "docs/example/sections");
await mkdir(outDir, { recursive: true });

for (const [slug, url] of SITES) {
  const response = await fetch(url, {
    redirect: "follow",
    headers: { "user-agent": "Mozilla/5.0 (compatible; Uplift/1.25; local check)" },
  });
  const html = await response.text();
  const finalUrl = response.url || url;
  const facts = extractFacts(html, url, finalUrl);
  const page = extractPage(html, url, finalUrl);
  const cleanHtml = renderUpgrade(buildRulesPlan(page), page, { html, brand: extractBrand(html, page), version: "1.38.0" }).html;
  const result = await upgradeWithAi({
    html,
    url,
    finalUrl,
    style: "brand",
    version: "1.38.0",
    callModel: async (_prompt, meta) => {
      if (meta.kind === "sections") return JSON.stringify(fixtureSections(facts));
      return cleanHtml;
    },
  });
  const file = path.join(outDir, `${slug}.html`);
  await writeFile(file, applySections(cleanHtml, result.sections, facts));
  console.log(slug, result.mode, result.sections.length, result.sections.map((section) => section.type).join(","), result.scoreAfter, file);
}

// One page with the model off, showing the exact fallback line.
const [slug, url] = SITES[0];
const response = await fetch(url, { redirect: "follow", headers: { "user-agent": "Mozilla/5.0 (compatible; Uplift/1.25; local check)" } });
const html = await response.text();
const finalUrl = response.url || url;
const page = extractPage(html, url, finalUrl);
const cleanHtml = renderUpgrade(buildRulesPlan(page), page, { html, brand: extractBrand(html, page), version: "1.38.0" }).html;
const note = `<div style="max-width:900px;margin:24px auto 0;padding:14px 18px;border:1px solid rgba(120,80,30,.35);border-radius:14px;background:#fbf4e6;color:#3a2a12;font:500 15px/1.5 system-ui,sans-serif">${FALLBACK_NOTE}</div>`;
const withNote = cleanHtml.replace(/<main\b[^>]*>/i, (match) => `${match}${note}`);
await writeFile(path.join(outDir, "fallback.html"), withNote);
console.log("fallback", path.join(outDir, "fallback.html"));
