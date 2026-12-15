import { DOMParser } from "linkedom";
globalThis.DOMParser = DOMParser;
const { checkPhone } = await import("../docs/assets/js/phone.js");
for (const url of ["https://stonehousebakery.co.uk/", "https://advancedplumbingca.com/"]) {
  const html = await (await fetch(url, { headers: { "user-agent": "Mozilla/5.0 UpliftCheck" } })).text();
  const { images } = checkPhone({ html, url, lang: "en" });
  console.log("\n==", url, images.length, "images without srcset");
  for (const img of images) {
    const abs = new URL(img.src, url).href;
    try {
      const r = await fetch(abs, { method: "HEAD" });
      console.log("  ", Math.round(Number(r.headers.get("content-length")) / 1024), "KB", abs.slice(0, 90));
    } catch (e) { console.log("   ?", abs.slice(0, 90), e.message); }
  }
}
