// Uplift — the headings use one self-hosted Fraunces subset per language.
// These checks keep the face local, the preload useful, the fallback steady
// and the display face on h1 and h2 only.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { brotliDecompressSync } from "node:zlib";
import path from "node:path";

const root = process.cwd();
const docs = path.join(root, "docs");
const fontsDir = path.join(docs, "assets/fonts");
const LANGS = ["en", "de", "es", "fr", "tr"];
const GENERATED = ["demo/", "demos/", "example/", "preview/", "showcase/"];
const CUSTOMER_FIXTURE = new Set(["p17/phone-fail.html"]);

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else files.push(full);
  }
  return files;
}

const files = await walk(docs);
const htmlFiles = files.filter((file) => file.endsWith(".html"));
const upliftPages = htmlFiles
  .map((file) => path.relative(docs, file).replaceAll("\\", "/"))
  .filter((rel) => !GENERATED.some((prefix) => rel.startsWith(prefix)) && !CUSTOMER_FIXTURE.has(rel));

const headOf = (html) => /<head[\s\S]*?<\/head>/i.exec(html)?.[0] ?? "";
const faceBlock = (head, family) => {
  const match = new RegExp(`@font-face\\{[^}]*font-family:\\s*"${family}"[^}]*\\}`).exec(head);
  return match?.[0] ?? "";
};

function readBase128(buf, state) {
  let value = 0;
  for (let i = 0; i < 5; i += 1) {
    const byte = buf[state.offset];
    state.offset += 1;
    value = (value << 7) | (byte & 0x7f);
    if (!(byte & 0x80)) return value;
  }
  throw new Error("bad UIntBase128");
}

/** Read the cmap codepoints of a WOFF2 file (tables are brotli-compressed). */
function woff2Codepoints(buf) {
  assert.equal(buf.subarray(0, 4).toString("latin1"), "wOF2", "WOFF2 signature");
  const numTables = buf.readUInt16BE(12);
  const compressedSize = buf.readUInt32BE(20);
  const state = { offset: 48 };
  const tables = [];
  for (let i = 0; i < numTables; i += 1) {
    const flags = buf[state.offset];
    state.offset += 1;
    const tagIndex = flags & 0x3f;
    if (tagIndex === 63) state.offset += 4;
    const origLength = readBase128(buf, state);
    const version = flags >> 6;
    const transformed = tagIndex === 10 || tagIndex === 11 ? version === 0 : tagIndex === 3 ? version === 1 : false;
    const transformLength = transformed ? readBase128(buf, state) : origLength;
    tables.push({ tagIndex, origLength, transformLength });
  }
  const dataStart = state.offset;
  const data = brotliDecompressSync(buf.subarray(dataStart, dataStart + compressedSize));
  const cmapTable = tables.find((table) => table.tagIndex === 0);
  assert.ok(cmapTable, "cmap table");
  let at = 0;
  for (const table of tables) {
    if (table === cmapTable) break;
    at += table.transformLength;
  }
  const cmap = data.subarray(at, at + cmapTable.origLength);
  const count = cmap.readUInt16BE(2);
  const codepoints = new Set();
  for (let i = 0; i < count; i += 1) {
    const record = 4 + i * 8;
    const offset = cmap.readUInt32BE(record + 4);
    const format = cmap.readUInt16BE(offset);
    if (format === 4) {
      const segCount = cmap.readUInt16BE(offset + 6) / 2;
      const ends = offset + 14;
      const starts = ends + segCount * 2 + 2;
      for (let s = 0; s < segCount; s += 1) {
        const start = cmap.readUInt16BE(starts + s * 2);
        const end = cmap.readUInt16BE(ends + s * 2);
        for (let cp = start; cp <= end && cp !== 0xffff; cp += 1) codepoints.add(cp);
      }
    } else if (format === 12) {
      const groups = cmap.readUInt32BE(offset + 12);
      for (let g = 0; g < groups; g += 1) {
        const base = offset + 16 + g * 12;
        const start = cmap.readUInt32BE(base);
        const end = cmap.readUInt32BE(base + 4);
        for (let cp = start; cp <= end; cp += 1) codepoints.add(cp);
      }
    }
  }
  return codepoints;
}

test("every Uplift page references the local heading face and never Google Fonts", async () => {
  assert.ok(upliftPages.length > 20, "expected the Uplift pages");
  for (const rel of upliftPages) {
    const html = await readFile(path.join(docs, rel), "utf8");
    const head = headOf(html);
    assert.ok(head, `${rel} has a head`);
    assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com/i, `${rel} calls no Google font CDN`);
    for (const lang of LANGS) {
      const local = `/assets/fonts/fraunces-${lang}.woff2`;
      assert.ok(head.includes(local), `${rel} references ${local}`);
      const face = faceBlock(head, `Fraunces ${lang.toUpperCase()}`);
      assert.ok(face, `${rel} defines Fraunces ${lang.toUpperCase()} in the head`);
      assert.match(face, /url\("\/assets\/fonts\/fraunces-[a-z]{2}\.woff2"\) format\("woff2"\)/);
      assert.match(face, /font-display:\s*swap/);
      assert.match(face, /font-weight:\s*500 600/);
    }
    const preloads = [...head.matchAll(/<link\b[^>]*rel="preload"[^>]*>/gi)].map((m) => m[0]);
    assert.equal(preloads.length, 1, `${rel} preloads one heading file`);
    assert.match(preloads[0], /as="font"/);
    assert.match(preloads[0], /type="font\/woff2"/);
    assert.match(preloads[0], /href="\/assets\/fonts\/fraunces-(en|de|es|fr|tr)\.woff2"/);
  }
});

