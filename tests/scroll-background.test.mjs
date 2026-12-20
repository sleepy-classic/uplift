// Uplift — the scroll-linked background runs on CSS scroll timelines, with no
// background scroll listener and only opacity/transform-family keyframes.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

function blockAt(css, open) {
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    else if (css[i] === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(open, i + 1);
    }
  }
  return "";
}

function supportsScrollBlocks(css) {
  const blocks = [];
  const re = /@supports\s*\(\s*animation-timeline\s*:\s*scroll\(\)\s*\)\s*\{/g;
  for (const match of css.matchAll(re)) {
    const open = match.index + match[0].length - 1;
    blocks.push(blockAt(css, open));
  }
  return blocks;
}

function keyframesIn(css) {
  const frames = [];
  const re = /@keyframes\s+([\w-]+)\s*\{/g;
  for (const match of css.matchAll(re)) {
    const open = match.index + match[0].length - 1;
    const block = blockAt(css, open);
    const body = block.slice(1, -1);
    const props = new Set();
    for (const inner of body.matchAll(/\{([^{}]*)\}/g)) {
      for (const decl of inner[1].split(";")) {
        const name = decl.split(":")[0]?.trim();
        if (name) props.add(name);
      }
    }
    frames.push({ name: match[1], props: [...props], block });
  }
  return frames;
}

const ALLOWED = new Set(["opacity", "transform", "translate", "scale", "rotate"]);

for (const file of ["uplift", "stage", "for"]) {
  test(`${file} built CSS guards scroll timelines and orders the properties`, async () => {
    const css = await read(`docs/assets/css/${file}.min.css`);
    const blocks = supportsScrollBlocks(css);
    assert.ok(blocks.length > 0, `${file} needs @supports (animation-timeline: scroll())`);
    assert.doesNotMatch(css, /@supports[^{]*scroll\(root block\)/, "old scroll(root block) support test must be gone");

    for (const block of blocks) {
      assert.match(block, /@media\s*\(\s*prefers-reduced-motion\s*:\s*no-preference\s*\)/, "scroll motion must be guarded by no-preference");
      assert.doesNotMatch(block, /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/, "scroll motion must not run under reduce");

      const frames = keyframesIn(block);
      assert.ok(frames.length > 0, "the scroll block needs @keyframes");
      for (const frame of frames) {
        assert.ok(frame.props.length > 0, `${frame.name} needs animated properties`);
        for (const prop of frame.props) {
          assert.ok(ALLOWED.has(prop), `${frame.name} animates ${prop}, which is not opacity/transform-family`);
        }
      }
    }
  });

  test(`${file} built CSS puts duration and timeline after the animation shorthand`, async () => {
    const css = await read(`docs/assets/css/${file}.min.css`);
    const declarations = [];
    const re = /animation-timeline\s*:[^;}]*scroll\(root block\)/g;
    for (const match of css.matchAll(re)) {
      const open = css.lastIndexOf("{", match.index);
      const close = css.indexOf("}", match.index);
      declarations.push(css.slice(open + 1, close));
    }
    assert.ok(declarations.length > 0, `${file} needs scroll(root block) rules`);
    for (const decl of declarations) {
      const shorthand = decl.search(/(?:^|;)animation\s*:/);
      const duration = decl.search(/animation-duration\s*:/);
      const timeline = decl.search(/animation-timeline\s*:[^;}]*scroll\(root block\)/);
      const range = decl.search(/animation-range\s*:/);
      assert.ok(shorthand !== -1 && duration !== -1 && timeline !== -1 && range !== -1, `missing longhand in ${decl.slice(0, 180)}`);
      assert.match(decl.slice(duration, timeline), /animation-duration\s*:[^;]*auto/, `${file} needs animation-duration: auto`);
      assert.ok(shorthand < duration && duration < timeline && timeline < range, `${file} must order animation, duration, timeline, range: ${decl.slice(0, 180)}`);
    }
  });
}

test("the background scroll listener and its rAF loop are gone; the reveal fallback stays gated", async () => {
  const ui = await read("docs/assets/js/ui.js");
  const auraSource = await read("docs/assets/js/aura.js");
  const stars = await read("docs/assets/js/stars.js");

  const aura = auraSource.slice(auraSource.indexOf("export function initAura"));
  assert.ok(aura.length > 0);
  assert.doesNotMatch(aura, /addEventListener\(\s*["']scroll["']/);
  assert.doesNotMatch(aura, /requestAnimationFrame/);
  assert.doesNotMatch(ui, /setProperty\(\s*["']--sy["']/);
  assert.doesNotMatch(ui, /setProperty\(\s*["']--bgp["']/);

  const scene = ui.slice(ui.indexOf("export function initScrollScene"), ui.indexOf("/** Glass panels"));
  assert.ok(scene.length > 0);
  assert.doesNotMatch(scene, /addEventListener\(\s*["']scroll["']/);
  assert.doesNotMatch(scene, /requestAnimationFrame/);
  assert.match(scene, /new IntersectionObserver/);
  assert.match(scene, /wash\.dataset\.scene = scene/);
  assert.doesNotMatch(scene, /pagehide|visibilitychange/);

  assert.doesNotMatch(stars, /addEventListener\(\s*["']scroll["']/);
  assert.doesNotMatch(stars, /requestAnimationFrame/);

  const reveal = auraSource.slice(auraSource.indexOf("export function attachScrollReveal"), auraSource.indexOf("export function initReveal"));
  const gate = reveal.indexOf('CSS?.supports?.("animation-timeline: view()")');
  const fallback = reveal.indexOf('window.addEventListener("scroll"');
  assert.ok(gate !== -1 && fallback !== -1 && gate < fallback, "the old-browser reveal fallback must stay behind its feature test");
});

test("the reduced-motion and layer rules keep the background still, visible and behind the hero", async () => {
  const css = await read("docs/assets/css/uplift.css");
  assert.match(css, /\.aura span\{animation:none !important;translate:none !important;opacity:1\}/);
  assert.match(css, /\.aura span::before\{animation:none !important;opacity:\.9\}/);
  assert.match(css, /\.scene__wash\{animation:none !important;transform:none !important;opacity:1\}/);
  assert.match(css, /\.scene__wash::before\{animation:none !important;transform:none !important\}/);

  const aura = /\.aura\{([^}]*)\}/.exec(css)?.[1] || "";
  const scene = /\.scene\{([^}]*)\}/.exec(css)?.[1] || "";
  const grain = /\.grain \{([^}]*)\}/.exec(css)?.[1] || "";
  for (const [name, rule] of [["aura", aura], ["scene", scene], ["grain", grain]]) {
    assert.match(rule, /pointer-events:\s*none/, `${name} must not block clicks`);
  }
  assert.match(css, /\.page \{ z-index: 1; \}/);
  assert.match(css, /\.hero \.wrap \{ position: relative; z-index: 2; \}/);
});
