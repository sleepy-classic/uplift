import { DOMParser } from "linkedom";
globalThis.DOMParser = DOMParser;
const { checkPhone, phoneFindingText, judgeImages } = await import("../docs/assets/js/phone.js");
const { checkAccessibility } = await import("../docs/assets/js/a11y.js");
const { biggest, rankOf } = await import("../docs/assets/js/rank.js");
const sites = ["https://stonehousebakery.co.uk/", "https://advancedplumbingca.com/"];
for (const url of sites) {
  const html = await (await fetch(url, { headers: { "user-agent": "Mozilla/5.0 UpliftCheck" } })).text();
  const phone = checkPhone({ html, url, lang: "en" });
  const sizes = [];
  for (const img of phone.images) {
    try { const r = await fetch(new URL(img.src, url).href, { method: "HEAD" }); sizes.push(Number(r.headers.get("content-length")) || null); }
    catch { sizes.push(null); }
  }
  const judged = judgeImages(phone.images, sizes);
  const list = [];
  for (const r of phone.results) {
    if (r.id === "images") { if (!judged.passed) list.push({ id: "images", text: `Images that fit a phone. ${judged.items[0].detail}` }); continue; }
    if (!r.passed) list.push({ id: r.id, text: phoneFindingText(r, "en") });
  }
  for (const r of checkAccessibility({ html, url, lang: "en" })) {
    if (!r.passed) list.push({ id: r.id, text: r.title.replace(/\s*\([^)]*\)\s*$/, "") });
  }
  list.push({ id: "label", text: "5 form fields have no label" });
  console.log("\n==", url);
  console.log("  candidates:", list.map((i) => `${i.id}(${rankOf(i.id)})`).join(", "));
  console.log("  biggest:", biggest(list)?.text);
}
