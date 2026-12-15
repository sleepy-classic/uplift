import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

const files = (await walk("docs")).filter((f) => f.endsWith(".html"));
let oneScript = 0;
let hasCard = 0;
let newVersion = 0;
const bad = [];
for (const file of files) {
  const html = await readFile(file, "utf8");
  const scripts = [...html.matchAll(/<script\s+type="module"\s+src="([^"]+)"/g)].map((m) => m[1]);
  const og = /property="og:image"\s+content="([^"]+)"/.exec(html)?.[1];
  if (scripts.length === 1) oneScript += 1;
  else bad.push(`${file}: ${scripts.length} module scripts`);
  if (og) hasCard += 1;
  else bad.push(`${file}: no og:image`);
  if (scripts.length === 1 && scripts[0].includes("v=1.49.0")) newVersion += 1;
  else if (scripts.length === 1) bad.push(`${file}: script ${scripts[0]}`);
}
const config = await readFile("docs/assets/js/config.js", "utf8");
const version = /export const VERSION = "([^"]+)"/.exec(config)?.[1];
const sw = await readFile("docs/sw.js", "utf8");
const swVersion = /const VERSION = "([^"]+)"/.exec(sw)?.[1];
console.log(JSON.stringify({ pages: files.length, oneScript, hasCard, newVersion, version, swVersion, bad: bad.slice(0, 12) }));
