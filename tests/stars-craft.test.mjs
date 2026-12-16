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
  assert.match(stars, /depth === 2 \? 1\.8 : depth === 1 \? 1\.0 : 0\.5/);
  assert.match(stars, /drawImage/);
  assert.match(stars, /WARM_INK/);
});

test("the points are bold, pulsing, gold and blue, and fast enough to see", async () => {
  const stars = await read("docs/assets/js/stars.js");
  // Near points: 1.6 to 2.6 px core, 6 to 14 px glow. Then mid and far.
  assert.match(stars, /core: near \? 1\.6 \+ Math\.random\(\) : mid \? 1 \+ Math\.random\(\) \* 0\.5 : 0\.5 \+ Math\.random\(\) \* 0\.4/);
  assert.match(stars, /glow: near \? 6 \+ Math\.random\(\) \* 8 : mid \? 3\.5 \+ Math\.random\(\) \* 2\.5 : 2\.2 \+ Math\.random\(\) \* 1\.4/);
  assert.match(stars, /const size = glow \* 2;/);
  assert.match(stars, /const core = Math\.max\(0\.5, point\.core/);
  assert.match(stars, /ctx\.arc\(x, y, core, 0, Math\.PI \* 2\)/);
  // About 30 percent pulse slowly in size and brightness.
  assert.match(stars, /pulse: Math\.random\(\) < 0\.3/);
  assert.match(stars, /breathe = point\.pulse \? 0\.78 \+ 0\.32 \* Math\.sin/);
  // Four gold to one pale blue.
  assert.match(stars, /cool: i % 5 === 0/);
  assert.match(stars, /Math\.sin\(time \* point\.tw \+ point\.phase\)/);
  // Drift 8 to 20 px a second, and each point keeps its depth.
  assert.match(stars, /vy: near \? 14 \+ Math\.random\(\) \* 6 : mid \? 10 \+ Math\.random\(\) \* 4 : 8 \+ Math\.random\(\) \* 2/);
  assert.match(stars, /parallax: depth === 2 \? 1\.8 : depth === 1 \? 1\.0 : 0\.5/);
});

test("the star field runs on the frame loop with a spring step and 30 fps skip", async () => {
  const stars = await read("docs/assets/js/stars.js");
  assert.match(stars, /window\.requestAnimationFrame\(loop\)/);
  assert.match(stars, /const FRAME_MS = 1000 \/ 30/);
  assert.match(stars, /const FRAME_SKIP_MS = FRAME_MS - 1\.5/);
  assert.match(stars, /if \(last && now - last < FRAME_SKIP_MS\) return;/);
  // Every step comes from the frame clock, never from a fixed tick.
  assert.match(stars, /const step = last \? now - last : 0/);
  assert.match(stars, /const dt = step \? Math\.min\(step \/ 1000, MAX_DT\) : 1 \/ 30/);
  // The scroll offset eases with a spring instead of using the raw scroll.
  assert.match(stars, /const SPRING = 144/);
  assert.match(stars, /const DAMPING = 24/);
  assert.match(stars, /const force = \(scrollTarget - scrollSmooth\) \* SPRING/);
  assert.match(stars, /scrollVelocity \+= \(force - scrollVelocity \* DAMPING\) \* dt/);
  assert.match(stars, /scrollSmooth \+= scrollVelocity \* dt/);
  assert.doesNotMatch(stars, /Math\.exp\(-dt/);
  // The scroll listener only records the target position.
  const handler = stars.slice(stars.indexOf('window.addEventListener("scroll"'), stars.indexOf('document.addEventListener("visibilitychange"'));
  assert.match(handler, /scrollTarget = window\.scrollY \|\| 0;/);
  assert.doesNotMatch(handler, /paint\(|drawImage|requestAnimationFrame/, "the scroll handler must not paint");
  // Pure transform work: no layout property is written or read in the frame.
  const paint = stars.slice(stars.indexOf("const paint = (now, dt)"), stars.indexOf("const thin ="));
  assert.doesNotMatch(paint, /offsetTop|offsetLeft|getBoundingClientRect|clientHeight|innerHeight|scrollY/);
  assert.doesNotMatch(paint, /\.style\.(top|left|margin)/);
  assert.match(paint, /ctx\.setTransform\(dpr, 0, 0, dpr, 0, 0\)/);
  // Any canvas effect caps the ratio at 1.5, on phone and desktop alike.
  assert.match(stars, /dpr = Math\.min\(window\.devicePixelRatio \|\| 1, 1\.5\)/);
  const result = await read("docs/assets/js/result.js");
  assert.match(result, /const dpr = Math\.min\(window\.devicePixelRatio \|\| 1, 1\.5\)/);
  assert.match(stars, /document\.addEventListener\("visibilitychange"/);
  assert.match(stars, /if \(document\.hidden\) stop\(\)/);
  assert.match(stars, /if \(!onScreen \|\| document\.hidden \|\| still\(\)\)/);
  assert.match(stars, /if \(still\(\)\) \{\n      if \(onScreen && !document\.hidden\) paint\(performance\.now\(\), 0\);\n      return;/);
  assert.match(stars, /prefers-reduced-motion: reduce/);
  assert.match(stars, /prefers-color-scheme: light/);
  // Off-screen canvases are observed and the loop is gated by that state.
  assert.match(stars, /if \("IntersectionObserver" in window\) \{\n    onScreen = false;/);
  assert.match(stars, /const observer = new IntersectionObserver/);
  assert.match(stars, /observer\.observe\(canvas\)/);
  assert.match(stars, /onScreen = entry\.isIntersecting/);
  assert.match(stars, /if \(onScreen\) run\(\);\n          else stop\(\);/);
  // The stars are made once, never per frame.
  assert.equal((stars.match(/makePoints\(/g) || []).length, 2, "one definition, one call in fit");
});

test("the field thins on a slow device instead of dropping frames", async () => {
  const stars = await read("docs/assets/js/stars.js");
  const css = await read("docs/assets/css/uplift.css");
  assert.match(stars, /const SLOW_MS = 50/);
  assert.match(stars, /if \(slow >= SLOW_FRAMES\) \{\n        thin\(\);/);
  assert.match(stars, /points = points\.slice\(0, Math\.max\(MIN_POINTS, Math\.floor\(points\.length \* 0\.6\)\)\)/);
  // The canvas keeps its own layer, and no node is added or removed.
  assert.match(css, /\.aura__stars\{[^}]*will-change:transform\}/);
  assert.doesNotMatch(stars, /appendChild|removeChild|\.remove\(\)/);
});

test("a static CSS gradient stays under the canvas for the no-canvas case", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const rule = /\.aura\{([^}]*)\}/.exec(css)?.[1] || "";
  assert.match(rule, /background:radial-gradient/);
  assert.match(rule, /rgba\(var\(--g,238,216,172\),\.18\)/);
  assert.match(rule, /rgba\(var\(--b,126,176,220\),\.14\)/);
  assert.doesNotMatch(rule, /animation:/);
});

test("the stars sit above the photo and under the text, in both themes", async () => {
  const ui = await read("docs/assets/js/ui.js");
  const stars = await read("docs/assets/js/stars.js");
  const css = await read("docs/assets/css/uplift.css");
  assert.match(ui, /import \{ initStars \} from "\.\/stars\.js\?v=1\.\d+\.\d+"/);
  assert.match(ui, /initStars\(aura\)/);
  assert.match(ui, /aura\.append\(make\("span", "aura__sweep"\)\)/);
  // The canvas leaves the contained aura layer, so the screen blend reaches
  // the hero picture. It is fixed above the photo and under the text.
  assert.match(css, /\.aura__stars\{position:fixed;inset:0;z-index:1;[^}]*mix-blend-mode:screen/);
  assert.match(css, /\.hero__media \{[^}]*z-index: 0;/);
  assert.match(css, /\.hero--photo \{[^}]*isolation: auto;/);
  assert.match(css, /\.hero \.wrap \{ position: relative; z-index: 2; \}/);
  assert.match(stars, /document\.body\.insertBefore\(canvas, anchor \|\| null\)/);
  // Cream needs a deeper gold and a soft ink veil, never cream on cream.
  assert.match(css, /:root\[data-theme="light"\] \.aura__stars\{mix-blend-mode:multiply\}/);
  assert.match(css, /:root\[data-theme="light"\] \.aura \.aura__veil\{opacity:1\}/);
  assert.match(css, /\.aura \.aura__veil\{[^}]*background:rgba\(26,20,12,\.1\)\}/);
  assert.match(ui, /aura\.prepend\(veil\)/);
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
  // One pack per language now. Two packs hold the English and German words.
  const files = ["docs/assets/js/i18n.js", "docs/assets/js/i18n-de.js"];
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
