// Uplift 1.41.9 — no ads. The ad video, its poster, player, CSS and JS are
// gone. These four strings may never appear again in the built site.
import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const docs = path.join(root, "docs");
const FORBIDDEN = ["promo__video", "data-promo-video", "uplift-ad", "adsbygoogle"];
const TEXT_EXT = new Set([".html", ".js", ".mjs", ".css", ".json", ".webmanifest", ".md", ".txt", ".svg", ".xml"]);

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

test("the built site carries no ad block, film or ad script", async () => {
  const hits = [];
  for (const file of await walk(docs)) {
    const rel = path.relative(root, file);
    for (const token of FORBIDDEN) {
      if (rel.toLowerCase().includes(token)) hits.push(`${rel}: path`);
    }
    if (!TEXT_EXT.has(path.extname(file).toLowerCase())) continue;
    const text = await readFile(file, "utf8");
    for (const token of FORBIDDEN) {
      if (text.toLowerCase().includes(token)) hits.push(`${rel}: ${token}`);
    }
  }
  assert.deepEqual(hits, []);
});

test("the ad media is gone from the repository", async () => {
  for (const file of ["docs/media/uplift-ad.jpg", "docs/media/uplift-ad.mp4"]) {
    await assert.rejects(stat(path.join(root, file)), { code: "ENOENT" });
  }
});

test("the README tells later pieces not to add ads", async () => {
  const readme = await readFile(path.join(root, "README.md"), "utf8");
  assert.match(readme, /No ads on this site\./);
});
