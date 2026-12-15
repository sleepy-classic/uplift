import { DOMParser } from "linkedom";
import { readFile } from "node:fs/promises";
globalThis.DOMParser = DOMParser;
const { extractBrand, extractPage } = await import("../shared/upgrade.js");
for (const [slug, url] of [["plain","https://stonehousebakery.co.uk/"],["template","https://advancedplumbingca.com/"],["good","https://bakeryonthewater.co.uk/"]]) {
  const html = await readFile(`/tmp/${slug}.html`, "utf8").catch(() => "");
  if (!html) { console.log(slug, "no cached html"); continue; }
  const page = extractPage(html, url, url);
  const b = extractBrand(html, page);
  console.log(slug, JSON.stringify({ accent: b.accent, dark: b.dark, bg: b.bg, logo: b.logo && b.logo.src.slice(-40), serif: b.serif }));
}
