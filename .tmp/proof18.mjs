import { DOMParser } from "linkedom";
globalThis.DOMParser = DOMParser;
const { checkPhone } = await import("../docs/assets/js/phone.js");
const { checkAccessibility } = await import("../docs/assets/js/a11y.js");
const { checkTemplate } = await import("../docs/assets/js/template.js");
const { fetchStylesheets } = await import("../shared/cssfetch.js");
const { parseCss } = await import("../docs/assets/js/css-read.js");

const sites = process.argv.slice(2);
for (const url of sites) {
  const t0 = Date.now();
  const res = await fetch(url, { headers: { "user-agent": "UpliftBot/1.1" } });
  const html = await res.text();
  const styles = await fetchStylesheets(html, res.url || url);
  const ms = Date.now() - t0;
  const inlineCss = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n");
  const inlineRules = parseCss(inlineCss).length;
  const afterRules = parseCss(inlineCss + "\n" + styles.sheets.map((s) => s.text).join("\n")).length;

  const p0 = checkPhone({ html, url, lang: "en" });
  const p1 = checkPhone({ html, url, lang: "en", styles });
  const j0 = 6 - Object.keys(p0.unjudged).length;
  const j1 = 6 - Object.keys(p1.unjudged).length;

  const a0 = checkAccessibility({ html, url, lang: "en" });
  const a1 = checkAccessibility({ html, url, lang: "en", styles });
  const t0r = checkTemplate({ html, url, lang: "en" });
  const t1r = checkTemplate({ html, url, lang: "en", styles });

  console.log("\n=====", url, `(${ms} ms, html ${Math.round(new TextEncoder().encode(html).length / 1024)} KB)`);
  console.log(`stylesheets read: ${styles.sheets.length} files, ${Math.round(styles.totalBytes / 1024)} KB; skipped: ${styles.skipped.map((s) => s.reason + " " + s.url.slice(0, 50)).join(", ") || "none"}`);
  console.log(`rules: inline ${inlineRules} -> with files ${afterRules}`);
  console.log(`phone judged: ${j0}/6 -> ${j1}/6 | not judged before: ${Object.keys(p0.unjudged).join(",") || "-"} | after: ${Object.keys(p1.unjudged).join(",") || "-"}`);
  for (const r of p1.results) {
    const b = p0.results.find((x) => x.id === r.id);
    if (b.passed !== r.passed) console.log(`  CHANGED phone ${r.id}: ${b.passed ? "pass" : "fail"} -> ${r.passed ? "pass" : "fail"} | ${r.items.slice(0, 2).map((i) => i.selector + " " + i.detail).join(" || ")}`);
  }
  for (const r of a1) {
    const b = a0.find((x) => x.id === r.id);
    if (b.passed !== r.passed) console.log(`  CHANGED a11y ${r.id}: pass -> FAIL | ${r.items.slice(0, 2).map((i) => i.selector + " " + i.detail).join(" || ")}`);
  }
  for (const r of t1r) {
    const b = t0r.find((x) => x.id === r.id);
    if (b.passed !== r.passed) console.log(`  CHANGED template ${r.id}: pass -> FAIL | ${r.items.slice(0, 1).map((i) => i.selector + " " + i.detail).join(" || ")}`);
  }
}
