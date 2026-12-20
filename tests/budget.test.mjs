// Uplift — the page budget. These are the gzip sizes from 1.50.0, the night the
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

// Bytes measured with this file: gzip JavaScript, CSS and HTML, plus raw
// images and fonts. Every page counts the one WOFF2 heading file it preloads
// and the WOFF2 body face its stylesheet names.
const BUDGET = {
  // Time-sliced language, wall grid, result and account rendering adds the
  // shared 40 ms yield helper, manual locale formats and boot ordering:
  // +927 B index, +6 B pricing, +1109 B result. Account stays inside its limit.
  // Piece 75 adds the kept-facts card to the result bundle: the shared brief
  // fact extractor and checker plus the bilingual card module (+8282 B gzip).
  // Piece 80 localizes the phone menu in five languages (+6 to +129 B on home,
  // pricing, account) and localizes the publish dialog with the stored kept
  // report on the result bundle (+5105 B).
  // Piece 81 tells the /build result that the search pack was written after a
  // publish (+28 B gzip on the result bundle, which shares the publish dialog).
  // Piece 83 rebuilds pricing to the owner's 28,217 B gzip budget; the smaller
  // copy and the removed comparison script leave headroom under that cap.
  // Piece 87 adds one plain sentence and next step for every customer failure
  // path in five languages: +2048 B index, +2941 B account, +4384 B result.
  "index.html": { js: 46400, total: 210000 },
  "pricing.html": { js: 28217, total: 173000 },
  "account.html": { js: 35000, total: 182000 },
  "result.html": { js: 90800, total: 220000 },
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
  // A phone takes the first name in srcset. The old src is the biggest one.
  let images = 0;
  const picked = new Set();
  for (const tag of html.matchAll(/<(?:img|source|link)\b[^>]*>/gi)) {
    const element = tag[0];
    const set = /srcset\s*=\s*["']([^"']+)["']/i.exec(element);
    const src = /(?:^|\s)src\s*=\s*["']([^"']+\.(?:webp|png|jpg|svg))["']/i.exec(element);
    const name = set ? set[1].split(",")[0].trim().split(/\s+/)[0] : src?.[1];
    if (name && !/^https?:/.test(name)) picked.add(name);
  }
  for (const file of picked) {
    try {
      images += (await readFile(path.join(docs, file))).length;
    } catch {
      /* A missing picture is another test's problem. */
    }
  }
  // The heading face is preloaded; the body sans is named by the stylesheet.
  // Count the bytes a phone actually fetches, not every language subset.
  const fontsPicked = new Set();
  for (const tag of html.matchAll(/<link\b[^>]*>/gi)) {
    const element = tag[0];
    if (!/\brel\s*=\s*["']preload["']/i.test(element) || !/\bas\s*=\s*["']font["']/i.test(element)) continue;
    const href = /\bhref\s*=\s*["']([^"']+\.woff2)[^"']*["']/i.exec(element)?.[1];
    if (href && !/^https?:/.test(href)) fontsPicked.add(href.replace(/^\//, ""));
  }
  for (const file of css) {
    const source = await readFile(file, "utf8");
    for (const font of source.matchAll(/url\(\s*["']?([^"')]+\.woff2)/gi)) {
      const ref = font[1];
      if (/^https?:|^\/\//.test(ref)) continue;
      const local = ref.startsWith("/")
        ? ref.slice(1)
        : path.posix.join(path.relative(docs, path.dirname(file)).replaceAll("\\", "/"), ref);
      fontsPicked.add(path.posix.normalize(local));
    }
  }
  let fonts = 0;
  for (const file of fontsPicked) {
    try {
      fonts += (await readFile(path.join(docs, file))).length;
    } catch {
      /* A missing font is another test's problem, not a budget one. */
    }
  }
  return { js, fonts, total: js + sheet + gz(html) + images + fonts, modules: modules.length, files: modules };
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
  assert.doesNotMatch(i18n, /i18n-findings/, "the audit words belong to the result page");
  assert.doesNotMatch(i18n, /from\s+["']\.\/i18n-build-extra\.js/, "the builder words belong to build.js");
  assert.doesNotMatch(i18n, /from\s+["']\.\/i18n-ai\.js/, "the chat words belong to ai.js");

  const result = await readFile(path.join(docs, "assets/js/result.js"), "utf8");
  assert.match(result, /await import\(`\.\/i18n-findings-\$\{lang\}\.js/, "the words of one language load on demand");
  const build = await readFile(path.join(docs, "assets/js/build.js"), "utf8");
  assert.match(build, /addStrings\(BUILD_EXTRA\)/);
  const ai = await readFile(path.join(docs, "assets/js/ai.js"), "utf8");
  assert.match(ai, /addStrings\(AI_EXTRA\)/);
});

test("each page loads one small script, and it is minified", async () => {
  const pages = ["index.html", "pricing.html", "account.html", "result.html", "build.html"];
  for (const page of pages) {
    const html = await readFile(path.join(docs, page), "utf8");
    const scripts = [...html.matchAll(/<script\s+type="module"\s+src="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(scripts.length, 1, `${page} loads one page script`);
    assert.match(scripts[0], /assets\/js\/pages\/[a-z.-]+\.min\.js\?v=\d+\.\d+\.\d+$/, `${page} loads a minified bundle with a cache key`);
    const bundle = await readFile(path.join(docs, scripts[0].split("?")[0]), "utf8");
    assert.ok(bundle.length > 0, `${page} bundle is there`);
  }
});

test("pages prefetch own links only and never prerender", async () => {
  const index = await readFile(path.join(docs, "index.html"), "utf8");
  const block = /<script type="speculationrules">([\s\S]*?)<\/script>/.exec(index)?.[1] ?? "";
  assert.ok(block, "the page carries speculation rules");
  assert.match(block, /"prefetch":/);
  assert.doesNotMatch(block, /"prerender"/, "prefetch only for now");
  assert.match(block, /"selector_matches":/);
  assert.match(block, /"eagerness":\s*"moderate"/);
  assert.match(block, /"href_matches":\s*"\/\*"/);
  assert.match(block, /"selector_matches":\s*"/);
});

test("the page change fades, and stays still for reduced motion", async () => {
  const css = await readFile(path.join(docs, "assets/css/uplift.min.css"), "utf8");
  assert.match(css, /@media\(prefers-reduced-motion:no-preference\)\{@view-transition\{navigation:auto\}/);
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
    if (page === "index.html") {
      const app = await readFile(path.join(docs, "assets/js/app.js"), "utf8");
      assert.match(app, /from "\.\/i18n-en-home\.js/, "the home script carries its copy");
      const bundle = await readFile(path.join(docs, "assets/js/pages/home.min.js"), "utf8");
      assert.match(bundle, /Audit my site/, "the copy is in the home bundle");
      const pricingBundle = await readFile(path.join(docs, "assets/js/pages/pricing.min.js"), "utf8");
      assert.doesNotMatch(pricingBundle, /Pick a look\. Watch it land\./, "no home copy on pricing");
    }
  }
  const index = await readFile(path.join(docs, "index.html"), "utf8");
  assert.match(index, /data-home-copy/, "the home page asks for its copy");
  const other = await readFile(path.join(docs, "pricing.html"), "utf8");
  assert.doesNotMatch(other, /data-home-copy/, "no other page asks for it");
});
