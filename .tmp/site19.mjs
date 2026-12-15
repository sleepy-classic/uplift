const { extractPage } = await import("../shared/upgrade.js");
for (const url of process.argv.slice(2)) {
  const res = await fetch(url, { headers: { "user-agent": "UpliftBot/1.1" }, redirect: "follow" });
  const html = await res.text();
  const p = extractPage(html, url, res.url);
  console.log("\n=====", url);
  console.log("h1:", JSON.stringify(p.h1));
  console.log("title:", JSON.stringify(p.title));
  console.log("siteName:", JSON.stringify(p.siteName), "| host:", p.host);
  console.log("description:", JSON.stringify(p.description));
  console.log("intro:", JSON.stringify(p.intro));
  console.log("paragraphs:", p.paragraphs.slice(0, 5).map((x) => x.slice(0, 140)));
  console.log("sections:", p.sections.slice(0, 4).map((s) => s.heading + " :: " + s.paragraphs.join(" ").slice(0, 100)));
  console.log("keys:", Object.keys(p).join(","));
}
