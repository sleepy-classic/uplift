import { writeFile } from "node:fs/promises";
import { analyzeHtml } from "../shared/audit.js";
import { shareLine } from "../docs/assets/js/share-text.js";
import { storyCardPng, STORY_WIDTH, STORY_HEIGHT } from "../shared/card.js";

const SITES = [
  { host: "stonehousebakery.co.uk", url: "https://stonehousebakery.co.uk/" },
  { host: "advancedplumbingca.com", url: "https://advancedplumbingca.com/" },
];
const rank = { high: 0, medium: 1, low: 2 };
const out = [];
for (const site of SITES) {
  const html = await (await fetch(site.url, { headers: { "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36" } })).text();
  const result = analyzeHtml(html, { bytes: new TextEncoder().encode(html).length });
  const findings = [...(result.findings || [])].sort((a, b) => (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3));
  const top = findings[0] || null;
  const link = `https://uplift-nro00c.freebuff.site/result#u=${encodeURIComponent(site.url)}`;
  const line = shareLine({ score: result.score, finding: top?.title || "", link, lang: "en" });
  out.push({ host: site.host, score: result.score, finding: top?.title || "", severity: top?.severity || "", line, findings: findings.length });
  if (site.host === "stonehousebakery.co.uk") {
    const png = storyCardPng({ host: site.host, before: result.score, after: null, gain: null, lang: "en", style: "", fixes: [top?.title || ""] });
    await writeFile("proof/piece16/story-card.png", png);
    console.log("story card", png.length, "bytes", STORY_WIDTH + "x" + STORY_HEIGHT);
  }
}
console.log(JSON.stringify(out, null, 1));
