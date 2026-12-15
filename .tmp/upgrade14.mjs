import { writeFile, mkdir } from "node:fs/promises";
import { DOMParser } from "linkedom";
globalThis.DOMParser = DOMParser;
const { buildUpgradeReport } = await import("../shared/upgrade.js");
const { checkAccessibility } = await import("../docs/assets/js/a11y.js");
const { checkTemplate } = await import("../docs/assets/js/template.js");
const { gzipSync } = await import("node:zlib");

const SITES = [
  { slug: "plain", url: "https://stonehousebakery.co.uk/" },
  { slug: "template", url: "https://advancedplumbingca.com/" },
  { slug: "good", url: "https://bakeryonthewater.co.uk/" },
];
await mkdir("proof/piece14", { recursive: true });
const out = [];
for (const site of SITES) {
  const res = await fetch(site.url, { headers: { "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36", accept: "text/html" } });
  const html = await res.text();
  const report = buildUpgradeReport({ html, url: site.url, finalUrl: site.url, engine: "rules", version: "1.48.8", answers: null });
  const after = report.html;
  await writeFile(`proof/piece14/${site.slug}-after.html`, after);
  const rows = (list) => list.filter((e) => !e.passed).map((e) => e.id);
  const attr = (name) => (after.match(new RegExp(`data-${name}="([^"]+)"`)) || [])[1] || "";
  const heroFoot = (after.match(/<div class="hero-foot">([\s\S]*?)<\/div><\/div>/) || [])[1] || "";
  out.push({
    slug: site.slug, url: site.url,
    accent: report.brand?.accent, dark: report.brand?.dark, logo: report.brand?.logo?.src || null,
    eyebrow: attr("eyebrow"), nav: attr("nav"), foot: attr("foot"),
    heroFoot: heroFoot.replace(/<[^>]+>/g, " | ").replace(/\s+/g, " ").slice(0, 220),
    scoreBefore: report.scoreBefore, scoreAfter: report.scoreAfter,
    a11yBefore: rows(checkAccessibility({ html, url: site.url })), a11yAfter: rows(checkAccessibility({ html: after, url: site.url })),
    tplBefore: rows(checkTemplate({ html, url: site.url })), tplAfter: rows(checkTemplate({ html: after, url: site.url })),
    beforeBytes: html.length, afterBytes: after.length, beforeGzip: gzipSync(html).length, afterGzip: gzipSync(after).length,
    changes: report.changes.map((c) => c.what),
  });
}
console.log(JSON.stringify(out, null, 1));
