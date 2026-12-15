import { DOMParser } from "linkedom";
globalThis.DOMParser = DOMParser;
const { checkPhone, phoneFindingText } = await import("../docs/assets/js/phone.js");
const { biggest } = await import("../docs/assets/js/rank.js");
const sites = ["https://stonehousebakery.co.uk/", "https://advancedplumbingca.com/"];
for (const url of sites) {
  const html = await (await fetch(url, { headers: { "user-agent": "Mozilla/5.0 UpliftCheck" } })).text();
  const { results, unjudged, images } = checkPhone({ html, url, lang: "en" });
  console.log("\n==", url, "html", Math.round(new TextEncoder().encode(html).length / 1024), "KB");
  for (const r of results) {
    console.log(` ${r.passed ? "pass" : "FAIL"} ${r.id}: ${r.title}`);
    for (const item of r.items.slice(0, 2)) console.log(`    ${item.selector} — ${item.detail}`);
  }
  console.log(" not judged:", Object.keys(unjudged).join(",") || "none", "| images without srcset:", images.length);
  const fails = results.filter((r) => !r.passed).map((r) => ({ id: r.id, text: phoneFindingText(r, "en") }));
  console.log(" biggest phone problem:", biggest(fails)?.text || "none");
}
