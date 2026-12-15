import { DOMParser } from "linkedom";
globalThis.DOMParser = DOMParser;
const { fetchStylesheets } = await import("../shared/cssfetch.js");
for (const url of process.argv.slice(2)) {
  try {
    const res = await fetch(url, { headers: { "user-agent": "UpliftBot/1.1" }, redirect: "follow" });
    const html = await res.text();
    const styles = await fetchStylesheets(html, res.url || url);
    const cross = styles.skipped.filter((s) => s.reason === "cross-origin");
    console.log(url, "| read", styles.sheets.length, "| cross-origin", cross.length, cross.slice(0, 2).map((c) => c.url.slice(0, 60)).join(", "));
  } catch (e) { console.log(url, "ERR", e.message); }
}
