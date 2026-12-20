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
  assert.match(css, /animation: hero-depth linear both;\n      animation-duration: auto;\n      animation-timeline: scroll\(root block\);\n      animation-range: 0% 100%;/);
  assert.match(css, /@keyframes hero-depth \{ from \{ translate: 0 -1\.4%; \} to \{ translate: 0 2\.2%; \} \}/);
  assert.match(forCss, /animation: for-hero-scroll linear both;\n      animation-duration: auto;\n      animation-timeline: scroll\(root block\);\n      animation-range: 0% 100%;/);
  assert.match(forCss, /@keyframes for-hero-scroll \{[\s\S]*?translate3d\(0, -1\.4%, 0\)[\s\S]*?translate3d\(0, 2\.2%, 0\)/);
});

test("reveals follow the scroll position with transform and opacity only", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const ui = await read("docs/assets/js/aura.js");
  const live = await read("docs/assets/js/live.js");
  // Modern engines run view-timeline reveals on the compositor, glued to scroll.
  assert.match(css, /animation-timeline: view\(\);/);
  assert.match(css, /animation-range: entry 0% cover 34%;/);
  assert.match(css, /@keyframes scroll-reveal \{\s*from \{ opacity: 0; transform: translate3d\(0, 22px, 0\); \}\s*to \{ opacity: 1; transform: translate3d\(0, 0, 0\); \}\s*\}/);
  assert.doesNotMatch(css, /\.js \.reveal \{[^}]*filter: blur\(6px\)/);
  const keys = /@keyframes scroll-reveal \{([\s\S]*?)\n\}/.exec(css)?.[1] || "";
  assert.ok(keys, "the reveal keyframes must exist");
  assert.doesNotMatch(keys, /width:|height:|margin:|padding:/, "reveals never change layout");
  // Older engines get a direct scroll fallback that writes only opacity/transform.
  assert.match(ui, /export function attachScrollReveal/);
  assert.match(ui, /el\.style\.opacity = String/);
  assert.match(ui, /el\.style\.transform = `translate3d\(0, \$\{/);
  assert.match(ui, /window\.addEventListener\("scroll", schedule, \{ passive: true \}\)/);
  assert.match(ui, /prefers-reduced-motion: reduce/);
  assert.match(ui, /root\.classList\.add\("reveal-fallback"\)/);
  assert.match(live, /attachScrollReveal\(items\)/);
  const revealBlock = live.slice(live.indexOf("export function initReveals"), live.indexOf("/** A small tilt"));
  assert.ok(revealBlock.length > 0);
  assert.doesNotMatch(revealBlock, /IntersectionObserver/);
  // A scroll progress line tracks the page (not a layout box).
  assert.match(css, /\.page::after \{[\s\S]*?animation-timeline: scroll\(root block\)/);
  assert.match(css, /\.page::after \{[\s\S]*?height: 2px/);
});

test("reveals wait for first paint and vary by kind", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const ui = await read("docs/assets/js/aura.js");
  const live = await read("docs/assets/js/live.js");
  const paint = await read("docs/assets/js/paint.js");
  const pricing = await read("docs/assets/js/pricing.js");
  assert.match(paint, /export const afterFirstPaint = \(fn\) => requestAnimationFrame\(\(\) => setTimeout\(fn\)\)/);
  assert.match(ui, /afterFirstPaint\(\(\) => \{/);
  assert.match(live, /afterFirstPaint\(\(\) => \{/);
  assert.match(ui, /classList\.add\("reveal-ready"\)/);
  assert.match(ui, /dataset\.reveal = revealKind/);
  assert.match(css, /\.js\.reveal-ready \[data-reveal\] \{[\s\S]*?animation-timeline: view\(\);/);
  for (const kind of ["rise", "lede", "lift", "row"]) {
    assert.match(css, new RegExp(`\\.js\\.reveal-ready \\[data-reveal="${kind}"\\]`));
  }
  assert.match(css, /@keyframes scroll-rise/);
  assert.match(css, /@keyframes scroll-lede/);
  assert.match(css, /@keyframes scroll-lift/);
  assert.match(css, /@keyframes scroll-row/);
  // Section heads split into heading and lede; cards lift, rows settle.
  assert.match(ui, /revealTargets/);
  assert.match(ui, /getBoundingClientRect\(\)\.top > innerHeight\)/);
  assert.match(pricing, /from "\.\/aura\.js\?v=1\.50\.0"/);
  assert.match(pricing, /initReveal\(\)/);
});

test("phones keep scroll depth and reveals but stop idle loops", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const stage = await read("docs/assets/css/stage.css");
  const index = await read("docs/index.html");
  const app = await read("docs/assets/js/app.js");
  assert.match(css, /@keyframes hero-depth \{ from \{ translate: 0 -1\.4%; \} to \{ translate: 0 2\.2%; \} \}/);
  assert.match(css, /\.aura span::before \{ animation: none; \}/);
  assert.match(css, /\.scene__wash::before \{ animation: none; \}/);
  assert.match(css, /:root \.hero__media img \{ animation: none; \}/);
  assert.match(css, /@supports \(animation-timeline: scroll\(\)\) \{[\s\S]*?@media \(max-width: 719px\) \{\s*:root \.hero__media img \{\s*animation: hero-depth linear both;\s*animation-duration: auto;\s*animation-timeline: scroll\(root block\);\s*animation-range: 0% 100%;/);
  assert.match(css, /\.aura__one::before\{[^}]*animation:aura-one 9s[^}]*\}\n\.aura__two::before/);
  assert.match(css, /\.reveal-fallback \[data-reveal\]:not\(\.is-in\) \{/);
  assert.match(stage, /@supports \(animation-timeline: scroll\(\)\) \{[\s\S]*?animation: hero-drift 34s ease-in-out infinite alternate, hero-depth linear both;/);
  assert.match(stage, /orb\.png/);
  assert.doesNotMatch(css, /orb\.svg/);
  // The demo frames no longer load before first paint.
  assert.doesNotMatch(index, /<iframe[^>]*data-compare-(?:before|after)[^>]*\ssrc=/);
  assert.match(index, /<iframe data-compare-before data-demo-before data-src="demo\/sample-before\.html\?v=1\.50\.0"/);
  assert.match(index, /<iframe data-compare-after data-demo-after data-src="demo\/sample-upgrade\.html\?v=1\.50\.0"/);
  // The 135 KB home module waits for load: it is inert inside a template and
  // inserted as a module script on load, after the first paint.
  assert.match(index, /<template data-late-module>\s*<script type="module" src="assets\/js\/pages\/home\.min\.js\?v=1\.50\.0"><\/script>\s*<\/template>/);
  assert.match(index, /addEventListener\("load", \(\) => requestAnimationFrame\(\(\) => \{[\s\S]*?document\.head\.append\(s\)/);
  assert.match(app, /rootMargin: "700px 0px"/);
  assert.match(app, /setTimeout\(loadFrames, 1400\)/);
});

test("less motion turns the scroll reveals into a still, visible page", async () => {
  const css = await read("docs/assets/css/uplift.css");
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.js \.reveal, \.js \[data-reveal\],[\s\S]*?animation: none !important;/);
  assert.match(css, /\.js \.reveal, \.js \[data-reveal\],\s*\n\s*\.js \.section__glow \{ transform: none !important; opacity: 1 !important; \}/);
  assert.match(css, /\.page::after \{ display: none !important; animation: none !important; \}/);
});

test("scroll depth runs on CSS timelines, never on a root property write", async () => {
  const ui = await read("docs/assets/js/ui.js");
  const css = await read("docs/assets/css/uplift.css");
  assert.doesNotMatch(ui, /current \+= \(target - current\)/);
  assert.doesNotMatch(ui, /setProperty\("--sy"/);
  assert.doesNotMatch(ui, /setProperty\("--bgp"/);
  assert.match(css, /@supports \(animation-timeline: scroll\(\)\)/);
  assert.match(css, /animation-duration: auto;\s*animation-timeline: scroll\(root block\);\s*animation-range: 0% 100%;/);
  assert.match(css, /@keyframes wash-scroll/);
  // The section palette follows an IntersectionObserver line, not a scroll listener.
  const scene = ui.slice(ui.indexOf("export function initScrollScene"), ui.indexOf("/** Glass panels"));
  assert.match(scene, /IntersectionObserver/);
  assert.doesNotMatch(scene, /addEventListener\("scroll"/);
  assert.doesNotMatch(scene, /requestAnimationFrame/);
  // Scene colours touch only the small wash layer, so style invalidation stays tiny.
  assert.match(ui, /wash\.dataset\.scene = scene/);
  assert.doesNotMatch(ui, /root\.dataset\.scene/);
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

test("a page cross-fades by opacity in 160 ms", async () => {
  const css = await read("docs/assets/css/uplift.css");
  assert.match(css, /::view-transition-new\(root\) \{ animation: vt-in 160ms/);
  assert.match(css, /@keyframes vt-in \{ from \{ opacity: 0; \} \}/);
  assert.doesNotMatch(css, /@keyframes vt-(?:in|out) \{[^}]*transform:/);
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
