// Uplift — the page budget. These are the gzip sizes from 1.48.0, the night the
// site got faster. A change that makes a page heavier fails here, not on a
// phone in the field.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";

const root = process.cwd();
const docs = path.join(root, "docs");
const gz = (buf) => gzipSync(buf, { level: 9 }).length;

// gzip bytes, measured with this file: JavaScript, CSS, HTML and the images in
// the page. The number is a ceiling for the whole page.
const BUDGET = {
  "index.html": { js: 119436, total: 201314 },
  "pricing.html": { js: 95232, total: 129669 },
  "account.html": { js: 112177, total: 153648 },
  "result.html": { js: 146433, total: 184716 },
};

async function moduleFiles(files, seen = new Set()) {
  const out = [];
  for (const file of files) {
    if (seen.has(file)) continue;
    seen.add(file);
    out.push(file);
    const source = await readFile(file, "utf8");
    const imports = [...source.matchAll(/from\s+["'](\.{1,2}\/[^"']+)["']/g)]
      .map((match) => path.resolve(path.dirname(file), match[1].split("?")[0]))
      .filter((target) => target.endsWith(".js"));
    out.push(...(await moduleFiles(imports, seen)));
  }
  return out;
}

async function weigh(page) {
  const html = await readFile(path.join(docs, page), "utf8");
  const refs = [...html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)]
    .map((match) => match[1])
    .filter((ref) => /\.(css|js)(\?|$)/.test(ref) && !/^https?:/.test(ref));
  const css = refs.filter((ref) => ref.includes(".css")).map((ref) => path.join(docs, ref.split("?")[0]));
  const entry = refs.filter((ref) => ref.includes(".js")).map((ref) => path.join(docs, ref.split("?")[0]));
  const modules = [...new Set(await moduleFiles(entry))];

  let js = 0;
  for (const file of modules) js += gz(await readFile(file));
  let sheet = 0;
  for (const file of css) sheet += gz(await readFile(file));
  let images = 0;
  for (const match of html.matchAll(/src\s*=\s*["']([^"']+\.(?:webp|png|jpg|svg))["']/gi)) {
    if (/^https?:/.test(match[1])) continue;
    try {
      images += (await readFile(path.join(docs, match[1]))).length;
    } catch {
      /* A missing picture is another test's problem. */
    }
  }
  return { js, total: js + sheet + gz(html) + images, modules: modules.length };
}

for (const [page, limit] of Object.entries(BUDGET)) {
  test(`${page} stays inside the weight budget`, async () => {
    const size = await weigh(page);
    assert.ok(size.js <= limit.js, `${page} JavaScript is ${size.js} bytes, over ${limit.js}`);
    assert.ok(size.total <= limit.total, `${page} weight is ${size.total} bytes, over ${limit.total}`);
  });
}

test("no page loads a language pack it never shows", async () => {
  // The builder, the chat and the audit words are 6 to 20 KB each. They only
  // belong to their own page.
  const home = await weigh("index.html");
  assert.ok(home.js <= BUDGET["index.html"].js);

  const i18n = await readFile(path.join(docs, "assets/js/i18n.js"), "utf8");
  assert.doesNotMatch(i18n, /from\s+["']\.\/i18n-findings\.js/, "the audit words belong to result.js");
  assert.doesNotMatch(i18n, /from\s+["']\.\/i18n-build-extra\.js/, "the builder words belong to build.js");
  assert.doesNotMatch(i18n, /from\s+["']\.\/i18n-ai\.js/, "the chat words belong to ai.js");

  const result = await readFile(path.join(docs, "assets/js/result.js"), "utf8");
  assert.match(result, /setFindingTables\(\{ findings: FINDINGS_MORE/);
  const build = await readFile(path.join(docs, "assets/js/build.js"), "utf8");
  assert.match(build, /addStrings\(BUILD_EXTRA\)/);
  const ai = await readFile(path.join(docs, "assets/js/ai.js"), "utf8");
  assert.match(ai, /addStrings\(AI_EXTRA\)/);
});
