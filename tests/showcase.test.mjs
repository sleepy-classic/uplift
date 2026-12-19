// Uplift — the three example cards under the hero. The motion is CSS only:
// scroll-driven, inside one support query, and absent in every fallback.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { parseHTML } from "linkedom";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

function blockFrom(css, start) {
  const open = css.indexOf("{", start);
  assert.ok(open > -1, "block needs an opening brace");
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}" && --depth === 0) return css.slice(start, i + 1);
  }
  assert.fail("block is not closed");
}

const SUPPORTS = "@supports ((animation-timeline: scroll()) and (animation-range: 0% 100%))";

test("three real example cards sit under the hero and keep their links", async () => {
  const html = await read("docs/index.html");
  const { document } = parseHTML(html);
  const showcase = document.querySelector(".showcase");
  assert.ok(showcase, "the showcase section exists");
  const cards = [...showcase.querySelectorAll(".show-card")];
  assert.equal(cards.length, 3, "three example cards");
  assert.deepEqual(
    cards.map((card) => card.getAttribute("href")),
    ["demos/sommer/", "demos/backhaus/", "demos/meyer/"],
  );
  for (const card of cards) {
    assert.ok(card.querySelector(".demo-card__name")?.textContent.trim(), "each card has a name");
    assert.ok(card.querySelector(".demo-card__kind")?.textContent.trim(), "each card has a kind");
    assert.ok(card.querySelector(".demo-card__go")?.textContent.trim(), "each card has a link label");
    const target = path.join(root, "docs", card.getAttribute("href"), "index.html");
    assert.ok(existsSync(target), `the linked example page exists: ${target}`);
  }
  // Under the hero, before the ticker and the checks.
  const heroAt = html.indexOf('id="top"');
  const showcaseAt = html.indexOf('class="showcase"');
  const tickerAt = html.indexOf('class="ticker ticker--hero');
  assert.ok(heroAt > -1 && showcaseAt > heroAt && showcaseAt < tickerAt, "cards come right below the hero");
  // The existing example cards in the before/after section stay as they were.
  const examples = html.slice(html.indexOf('id="examples"'), html.indexOf('id="best"'));
  for (const href of ["demos/sommer/", "demos/meyer/", "demos/feld/"]) {
    assert.ok(examples.includes(`href="${href}"`), `existing example link stays: ${href}`);
  }
});

test("the card motion is CSS scroll-driven inside the support query", async () => {
  const css = await read("docs/assets/css/uplift.css");
  assert.ok(css.includes(SUPPORTS), "exact support query is present");
  const block = blockFrom(css, css.indexOf(SUPPORTS));
  assert.match(block, /@media \(prefers-reduced-motion: no-preference\)/);
  assert.match(block, /\.js \.showcase \.demo-card\s*\{[^}]*animation: show-card-rise 260ms[^}]*both;/);
  assert.match(block, /animation-timeline: view\(block\);/);
  assert.match(block, /animation-range: entry 0% entry 100%;/);
  assert.match(block, /animation-delay: 0ms/);
  assert.match(block, /animation-delay: 60ms/);
  assert.match(block, /animation-delay: 120ms/);
  const keyframes = blockFrom(css, css.indexOf("@keyframes show-card-rise"));
  assert.match(keyframes, /from \{ opacity: 0; transform: translate3d\(0, 18px, 0\); \}/);
  assert.match(keyframes, /to \{ opacity: 1; transform: translate3d\(0, 0, 0\); \}/);
  assert.doesNotMatch(keyframes, /(?:width|height|top|left|margin|padding|filter)\s*:/, "only transform and opacity move");
  const offset = Number(/translate3d\(0, (\d+)px, 0\)/.exec(keyframes)?.[1]);
  assert.ok(offset >= 12 && offset <= 24, `offset ${offset}px sits between 12 and 24`);
  const duration = Number(/show-card-rise (\d+)ms/.exec(block)?.[1]);
  assert.ok(duration > 0 && duration < 400, `duration ${duration}ms settles under 400 ms`);
  // No new script drives the cards.
  for (const file of ["docs/assets/js/app.js", "docs/assets/js/live.js", "docs/assets/js/ui.js", "docs/assets/js/main.js"]) {
    try {
      const js = await read(file);
      assert.doesNotMatch(js, /showcase|show-card-rise|show-card/, `${file} stays out of the card motion`);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
});

test("without support, without JS or with reduced motion the cards are simply visible", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const html = await read("docs/index.html");
  const supportsAt = css.indexOf(SUPPORTS);
  const base = css.slice(0, supportsAt);
  const baseSelectors = /(?:^|\n)\.showcase \.demo-card\s*\{([^}]*)\}/g;
  let baseRules = 0;
  for (const match of base.matchAll(baseSelectors)) {
    baseRules++;
    assert.doesNotMatch(match[1], /(?:^|[;\s])(?:opacity|transform|animation|visibility|display)\s*:/, "base rule hides nothing");
  }
  assert.ok(baseRules >= 1, "the base card layout exists before the animation block");
  assert.match(css, /\.showcase \.demo-card \{[^}]*min-height: 116px;/);
  assert.match(css, /\.showcase \.demo-card \{[^}]*min-height: 216px;[^}]*\}/);
  const supportsBlock = blockFrom(css, supportsAt);
  const outside = css.slice(0, supportsAt) + css.slice(supportsAt + supportsBlock.length);
  assert.doesNotMatch(outside, /animation(?:-name)?\s*:\s*show-card-rise/, "no animation runs outside the support query");
  assert.match(supportsBlock, /\.js \.showcase \.demo-card/, "animation needs the js class");
  // Static HTML has no js class, no hidden cards and no inline style that hides or shifts them.
  const { document } = parseHTML(html);
  assert.equal(document.documentElement.className.includes("js"), false, "the static page is the no-JS state");
  const cards = [...document.querySelectorAll(".showcase .show-card")];
  assert.equal(cards.length, 3);
  for (const card of cards) {
    assert.equal(card.hasAttribute("hidden"), false);
    assert.equal(card.hasAttribute("aria-hidden"), false);
    assert.equal(card.hasAttribute("style"), false);
    assert.ok(card.textContent.trim().length > 10);
  }
});
