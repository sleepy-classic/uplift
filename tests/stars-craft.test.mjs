// Uplift — the star field and the upgrade animation. Three depths, a 60 fps
// cap, a still path for less motion, and words the pages already use.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

test("the star field has 220 points in three depths and a phone count", async () => {
  const stars = await read("docs/assets/js/stars.js");
  assert.match(stars, /const WIDE = 220/);
  assert.match(stars, /const NARROW = 110/);
  assert.match(stars, /width < 720 \? NARROW : WIDE/);
  assert.match(stars, /i % 10 < 5 \? 0 : i % 10 < 8 \? 1 : 2/);
  for (const word of ["near", "mid"]) {
    assert.ok(stars.includes(`const ${word}`), `stars.js needs a ${word} depth name`);
  }
  assert.match(stars, /point\.r \* 8/);
  assert.match(stars, /Math\.sin\(time \* point\.tw \+ point\.phase\)/);
  assert.match(stars, /point\.depth === 2 \? 0\.26 : point\.depth === 1 \? 0\.14 : 0\.06/);
  assert.match(stars, /drawImage/);
  assert.match(stars, /WARM_INK/);
});

test("the star field is capped, smooth and quiet when it must be", async () => {
  const stars = await read("docs/assets/js/stars.js");
  assert.match(stars, /const FRAME_MS = 16/);
  assert.match(stars, /now - last < FRAME_MS/);
  assert.match(stars, /Math\.min\(window\.devicePixelRatio \|\| 1, width < 720 \? 1\.5 : 2\)/);
  assert.match(stars, /document\.addEventListener\("visibilitychange"/);
  assert.match(stars, /if \(document\.hidden\) stop\(\)/);
  assert.match(stars, /if \(stillQuery\.matches \|\| document\.hidden\) \{\n      paint\(performance\.now\(\)\);/);
  assert.match(stars, /prefers-reduced-motion: reduce/);
  assert.match(stars, /prefers-color-scheme: light/);
});

test("every page builds the star field inside the aura", async () => {
  const ui = await read("docs/assets/js/ui.js");
  const css = await read("docs/assets/css/uplift.css");
  assert.match(ui, /import \{ initStars \} from "\.\/stars\.js\?v=1\.41\.2"/);
  assert.match(ui, /initStars\(aura\)/);
  assert.match(ui, /aura\.append\(make\("span", "aura__sweep"\)\)/);
  assert.match(css, /\.aura__stars\{position:absolute;inset:0;z-index:1/);
  assert.match(css, /\.aura__sweep\{[^}]*animation:aura-sweep 42s/);
  assert.match(css, /@keyframes aura-sweep\{from\{transform:translate3d\(-26%,0,0\)\}to\{transform:translate3d\(26%,0,0\)\}\}/);
  assert.match(css, /html\.is-paused \.aura__sweep\{animation-play-state:paused\}/);
});

test("the upgrade animation breaks the old page and assembles the new one", async () => {
  const craft = await read("docs/assets/js/craft.js");
  const css = await read("docs/assets/css/uplift.css");
  assert.match(craft, /export function startCraft/);
  assert.match(craft, /craft__block craft__block--\$\{kind\}/);
  assert.match(craft, /blocks\(OLD, "old"\)/);
  assert.match(craft, /blocks\(NEW, "new"\)/);
  assert.match(craft, /craft__glint/);
  assert.match(craft, /craft__steps/);
  assert.match(css, /\.craft\{[^}]*pointer-events:none/);
  assert.match(css, /@keyframes craft-break\{to\{opacity:0;translate:[\s\S]*?rotate:/);
  assert.match(css, /@keyframes craft-build\{from\{opacity:0;translate:0 14px;scale:\.94\}/);
  assert.match(css, /@keyframes craft-glint/);
  assert.match(css, /\.craft__steps li\.is-on\{color:var\(--text\)/);
});

test("build and result run the animation with their own words", async () => {
  const build = await read("docs/assets/js/build.js");
  const result = await read("docs/assets/js/result.js");
  const buildHtml = await read("docs/build.html");
  const resultHtml = await read("docs/result.html");
  const css = await read("docs/assets/css/uplift.css");
  assert.match(buildHtml, /data-build-craft hidden/);
  assert.match(resultHtml, /data-upgrade-craft hidden/);
  assert.match(build, /startCraft\(els\.craft, \[t\("build\.brief"\), t\("build\.style"\), t\("build\.resultEyebrow"\)\]\)/);
  assert.match(build, /craft\.done\(\)/);
  assert.match(build, /craft\.fail\(\)/);
  assert.match(result, /startCraft\(els\.upgradeCraft, \[t\("upgrade\.before"\), t\("upgrade\.building"\), t\("upgrade\.after"\)\]\)/);
  assert.match(result, /craft\.done\(\)/);
  assert.match(result, /craft\.fail\(\)/);
  // A block layer may never take a click from the buttons below it.
  assert.doesNotMatch(css, /\.craft[^{]*\{[^}]*position:fixed/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\{[\s\S]*?\.craft__block,\.craft__glint\{animation:none!important\}/);
});

test("the step words exist in English and German", async () => {
  const files = ["docs/assets/js/i18n.js", "docs/assets/js/i18n-ui.js", "docs/assets/js/i18n-more-c.js"];
  let text = "";
  for (const file of files) text += await read(file);
  for (const key of ["build.brief", "build.style", "build.resultEyebrow", "upgrade.before", "upgrade.building", "upgrade.after"]) {
    const count = (text.match(new RegExp(`"${key.replaceAll(".", "\\.")}":`, "g")) || []).length;
    assert.ok(count >= 2, `${key} needs an English and a German line, found ${count}`);
  }
});

test("the moving background draws no cross and shows no ad", async () => {
  for (const file of ["docs/assets/js/stars.js", "docs/assets/js/craft.js"]) {
    const source = await read(file);
    assert.doesNotMatch(source, /[\u271D\u2629\u2020]/);
    assert.doesNotMatch(source, /sponsor|advert|adsbygoogle/i);
  }
});
