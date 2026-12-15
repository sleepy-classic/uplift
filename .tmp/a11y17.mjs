import { DOMParser } from "linkedom";
globalThis.DOMParser = DOMParser;
const { checkAccessibility } = await import("../docs/assets/js/a11y.js");
const { checkTemplate } = await import("../docs/assets/js/template.js");
for (const url of ["https://stonehousebakery.co.uk/", "https://advancedplumbingca.com/"]) {
  const html = await (await fetch(url, { headers: { "user-agent": "Mozilla/5.0 UpliftCheck" } })).text();
  const a = checkAccessibility({ html, url, lang: "en" });
  const t = checkTemplate({ html, url, lang: "en" });
  console.log("\n==", url);
  for (const r of a) if (!r.passed) console.log(" a11y FAIL", r.id, r.items.slice(0,2).map(i=>i.selector+" "+i.detail).join(" | "));
  for (const r of t) if (!r.passed) console.log(" template FAIL", r.id, r.items.slice(0,1).map(i=>i.selector+" "+i.detail).join(" | "));
}
