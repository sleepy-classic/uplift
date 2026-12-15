const { extractPage, buildRulesPlan } = await import("../shared/upgrade.js");
const { buildHeadline, guardPlan } = await import("../shared/copy-guard.js");
for (const url of process.argv.slice(2)) {
  const res = await fetch(url, { headers: { "user-agent": "UpliftBot/1.1" }, redirect: "follow" });
  const page = extractPage(await res.text(), url, res.url);
  const original = page.h1;
  const h = buildHeadline(page);
  console.log("\n=====", url);
  console.log("original headline:", JSON.stringify(original));
  console.log("new headline     :", JSON.stringify(h.text), "(" + h.kind + ")");
  for (const p of h.parts) console.log("   part", JSON.stringify(p.text), "<-", p.from);
  const rules = buildRulesPlan(page);
  const guarded = guardPlan({ ...rules, intro: "We are a trusted, passionate team dedicated to high quality work. We pride ourselves on your journey. We bake fresh bread every morning in our shop on Lantsbery Drive. We have 25 years of experience and serve hundreds of happy customers." , sections: rules.sections }, page);
  console.log("intro before:", JSON.stringify(rules.intro));
  console.log("intro after :", JSON.stringify(guarded.intro));
}
