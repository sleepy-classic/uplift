const { extractPage } = await import("../shared/upgrade.js");
for (const url of process.argv.slice(2)) {
  const res = await fetch(url, { headers: { "user-agent": "UpliftBot/1.1" }, redirect: "follow" });
  const p = extractPage(await res.text(), url, res.url);
  console.log(url, "| addressLines:", JSON.stringify(p.addressLines), "| hours:", JSON.stringify((p.hoursLines || []).slice(0, 2)), "| media:", JSON.stringify(p.media));
}
