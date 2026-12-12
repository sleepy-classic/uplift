// Uplift — static search index. The public wall is read once at build time, so
// /search never calls the database. Run before the site deploy:
// node scripts/build-search-index.mjs
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { WALL_ENDPOINT } from "../docs/assets/js/config.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function styleName(key) {
  const name = String(key || "brand").replace(/[-_]+/g, " ").trim();
  return name ? name.replace(/\b[a-z]/g, (letter) => letter.toUpperCase()) : "Brand";
}

const response = await fetch(WALL_ENDPOINT, {
  headers: { accept: "application/json" },
  cache: "no-store",
});
if (!response.ok) throw new Error(`upl-wall answered ${response.status}`);
const payload = await response.json();
if (!Array.isArray(payload?.sites)) throw new Error("upl-wall did not return sites");

// One row per host: the newest publish or check wins.
const byHost = new Map();
for (const site of payload.sites) {
  const host = String(site?.host || "").trim().toLowerCase();
  if (!host) continue;
  const before = Math.max(0, Math.min(100, Math.round(Number(site.scoreBefore) || 0)));
  const after = Math.max(0, Math.min(100, Math.round(Number(site.scoreAfter) || 0)));
  const tookUpgrade = Boolean(site.tookUpgrade);
  const row = {
    host,
    title: String(site.title || host),
    before,
    after,
    score: tookUpgrade ? after : before,
    style: String(site.style || "brand"),
    styleName: styleName(site.style),
    when: String(site.when || ""),
    tookUpgrade,
  };
  const old = byHost.get(host);
  if (!old || Date.parse(row.when) > Date.parse(old.when)) byHost.set(host, row);
}

const sites = [...byHost.values()].sort((a, b) => Date.parse(b.when) - Date.parse(a.when));
const index = { builtAt: new Date().toISOString(), sites };
await writeFile(join(root, "docs/search-index.json"), `${JSON.stringify(index, null, 2)}\n`);
console.log(`search index: ${sites.length} sites`);
