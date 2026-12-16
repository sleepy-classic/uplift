// Uplift — the motion layer. Small moves, one pass, no motion when the system
// asks for less, and no frame work while the tab is hidden.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

test("home, category and AI headlines use the word stagger", async () => {
  const app = await read("docs/assets/js/app.js");
  const forJs = await read("docs/assets/js/for.js");
  const ai = await read("docs/assets/js/ai.js");
  const live = await read("docs/assets/js/live.js");
  for (const source of [app, forJs, ai]) assert.match(source, /initWords\(/);
  assert.match(app, /initWords\(document\.querySelector\("\.hero h1"\)\)/);
  assert.match(forJs, /initWords\(document\.querySelector\("\.for-title"\)\)/);
  assert.match(ai, /initWords\(document\.querySelector\("\.ai-title"\)\)/);
  assert.match(live, /function initWords/);
  assert.match(live, /prefers-reduced-motion: reduce/);
});

test("the word move is short, staggered and has no blur on text", async () => {
  const css = await read("docs/assets/css/uplift.css");
  assert.match(css, /\.u-word>span\{[^}]*animation:u-word-rise \.42s[^}]*animation-delay:calc\(var\(--i,0\)\*32ms \+ 40ms\)/);
  assert.match(css, /@keyframes u-word-rise\{to\{transform:none\}\}/);
  assert.doesNotMatch(css, /\.u-word[^}]*filter:/);
});

test("the home hero pushes in for 20 seconds and lets the field show", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const forCss = await read("docs/assets/css/for.css");
  assert.match(css, /@keyframes hero-push \{\n  from \{ transform: scale\(1\.02\) translate3d\(0, 0, 0\); \}/);
  assert.match(css, /to \{ transform: scale\(1\.1\) translate3d\(-1\.8%, -1\.4%, 0\); \}/);
  assert.match(css, /animation: hero-push 20s var\(--ease-in-out\) infinite alternate/);
  assert.match(css, /\.hero__media \{[^}]*mask-image: linear-gradient\(180deg, transparent 0, #000 9%, #000 88%, transparent 100%\)/);
  assert.match(forCss, /@keyframes hero-drift \{ from \{ transform: scale\(1\.005\); \} to \{ transform: scale\(1\.02\); \} \}/);
  assert.match(forCss, /animation: hero-drift 20s ease-in-out infinite alternate/);
  assert.match(css, /min\(calc\(var\(--sy, 0\) \* 0\.1px\), 40px\)/);
  assert.match(forCss, /min\(calc\(var\(--sy, 0\) \* 0\.1px\), 40px\)/);
});

test("sections reveal once in 360 ms and stay visible", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const live = await read("docs/assets/js/live.js");
  assert.match(css, /\.js \.reveal \{[\s\S]*?filter: blur\(6px\)[\s\S]*?360ms/);
  assert.match(css, /\[data-reveal\]\{[^}]*opacity:1[^}]*\.36s/);
  assert.doesNotMatch(css, /\[data-reveal\]\{[^}]*filter:blur\(6px\)/);
  assert.match(live, /observer\.unobserve\(entry\.target\)/);
});

test("counters count on view and add the gold sweep", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const live = await read("docs/assets/js/live.js");
  const numbers = await read("docs/assets/js/numbers.js");
  assert.match(css, /\.score-ring\.is-counting::after/);
  assert.match(css, /@keyframes count-sweep/);
  assert.match(live, /classList\.add\("is-counting"\)/);
  assert.match(live, /IntersectionObserver/);
  assert.match(numbers, /classList\.add\("is-counting"\)/);
  assert.match(numbers, /animateNumber\(node, value\)/);
});

test("buttons press down 2 px and get a gold edge", async () => {
  const css = await read("docs/assets/css/uplift.css");
  assert.match(css, /\.btn:active, \.for-chip:active[^{]*\{ translate: 0 2px; \}/);
  assert.match(css, /\.btn:focus-visible, \.for-chip:focus-visible/);
  assert.match(css, /rgba\(230, 214, 184, 0\.2\)/);
});

test("a page fades up 12 px in 180 ms", async () => {
  const css = await read("docs/assets/css/uplift.css");
  assert.match(css, /::view-transition-new\(root\) \{ animation: vt-in 180ms/);
  assert.match(css, /@keyframes vt-in \{ from \{ opacity: 0; transform: translateY\(12px\); \} \}/);
  assert.match(css, /\.js \.page \{ animation: page-in 220ms/);
});

test("less motion turns every move off and a hidden tab pauses it", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const forCss = await read("docs/assets/css/for.css");
  assert.match(css, /html\.is-paused[\s\S]*?animation-play-state: paused !important/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\{[\s\S]*?\.hero__media picture[\s\S]*?animation: none !important/);
  assert.match(forCss, /\.for-hero__media picture \{ animation: none !important; \}/);
  assert.match(css, /\.u-word>span\{animation:none;transform:none\}/);
});

test("no cross or religious word is in the pages", async () => {
  const pages = [
    "docs/index.html",
    "docs/for/gastronomie/index.html",
    "docs/for/handwerk/index.html",
    "docs/for/friseur/index.html",
    "docs/for/praxis/index.html",
    "docs/for/shop/index.html",
    "docs/ai/index.html",
    "docs/build.html",
  ];
  for (const file of pages) {
    // crossorigin is a font-preload attribute, not a word in the copy.
    const html = (await read(file)).toLowerCase().replace(/\bcrossorigin(?:=(?:"[^"]*"|'[^']*'|[^\s>]+))?/g, "");
    for (const word of ["church", "mosque", "jesus", "christ", "islam", "muslim", "halal", "ramadan", "cross", "kreuz"]) {
      assert.equal(html.includes(word), false, `${file} has ${word}`);
    }
  }
});
