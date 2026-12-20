// Uplift — the star field and the upgrade animation. Three depths painted
// once, a still frame for less motion, and words the pages already use.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

test("the star field paints 120 desktop and 56 phone points in three depths", async () => {
  const stars = await read("docs/assets/js/stars.js");
  assert.match(stars, /const WIDE = 120/);
  assert.match(stars, /const NARROW = 56/);
  assert.match(stars, /width < 720 \? NARROW : WIDE/);
  assert.match(stars, /i % 10 < 5 \? 0 : i % 10 < 8 \? 1 : 2/);
  for (const word of ["near", "mid"]) {
    assert.ok(stars.includes(`const ${word}`), `stars.js needs a ${word} depth name`);
  }
  assert.match(stars, /parallax: depth === 2 \? 1\.8 : depth === 1 \? 1\.0 : 0\.5/);
  assert.match(stars, /drawImage/);
  assert.match(stars, /WARM_INK/);
  assert.match(stars, /COOL_INK/);
});

test("the points are bold, pulsing, gold and blue, and painted once", async () => {
  const stars = await read("docs/assets/js/stars.js");
  assert.match(stars, /core: near \? 1\.6 \+ Math\.random\(\) : mid \? 1 \+ Math\.random\(\) \* 0\.5 : 0\.5 \+ Math\.random\(\) \* 0\.4/);
  assert.match(stars, /glow: near \? 6 \+ Math\.random\(\) \* 8 : mid \? 3\.5 \+ Math\.random\(\) \* 2\.5 : 2\.2 \+ Math\.random\(\) \* 1\.4/);
  assert.match(stars, /const size = glow \* 2;/);
  assert.match(stars, /const core = Math\.max\(0\.5, point\.core/);
  assert.match(stars, /ctx\.arc\(x, y, core, 0, Math\.PI \* 2\)/);
  assert.match(stars, /pulse: Math\.random\(\) < 0\.3/);
  assert.match(stars, /const breathe = point\.pulse \? 0\.82 \+ 0\.18 \* Math\.sin/);
  assert.match(stars, /cool: i % 5 === 0/);
  assert.match(stars, /const warmCore = dark \? "rgb\(246,222,168\)" : "rgb\(110,68,16\)"/);
  assert.match(stars, /ctx\.fillStyle = point\.cool \? coolCore : warmCore/);
  assert.match(stars, /parallax: depth === 2 \? 1\.8 : depth === 1 \? 1\.0 : 0\.5/);
});

test("no frame loop, no scroll listener and no per-frame work", async () => {
  const stars = await read("docs/assets/js/stars.js");
  assert.doesNotMatch(stars, /requestAnimationFrame/);
  assert.doesNotMatch(stars, /setInterval/);
  assert.doesNotMatch(stars, /IntersectionObserver/);
  assert.doesNotMatch(stars, /addEventListener\("scroll"/);
  assert.doesNotMatch(stars, /const SLOW_MS|FRAME_MS|SPRING|DAMPING|scrollSmooth/);
  assert.match(stars, /dpr = Math\.min\(window\.devicePixelRatio \|\| 1, 1\.25\)/);
  assert.match(stars, /window\.addEventListener\(\s*"resize"/);
  assert.match(stars, /window\.clearTimeout\(resize\)/);
  assert.match(stars, /makePoints\(width < 720 \? NARROW : WIDE\)/);
  assert.equal((stars.match(/makePoints\(/g) || []).length, 2, "one definition, one call in fit");
  assert.match(stars, /prefers-color-scheme: light/);
  assert.match(stars, /"uplift:theme"/);
});

test("the canvas is painted once and the compositor keeps it alive by opacity", async () => {
  const stars = await read("docs/assets/js/stars.js");
  const css = await read("docs/assets/css/uplift.css");
  assert.match(stars, /const fit = \(\) => \{/);
  assert.match(stars, /fit\(\);\s*\n\s*\/\/ Kept so callers/);
  assert.match(css, /\.aura__stars\{position:fixed;inset:0;z-index:1;width:100%;height:100%;pointer-events:none;contain:strict;animation:stars-breathe 14s/);
  assert.match(css, /@keyframes stars-breathe\{from\{opacity:\.76\}to\{opacity:1\}\}/);
  assert.match(css, /\.aura__stars \{ z-index: 1; animation: stars-breathe 14s/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.aura__stars \{ animation: none !important; \}/);
  // No full-screen dark blend mode or will-change canvas.
  assert.doesNotMatch(css, /\.aura__stars\{[^}]*mix-blend-mode:screen/);
  assert.doesNotMatch(css, /\.aura__stars\{[^}]*will-change/);
});

test("the field thins and glass loses its backdrop blur on a phone", async () => {
  const css = await read("docs/assets/css/uplift.css");
  assert.match(css, /@media \(max-width: 719px\) \{[\s\S]*?\.aura__three \{ display: none; \}/);
  assert.match(css, /\.aura__sweep, \.hero__sweep, \.grain \{ display: none; \}/);
  assert.match(css, /\.glass, \.hero__panel,[\s\S]*?backdrop-filter: none !important;/);
  assert.match(css, /\.aura span \{ width: 94vmax; height: 94vmax; \}/);
});

test("the three aura layers still drift in 6 to 12 second cycles", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const block = /\/\* Live background[\s\S]*?html\.is-paused \.aura span,html\.is-paused \.aura span::before\{animation-play-state:paused\}/.exec(css)?.[0] || "";
  assert.ok(block, "the aura block must exist");
  const durations = [...block.matchAll(/animation:[^;}]*?(\d+(?:\.\d+)?)s/g)].map((m) => Number(m[1]));
  assert.ok(durations.length >= 3, "every aura layer needs an animation");
  for (const seconds of durations) {
    assert.ok(seconds >= 6 && seconds <= 12, `aura cycle ${seconds}s must sit between 6s and 12s`);
  }
  assert.match(css, /@keyframes aura-breathe/);
  assert.match(css, /animation:wash-drift 11s/);
});

test("the scroll moves each layer at its own speed and shifts the glow", async () => {
  const css = await read("docs/assets/css/uplift.css");
  // The depth runs on compositor scroll timelines, not root custom properties.
  assert.doesNotMatch(css, /var\(--sy|var\(--bgp/);
  for (const layer of ["one", "two", "three"]) {
    assert.match(css, new RegExp(`\\.aura__${layer}::before\\{[^}]*animation:aura-${layer} `));
    assert.match(css, new RegExp(`\\.aura__${layer} \\{\\s*animation: aura-par-${layer} linear both;\\s*animation-duration: auto;\\s*animation-timeline: scroll\\(root block\\);\\s*animation-range: 0% 100%;\\s*\\}`));
    assert.match(css, new RegExp(`@keyframes aura-par-${layer} \\{ from \\{ translate:[^}]+\\} to \\{ translate:[^}]+\\} \\}`));
  }
  assert.match(css, /\.scene__wash::before\{[^}]*animation:wash-drift 11s/);
  assert.match(css, /@keyframes wash-scroll \{ from \{ opacity: \.82; translate: 0 0; \} to \{ opacity: 1; translate: 0 -4vh; \} \}/);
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
  const ui = await read("docs/assets/js/aura.js");
  const stars = await read("docs/assets/js/stars.js");
  const css = await read("docs/assets/css/uplift.css");
  assert.match(ui, /import \{ initStars \} from "\.\/stars\.js\?v=1\.\d+\.\d+"/);
  assert.match(ui, /initStars\(aura\)/);
  assert.match(ui, /aura\.append\(make\("span", "aura__sweep"\)\)/);
  assert.match(css, /\.aura__stars\{position:fixed;inset:0;z-index:1;/);
  assert.match(css, /\.hero__media \{[^}]*z-index: 0;/);
  assert.match(css, /\.hero--photo \{[^}]*isolation: auto;/);
  assert.match(css, /\.hero \.wrap \{ position: relative; z-index: 2; \}/);
  assert.match(stars, /document\.body\.insertBefore\(canvas, anchor \|\| null\)/);
  // Cream needs a deeper gold and a soft ink veil, never cream on cream.
  assert.match(css, /:root\[data-theme="light"\] \.aura__stars\{mix-blend-mode:multiply\}/);
  assert.match(css, /:root\[data-theme="light"\] \.aura \.aura__veil\{opacity:1\}/);
  assert.match(css, /\.aura \.aura__veil\{[^}]*background:rgba\(26,20,12,\.1\)\}/);
  assert.match(ui, /aura\.prepend\(veil\)/);
  // The sweep and hero light are static layers now, never looping paint.
  const sweep = /\.aura__sweep\{([^}]*)\}/.exec(css)?.[1] || "";
  assert.ok(sweep);
  assert.doesNotMatch(sweep, /animation:/);
  assert.match(sweep, /opacity:\.55/);
  const heroSweep = /\.hero__sweep\{([^}]*)\}/.exec(css)?.[1] || "";
  assert.ok(heroSweep);
  assert.doesNotMatch(heroSweep, /animation:/);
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
  assert.match(craft, /stage/);
  assert.match(css, /\.craft\{[^}]*pointer-events:none/);
  assert.match(css, /@keyframes craft-break\{to\{opacity:0;translate:[\s\S]*?rotate:/);
  assert.match(css, /@keyframes craft-build\{from\{opacity:0;translate:0 14px;scale:\.94\}/);
  assert.match(css, /@keyframes craft-glint/);
  assert.match(css, /\.craft__steps li\.is-on\{color:var\(--text\)/);
});

test("build waits on real steps and result runs the animation with its own words", async () => {
  const build = await read("docs/assets/js/build.js");
  const result = await read("docs/assets/js/result.js");
  const buildHtml = await read("docs/build.html");
  const resultHtml = await read("docs/result.html");
  const css = await read("docs/assets/css/uplift.css");
  const buildCss = await read("docs/assets/css/build.css");
  assert.match(buildHtml, /data-build-wait hidden/);
  assert.match(buildHtml, /data-build-step="read"/);
  assert.match(buildHtml, /data-build-step="words"/);
  assert.match(buildHtml, /data-build-step="restyle"/);
  assert.match(buildHtml, /data-build-step="fast"/);
  assert.match(buildHtml, /data-build-slow[^>]*hidden/);
  assert.match(buildHtml, /href="\/status"/);
  assert.match(resultHtml, /data-upgrade-craft hidden/);
  assert.match(build, /function startBuildWait/);
  assert.match(build, /setTimeout\(show, 300\)/);
  assert.match(build, /60000/);
  assert.match(build, /wait\.step\(progressStep\(event\)\)/);
  assert.match(build, /wait\.finish\(\)/);
  assert.match(build, /wait\.fail\(\)/);
  assert.doesNotMatch(build, /setInterval/, "build steps follow real stream events, never a timer");
  assert.match(build, /applyPayload\(payload, false, true\)/);
  assert.match(build, /animateScore/);
  assert.match(build, /is-entering/);
  assert.match(build, /is-revealed/);
  assert.match(buildCss, /@keyframes build-wait-sheen/);
  assert.match(buildCss, /\.build-result\.is-revealed \{[^}]*transition: opacity 360ms/);
  assert.match(buildCss, /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\.build-wait__sheen\s*\{ animation: none/);
  assert.match(result, /startCraft\(els\.upgradeCraft, WAIT_KEYS\.map\(t\)\)/);
  assert.match(result, /craft\.done\(\)/);
  assert.match(result, /craft\.fail\(\)/);
  // A block layer may never take a click from the buttons below it.
  assert.doesNotMatch(css, /\.craft[^{]*\{[^}]*position:fixed/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\{[\s\S]*?\.craft__block,\.craft__glint\{animation:none!important\}/);
});

test("the step words exist in English and German", async () => {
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
