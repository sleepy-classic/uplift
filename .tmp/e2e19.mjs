const { buildUpgradeReport } = await import("../shared/upgrade.js");
for (const url of process.argv.slice(2)) {
  const res = await fetch(url, { headers: { "user-agent": "UpliftBot/1.1" }, redirect: "follow" });
  const html = await res.text();
  const report = buildUpgradeReport({ html, url, finalUrl: res.url, plan: { h1: "Trusted Local Experts — The Best in Town", intro: "We are a trusted, passionate team. We pride ourselves on high quality work.", sections: [{ heading: "About us", paragraphs: ["We are the best in the region and serve hundreds of customers since 1985."] }] } });
  const h1 = (report.html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "";
  const lede = (report.html.match(/<p class="hero-lede">([\s\S]*?)<\/p>/i) || [])[1] || "";
  console.log("\n==", url);
  console.log("  rebuilt h1 :", JSON.stringify(h1.replace(/<[^>]+>/g, "")));
  console.log("  rebuilt lede:", JSON.stringify(lede.replace(/<[^>]+>/g, "")));
  console.log("  old h1 in html:", report.html.includes("Trusted Local Experts"), "| old section text:", report.html.includes("hundreds"));
}
