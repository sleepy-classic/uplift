// Uplift — the page budget. These are the gzip sizes from 1.48.1, the night the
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
  "index.html": { js: 63933, total: 140330 },
  "pricing.html": { js: 36229, total: 65538 },
  "account.html": { js: 53175, total: 88982 },
  "result.html": { js: 87431, total: 120711 },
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
  return { js, total: js + sheet + gz(html) + images, modules: modules.length, files: modules };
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

test("every stylesheet has a smaller minified twin", async () => {
  // The pages load the .min.css file. The readable source stays for the next
  // change, and `npm run minify:css` builds the twin again.
  const { readdir } = await import("node:fs/promises");
  const dir = path.join(docs, "assets/css");
  const files = (await readdir(dir)).filter((file) => file.endsWith(".css") && !file.endsWith(".min.css"));
  assert.ok(files.length > 10, "expected the stylesheets");
  for (const file of files) {
    const source = await readFile(path.join(dir, file));
    const twin = await readFile(path.join(dir, file.replace(/\.css$/, ".min.css"))).catch(() => null);
    assert.ok(twin, `${file} needs ${file.replace(/\.css$/, ".min.css")}`);
    assert.ok(twin.length < source.length, `${file}.min.css must be smaller than ${file}`);
  }
});

test("a page ships one language pack, not five", async () => {
  // The fallback pack is in the graph. The visit's own pack arrives from the
  // browser's cache or the network, and the home copy only on the home page.
  for (const page of Object.keys(BUDGET)) {
    const size = await weigh(page);
    const packs = size.files.filter((file) => /i18n-(de|es|fr|tr)(-home)?\.js$/.test(file));
    assert.deepEqual(packs, [], `${page} carries no second language`);
    if (page === "index.html") assert.ok(size.files.some((file) => file.endsWith("i18n-en-home.js")), "the home copy comes with the page script");
  }
  const index = await readFile(path.join(docs, "index.html"), "utf8");
  assert.match(index, /data-home-copy/, "the home page asks for its copy");
  const other = await readFile(path.join(docs, "pricing.html"), "utf8");
  assert.doesNotMatch(other, /data-home-copy/, "no other page asks for it");
});
