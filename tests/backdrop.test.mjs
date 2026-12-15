// Uplift — the live background. Strong enough to see, the same on every page,
// moved by the scroll, still for less motion, and no frames while hidden.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const docs = path.join(root, "docs");
const read = (file) => readFile(path.join(root, file), "utf8");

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

const SAMPLES = /^docs[\\/](demo|demos|example|preview|showcase|p1[0-9])[\\/]/;
// Each page loads one bundle. The manifest says which modules went in.
const manifest = JSON.parse(await readFile(path.join(docs, "assets/js/pages/manifest.json"), "utf8"));

test("the aura moves in 6 to 12 second cycles", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const block = /\/\* Live background[\s\S]*?html\.is-paused \.aura span\{animation-play-state:paused\}/.exec(css)?.[0] || "";
  assert.ok(block, "the aura block must exist");
  const durations = [...block.matchAll(/animation:[^;}]*?(\d+(?:\.\d+)?)s/g)].map((m) => Number(m[1]));
  assert.ok(durations.length >= 3, "every aura layer needs an animation");
  for (const seconds of durations) {
    assert.ok(seconds >= 6 && seconds <= 12, `aura cycle ${seconds}s must sit between 6s and 12s`);
  }
  assert.match(css, /@keyframes aura-breathe/);
  assert.match(css, /animation:wash-drift 11s/);
});