test("no served file calls fonts.googleapis.com", async () => {
  const served = files.filter((file) => /\.(?:html|css|js)$/.test(file) && !file.includes("node_modules"));
  const problems = [];
  for (const file of served) {
    const text = await readFile(file, "utf8").catch(() => "");
    if (/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(text)) problems.push(path.relative(root, file));
  }
  assert.deepEqual(problems, []);
});

test("the heading preload has crossorigin", async () => {
  for (const rel of upliftPages) {
    const html = await readFile(path.join(docs, rel), "utf8");
    const preload = /<link\b[^>]*rel="preload"[^>]*as="font"[^>]*>/i.exec(html)?.[0] ?? "";
    assert.ok(preload, `${rel} has a font preload`);
    assert.match(preload, /type="font\/woff2"/);
    assert.match(preload, /\bcrossorigin\b/, `${rel} preload keeps crossorigin`);
  }
});

test("the fallback face carries the four Fraunces metric overrides", async () => {
  for (const rel of upliftPages) {
    const head = headOf(await readFile(path.join(docs, rel), "utf8"));
    const fallback = faceBlock(head, "Fraunces Fallback");
    assert.ok(fallback, `${rel} defines the fallback face`);
    assert.match(fallback, /src:\s*local\("(?:Arial|system-ui)"\)/);
    assert.match(fallback, /font-weight:\s*500 600/);
    assert.match(fallback, /size-adjust:\s*92\.95%/);
    assert.match(fallback, /ascent-override:\s*97\.8%/);
    assert.match(fallback, /descent-override:\s*25\.5%/);
    assert.match(fallback, /line-gap-override:\s*0%/);
  }
});

test("only h1 and h2 use the display face, with two weights and a real scale", async () => {
  const cssDir = path.join(docs, "assets/css");
  const sources = (await readdir(cssDir)).filter((name) => name.endsWith(".css") && !name.endsWith(".min.css"));
  for (const name of sources) {
    const css = await readFile(path.join(cssDir, name), "utf8");
    for (const match of css.matchAll(/([^{}]+)\{([^{}]*font-family:\s*var\(--font-display\)[^{}]*)\}/g)) {
      assert.match(match[1], /(?:^|[\s,>+~:])h[12](?![\w-])/, `${name} applies Fraunces only to h1/h2: ${match[1].trim().slice(0, 80)}`);
    }
  }
  const uplift = await readFile(path.join(cssDir, "uplift.css"), "utf8");
  assert.match(uplift, /h1,\s*h2,\s*:root h1,\s*:root h2\s*\{[^}]*font-family:\s*var\(--font-display\)/);
  assert.match(uplift, /--font-weight-h1:\s*600;/);
  assert.match(uplift, /--font-weight-h2:\s*500;/);
  const h1Track = /--tracking-h1:\s*([-.\d]+)em/.exec(uplift);
  const h2Track = /--tracking-h2:\s*([-.\d]+)em/.exec(uplift);
  assert.ok(h1Track && h2Track, "heading tracking tokens exist");
  assert.ok(Math.abs(Number(h1Track[1])) > Math.abs(Number(h2Track[1])), "large headings track tighter than small");
});

test("the five language subsets are real WOFF2 files and cover their alphabets", async () => {
  const required = {
    en: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",
    de: "ÄÖÜäöüßẞ„“”",
    es: "ÁÉÍÓÚÜÑáéíóúüñ¿¡",
    fr: "ÀÂÆÇÉÈÊËÎÏÔŒÙÛÜŸàâæçèéêëîïôœùûüÿ",
    tr: "İıŞşĞğÇçÖöÜüI",
  };
  for (const lang of LANGS) {
    const file = path.join(fontsDir, `fraunces-${lang}.woff2`);
    const buf = await readFile(file);
    assert.ok(buf.length > 20000, `${lang} subset is not empty`);
    const cps = woff2Codepoints(buf);
    for (const char of required[lang]) {
      assert.ok(cps.has(char.codePointAt(0)), `fraunces-${lang}.woff2 covers ${char} (U+${char.codePointAt(0).toString(16).toUpperCase()})`);
    }
  }
  const license = await readFile(path.join(fontsDir, "OFL-Fraunces.txt"), "utf8");
  assert.match(license, /SIL OPEN FONT LICENSE/);
  assert.match(license, /Fraunces/i);
});
