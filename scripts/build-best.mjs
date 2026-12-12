// Uplift — static build for "Best of the week".
// Reads the public view upl_best_week, ranks the rows, and writes the static
// /best page plus the home strip and the wall's "This week" block. Run before
// the site deploy: node scripts/build-best.mjs

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "../docs/assets/js/config.js";
import {
  rankBest,
  renderBestPage,
  renderEmpty,
  renderHomeStrip,
  renderWeekStats,
  weekStats,
} from "../shared/best.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

async function readRows() {
  const url = `${SUPABASE_URL}/rest/v1/upl_best_week?select=*&order=created_at.desc&limit=500`;
  const response = await fetch(url, {
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      accept: "application/json",
    },
  });
  if (!response.ok) {
    throw new Error(`upl_best_week answered ${response.status}`);
  }
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error("upl_best_week did not return a list");
  return rows;
}

function replaceBetween(html, start, end, inner) {
  const from = html.indexOf(start);
  const to = html.indexOf(end);
  if (from === -1 || to === -1 || to < from) throw new Error(`markers missing: ${start}`);
  return `${html.slice(0, from + start.length)}\n${inner}\n${html.slice(to)}`;
}

const rows = await readRows();
const ranked = rankBest(rows);
const stats = weekStats(ranked);
const page = renderBestPage(ranked);

const origin = "https://uplift-nro00c.freebuff.site";
const top = ranked[0];
const og = top
  ? `<meta property="og:image" content="${origin}/card?host=${encodeURIComponent(top.host)}&amp;v=1">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:type" content="image/png">
    <meta property="og:title" content="Best of the week — ${top.host} ${top.before} → ${top.after} (+${top.gain})">
    <meta property="og:description" content="${ranked.length} upgrades this week. Top gain +${top.gain} on ${top.host}.">
    <meta name="twitter:card" content="summary_large_image">`
  : `<meta property="og:title" content="Best of the week — Uplift">
    <meta property="og:description" content="No upgrades this week yet.">`;

const template = await readFile(join(root, "docs/best.template.html"), "utf8");
let best = template
  .replace("<!--BEST_OG-->", og)
  .replace("<!--BEST_STATS-->", renderWeekStats(stats))
  .replace("<!--BEST_LIST-->", page.list)
  .replace("<!--BEST_MORE-->", page.more)
  .replace("<!--BEST_EMPTY-->", renderEmpty())
  .replace(/<span data-best-count>0<\/span>/, `<span data-best-count>${page.count}</span>`);
await writeFile(join(root, "docs/best.html"), best);

const homePath = join(root, "docs/index.html");
const home = await readFile(homePath, "utf8");
await writeFile(
  homePath,
  replaceBetween(home, "<!--BEST_HOME_START-->", "<!--BEST_HOME_END-->", renderHomeStrip(ranked)),
);

const wallPath = join(root, "docs/wall.html");
const wall = await readFile(wallPath, "utf8");
await writeFile(
  wallPath,
  replaceBetween(wall, "<!--BEST_WEEK_STATS-->", "<!--BEST_WEEK_STATS_END-->", renderWeekStats(stats)),
);

console.log(`best: ${page.count} entries, top gain ${stats.bestGain ?? "-"}, top style ${stats.topStyle ?? "-"}`);