test("the light moves within the first second", async () => {
  const css = await read("docs/assets/css/uplift.css");
  for (const name of ["aura-one", "aura-two", "aura-three"]) {
    const keys = new RegExp(`@keyframes ${name}\\{[^\\n]*`).exec(css)?.[0] || "";
    const travel = [...keys.matchAll(/translate3d\((-?\d+(?:\.\d+)?)vmax/g)].map((m) => Math.abs(Number(m[1])));
    assert.ok(travel.length, `${name} needs a translate move`);
    assert.ok(Math.max(...travel) >= 15, `${name} must travel at least 15vmax`);
  }
  assert.doesNotMatch(css, /aura-one 46s|aura-two 62s|aura-three 54s/);
});

test("the scroll moves each layer at its own speed and shifts the glow", async () => {
  const css = await read("docs/assets/css/uplift.css");
  assert.match(css, /\.aura span\{translate:calc\(var\(--sy,0\) \* var\(--par-x,0\) \* 1px\)/);
  const speeds = [...css.matchAll(/\.aura__(one|two|three)\{--par-y:([\d.]+);/g)].map((m) => Number(m[2]));
  assert.equal(speeds.length, 3, "each of the three layers needs a scroll speed");
  assert.equal(new Set(speeds).size, 3, "the layers must not share one speed");
  assert.match(css, /\.scene__wash\{[^}]*translate:0 calc\(var\(--sy,0\) \* -0\.06px\)/);
  assert.match(css, /\.scene__wash\{[^}]*opacity:calc\(\.82 \+ var\(--bgp,0\) \* \.18\)/);
});

test("less motion keeps a still picture, not a missing one", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const reduced = /@media \(prefers-reduced-motion: reduce\) \{\n:root \{ transition: none; \}[\s\S]*?\n\}/.exec(css)?.[0] || "";
  assert.ok(reduced, "the still-picture block must exist");
  assert.match(reduced, /\.aura span\{animation:none !important;translate:none !important;opacity:\.9\}/);
  assert.match(reduced, /\.scene__wash\{animation:none !important;/);
  assert.doesNotMatch(css, /\.scene__wash \{ display: none/);
  assert.match(reduced, /\.aura__one\{transform:translate3d/);
});

test("a hidden tab pauses the light", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const ui = await read("docs/assets/js/ui.js");
  assert.match(css, /html\.is-paused \.aura span\{animation-play-state:paused\}/);
  assert.match(ui, /root\.classList\.toggle\("is-paused", document\.hidden\)/);
  assert.match(ui, /document\.addEventListener\("visibilitychange", pause\)/);
  assert.match(ui, /if \(!frame && !document\.hidden\) frame = window\.requestAnimationFrame\(paint\)/);
});

test("the photo heroes carry the same live light", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const rule = /\.hero__media::after,\.for-hero__media::after\{([^}]*)\}/.exec(css)?.[1] || "";
  assert.ok(rule, "the photo hero needs a light layer");
  assert.match(rule, /mix-blend-mode:screen/);
  assert.match(rule, /animation:hero-light 8s/);
  const keys = /@keyframes hero-light\{[^\n]*/.exec(css)?.[0] || "";
  assert.match(keys, /translate3d\(-12%,-9%,0\)/);
  assert.match(keys, /translate3d\(14%,12%,0\)/);
  assert.match(css, /html\.is-paused \.hero__media::after,/);
  assert.match(css, /\.hero__media::after,\.for-hero__media::after\{animation:none;transform:none/);
});

test("the background is built on every page that loads our styles", async () => {
  const files = await walk(docs);
  const pages = files.filter((file) => file.endsWith(".html"));
  const problems = [];
  let checked = 0;
  for (const file of pages) {
    const relative = path.relative(root, file).replaceAll("\\", "/");
    if (SAMPLES.test(relative)) continue;
    const html = await readFile(file, "utf8");
    if (!/assets\/css\/uplift(\.min)?\.css/.test(html)) continue;
    checked += 1;
    const key = path.relative(docs, file).replaceAll("\\", "/").replace(/\.html$/, "");
    const entry = manifest[key]?.bundle || /src="[^"]*assets\/js\/([a-z-]+)\.js\?v=/.exec(html)?.[1];
    if (!entry) {
      problems.push(`${relative}: no page script`);
      continue;
    }
    const seen = new Set();
    const queue = manifest[key]
      ? (manifest[key].sources || []).map((name) => path.join(docs, name.replace(/^(\.\.\/)+/, "assets/js/")))
      : [path.join(docs, "assets/js", `${entry}.js`)];
    let reaches = false;
    while (queue.length && seen.size < 40) {
      const current = queue.shift();
      if (seen.has(current)) continue;
      seen.add(current);
      let source = "";
      try {
        source = await readFile(current, "utf8");
      } catch {
        continue;
      }
      if (/initAura\(\)/.test(source)) {
        reaches = true;
        break;
      }
      for (const match of source.matchAll(/from "\.\/([a-z-]+)\.js\?v=/g)) {
        queue.push(path.join(docs, "assets/js", `${match[1]}.js`));
      }
    }
    if (!reaches) problems.push(`${relative}: ${entry} never calls initAura()`);
  }
  assert.ok(checked >= 25, `expected the site pages, found ${checked}`);
  assert.deepEqual(problems, []);
});

test("the page sits above the light, so text keeps its contrast", async () => {
  const css = await read("docs/assets/css/uplift.css");
  assert.match(css, /\.page\{position:relative;z-index:1\}/);
  const rules = [...css.matchAll(/\.aura__(?:one|two|three)\{([^}]*radial-gradient[^}]*)\}/g)].map((m) => m[1]);
  assert.equal(rules.length, 3, "one rule per aura layer");
  const alphas = rules.flatMap((body) => [...body.matchAll(/,\.(\d+)\)/g)].map((m) => Number(`.${m[1]}`)));
  assert.ok(alphas.length >= 6, "the three layers need a colour and a mid stop");
  for (const alpha of alphas) {
    assert.ok(alpha <= 0.5, `layer alpha ${alpha} is too strong under the text`);
    assert.ok(alpha >= 0.18, `layer alpha ${alpha} is too faint to see`);
  }
  assert.match(css, /--g:150,104,44;--b:78,110,148/);
  assert.match(css, /\.hero__media::after,\.for-hero__media::after\{[^}]*opacity:\.58/);
  assert.match(css, /:root\[data-theme="light"\] \.aura span\{mix-blend-mode:multiply\}/);
});

test("the background fills the phone and keeps the safe areas", async () => {
  const css = await read("docs/assets/css/uplift.css");
  assert.match(css, /\.aura\{position:fixed;inset:0;height:100lvh;/);
  assert.match(css, /body \{\n[^}]*min-height: 100dvh;/);
  assert.match(css, /padding-top: max\(var\(--s-5\), env\(safe-area-inset-top\)\)/);
  assert.match(css, /env\(safe-area-inset-bottom\)/);
});

test("no cross or other religious sign is drawn", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const ui = await read("docs/assets/js/ui.js");
  for (const source of [css, ui]) {
    assert.doesNotMatch(source, /[\u271D\u2629\u2020]/);
    assert.doesNotMatch(source, /content: "\s*(?:cross|kreuz)/i);
  }
});
