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

await mkdir("docs/proof13", { recursive: true });
const out = [];
for (const site of SITES) {
  const res = await fetch(site.url, { headers: { "user-agent": "Mozilla/5.0 Uplift", accept: "text/html" } });
  const html = await res.text();
  const report = buildUpgradeReport({ html, url: site.url, finalUrl: site.url, engine: "rules", version: "1.48.8", answers: null });
  const after = report.html;
  await writeFile(`docs/proof13/${site.slug}-after.html`, after);
  const rows = (list) => list.filter((e) => !e.passed).map((e) => e.id);
  out.push({
    slug: site.slug, url: site.url,
    beforeStatus: res.status, beforeBytes: html.length, afterBytes: after.length,
    beforeGzip: gzipSync(html).length, afterGzip: gzipSync(after).length,
    scoreBefore: report.scoreBefore, scoreAfter: report.scoreAfter,
    a11yBefore: rows(checkAccessibility({ html, url: site.url })), a11yAfter: rows(checkAccessibility({ html: after, url: site.url })),
    tplBefore: rows(checkTemplate({ html, url: site.url })), tplAfter: rows(checkTemplate({ html: after, url: site.url })),
    changes: report.changes.map((c) => ({ id: c.id, what: c.what, why: c.why })),
    title: (report.before?.metrics?.title || "").slice(0, 80),
  });
}
console.log(JSON.stringify(out, null, 1));
