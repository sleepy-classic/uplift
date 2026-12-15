import { DOMParser } from "linkedom";
import { readFile } from "node:fs/promises";
globalThis.DOMParser = DOMParser;
const { extractPage, buildUpgradeReport } = await import("../shared/upgrade.js");
for (const [slug, url] of [["template","https://advancedplumbingca.com/"],["good","https://bakeryonthewater.co.uk/"]]) {
  const html = await readFile(`/tmp/${slug}.html`, "utf8");
  const page = extractPage(html, url, url);
  console.log("==", slug, "images:", page.images.length, "brand:", JSON.stringify(page.images.slice(0,3).map(i=>({src:i.src.slice(0,90),w:i.width,h:i.height,alt:i.alt}))));
  const out = await readFile(`docs/proof13/${slug}-after.html`, "utf8");
  const imgs = [...out.matchAll(/<img[^>]*>/g)].map(m=>m[0].slice(0,140));
  console.log("after imgs:", imgs.length); imgs.slice(0,4).forEach(t=>console.log("  ", t));
}
