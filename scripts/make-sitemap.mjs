// Uplift — build docs/sitemap.xml with a true last-modified date per page.
// The date comes from the last commit that touched that page's file.
import { writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const SITE = "https://uplift-nro00c.freebuff.site";
const SKIP = /^(deploy-|demo$|demos$|example$|lib$|assets$|tests$|node_modules$|\.)/;

const pages = [
  "index.html", "pricing.html", "bot.html", "account.html", "build.html", "result.html",
  "wall.html", "best.html", "ai/index.html", "keep.html", "edit.html", "invite.html",
  "for/shop/index.html", "for/friseur/index.html", "for/gastronomie/index.html",
  "for/handwerk/index.html", "for/praxis/index.html",
];

const lastCommit = (file) => {
  try {
    return execFileSync("git", ["log", "-1", "--format=%cI", "--", `docs/${file}`], { cwd: root, encoding: "utf8" }).trim();
  } catch {
    return "";
  }
};

const urlFor = (file) => {
  if (file === "index.html") return `${SITE}/`;
  if (file.endsWith("/index.html")) return `${SITE}/${file.slice(0, -"index.html".length)}`;
  return `${SITE}/${file}`;
};

const entries = [];
for (const file of pages) {
  const date = lastCommit(file);
  if (!date) continue;
  entries.push(`  <url>\n    <loc>${urlFor(file)}</loc>\n    <lastmod>${date.slice(0, 10)}</lastmod>\n  </url>`);
}

const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;
await writeFile(path.join(root, "docs/sitemap.xml"), xml);
console.log(`sitemap: ${entries.length} pages`);
