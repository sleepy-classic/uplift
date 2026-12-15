import { DOMParser } from "linkedom";
globalThis.DOMParser = DOMParser;
const { checkPhone } = await import("../docs/assets/js/phone.js");
for (const url of ["https://www.berkshirehathaway.com/", "http://info.cern.ch/", "https://www.drudgereport.com/", "https://www.gnu.org/"]) {
  try {
    const html = await (await fetch(url, { headers: { "user-agent": "Mozilla/5.0 UpliftCheck" } })).text();
    const { results, unjudged } = checkPhone({ html, url, lang: "en" });
    console.log(url, "|", results.filter((r) => !r.passed).map((r) => r.id).join(",") || "all pass", "| not judged:", Object.keys(unjudged).join(",") || "-");
  } catch (e) { console.log(url, "ERR", e.message); }
}
