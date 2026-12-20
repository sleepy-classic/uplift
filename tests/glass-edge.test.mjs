// Uplift — piece 71: one shared glass light edge, sheen and press feedback.
// The checks read the CSS source and the computed contrast, not screenshots.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

const EDGE_VARS = [
  "--glass-edge-strength",
  "--glass-edge-top",
  "--glass-edge-bottom",
  "--glass-sheen",
  "--glass-sheen-size",
  "--glass-sheen-position",
  "--glass-sheen-shift",
];
const SHARED = [".glass", ".glass-quiet", ".hero__panel", ".plan-card", ".hero__score", ".catbar"];

function rulesOf(css) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const list = [];
  let i = 0;
  while (i < clean.length) {
    const open = clean.indexOf("{", i);
    if (open < 0) break;
    const selector = clean.slice(i, open).trim().replace(/\s+/g, " ");
    let depth = 1;
    let j = open + 1;
    while (j < clean.length && depth > 0) {
      if (clean[j] === "{") depth++;
      else if (clean[j] === "}") depth--;
      j++;
    }
    const body = clean.slice(open + 1, j - 1);
    list.push({ selector, body });
    i = j;
  }
  return list;
}

function mediaBlocks(css, query) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const blocks = [];
  let start = clean.indexOf(query);
  while (start >= 0) {
    const open = clean.indexOf("{", start);
    let depth = 0;
    let end = -1;
    for (let i = open; i < clean.length; i++) {
      if (clean[i] === "{") depth++;
      else if (clean[i] === "}") {
        depth--;
        if (depth === 0) { end = i; break; }
      }
    }
    assert.ok(end > open, `unclosed media block: ${query}`);
    blocks.push(clean.slice(open + 1, end));
    start = clean.indexOf(query, end + 1);
  }
  return blocks;
}

function mediaBlock(css, query, marker) {
  const found = mediaBlocks(css, query).find((block) => block.includes(marker));
  assert.ok(found, `missing media block ${query} with ${marker}`);
  return found;
}

function parseVariables(css) {
  const vars = {};
  for (const match of css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;{}]+);/gi)) {
    const key = match[1].toLowerCase();
    if (!(key in vars)) vars[key] = match[2].trim();
  }
  return vars;
}

function lastBlockVariables(css, marker) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const index = clean.indexOf(marker);
  assert.ok(index >= 0, `missing theme block: ${marker}`);
  const open = clean.indexOf("{", index);
  let depth = 0;
  for (let i = open; i < clean.length; i++) {
    if (clean[i] === "{") depth++;
    else if (clean[i] === "}") {
      depth--;
      if (depth === 0) return parseVariables(clean.slice(open + 1, i));
    }
  }
  throw new Error(`unclosed block: ${marker}`);
}

function rgba(token) {
  const match = token.match(/rgba?\(([^)]+)\)/i);
  assert.ok(match, `expected rgba colour: ${token}`);
  const parts = match[1].split(/[,\s/]+/).filter(Boolean).map(Number);
  return { rgb: parts.slice(0, 3), alpha: parts.length >= 4 ? parts[3] : 1 };
}

function sheenPeaks(sheen) {
  let white = 0;
  let gold = 0;
  for (const match of sheen.matchAll(/rgba?\(([^)]+)\)/gi)) {
    const parts = match[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    if (parts.length < 4) continue;
    const [r, g, b, a] = parts;
    if (r === 255 && g === 255 && b === 255) white = Math.max(white, a);
    if (r === 230 && g === 214 && b === 184) gold = Math.max(gold, a);
  }
  return { white, gold };
}

const blend = (front, alpha, back) => front.map((v, i) => alpha * v + (1 - alpha) * back[i]);
const luminance = (rgb) => {
  const channel = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
};
const contrast = (a, b) => {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};
const hexToRgb = (hex) => {
  const raw = hex.replace("#", "");
  const full = raw.length === 3 ? raw.replace(/./g, "$&$&") : raw;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

test("glass edge variables are declared once and the top highlight is brighter than the border", async () => {
  const css = await read("docs/assets/css/uplift.css");
  for (const name of EDGE_VARS) {
    const matches = css.match(new RegExp(`(^|[\\s;{])${name}\\s*:`, "g")) || [];
    assert.equal(matches.length, 1, `${name} is declared ${matches.length} times`);
  }
  const vars = parseVariables(css);
  const edgeTop = rgba(vars["--glass-edge-top"]).alpha;
  const lineStrong = rgba(vars["--line-strong"]).alpha;
  assert.ok(edgeTop > lineStrong, `edge top ${edgeTop} is not brighter than border ${lineStrong}`);
  assert.match(css, /--glass-edge-strength:\s*1\s*;/);
  const min = await read("docs/assets/css/uplift.min.css");
  assert.match(min, /--glass-edge-strength:\s*1/);
  assert.match(min, /--glass-sheen:/);
});

test("edge and sheen pseudo-elements exist on the shared card selector", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const rules = rulesOf(css);

  const edgeRule = rules.find((rule) => rule.body.includes("var(--glass-sheen)") && rule.body.includes("var(--glass-edge-top)"));
  assert.ok(edgeRule, "no shared rule uses the glass sheen and edge variables");
  for (const name of SHARED) {
    assert.ok(edgeRule.selector.includes(`${name}::after`), `edge/sheen pseudo missing ${name}::after`);
  }
  assert.match(edgeRule.body, /z-index:\s*-1/);
  assert.match(edgeRule.body, /pointer-events:\s*none/);
  assert.match(edgeRule.body, /inset:\s*0/);
  assert.match(edgeRule.body, /inset 0 1px 0 var\(--glass-edge-top\)/);
  assert.match(edgeRule.body, /inset 0 -12px 20px -12px var\(--glass-edge-bottom\)/);
  assert.match(edgeRule.body, /opacity:\s*var\(--glass-edge-strength\)/);
  assert.match(edgeRule.body, /background-image:\s*var\(--glass-sheen\)/);

  const beforeRule = rules.find((rule) => rule.selector.includes(".catbar::before") && rule.body.includes("linear-gradient"));
  assert.ok(beforeRule, "no shared gold edge rule on ::before");
  for (const name of SHARED) {
    assert.ok(beforeRule.selector.includes(`${name}::before`), `gold edge missing ${name}::before`);
  }
});

test("hover and focus shift only the pseudo-element sheen in 180-260 ms with a custom curve", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const motion = mediaBlock(css, "@media (prefers-reduced-motion: no-preference)", ".glass:hover::after");
  assert.match(motion, /transition:\s*background-position 220ms var\(--ease-out\)/);
  for (const name of SHARED) {
    assert.ok(motion.includes(`${name}:hover::after`), `hover shift missing ${name}`);
    assert.ok(motion.includes(`${name}:focus-visible::after`), `focus-visible shift missing ${name}`);
    assert.ok(motion.includes(`${name}:focus-within::after`), `focus-within shift missing ${name}`);
  }
  assert.match(motion, /background-position:\s*var\(--glass-sheen-shift\)/);
  assert.match(motion, /transform:\s*scale\(0\.98\)/);
  assert.match(motion, /filter:\s*brightness\(/);
  // The shift is on the pseudo-element, never on the card box.
  assert.doesNotMatch(css, /\.glass:hover\s*\{[^}]*transform/);
  assert.doesNotMatch(css, /\.hero__score:hover\s*\{[^}]*transform/);
});

test("no glass card animates width, height, top or left", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const cardSelector = /(\.glass(?![-\w])|\.glass-quiet(?![-\w])|\.hero__panel(?![-\w])|\.plan-card(?![-\w])|\.hero__score(?![-\w])|\.catbar(?![-\w])|\.btn(?![-\w])|\.icon-btn(?![-\w]))/;
  for (const rule of rulesOf(css)) {
    if (!cardSelector.test(rule.selector)) continue;
    for (const match of rule.body.matchAll(/(?:^|;)\s*(transition|animation)(?:-property)?\s*:\s*([^;]+)/g)) {
      const value = match[2];
      if (match[1] === "transition" && /^(none|opacity,?\s*color)/i.test(value) && !/transform|background-position/.test(value)) continue;
      assert.doesNotMatch(value, /\b(width|height|top|left)\b/i, `${rule.selector} animates geometry: ${value.trim()}`);
    }
  }
  // New shared rules use only compositor/layer properties.
  const motion = mediaBlock(css, "@media (prefers-reduced-motion: no-preference)", ".glass:hover::after");
  for (const match of motion.matchAll(/transition:\s*([^;]+)/g)) {
    assert.doesNotMatch(match[1], /\b(width|height|top|left)\b/i);
  }
});

test("reduced motion keeps the static highlight and leaves the new motion off", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const reduce = mediaBlock(css, "@media (prefers-reduced-motion: reduce)", "var(--glass-sheen-position)");
  for (const name of SHARED) {
    assert.ok(reduce.includes(`${name}::after`), `reduce guard missing ${name}::after`);
  }
  assert.match(reduce, /animation:\s*none !important/);
  assert.match(reduce, /transition:\s*none !important/);
  assert.match(reduce, /background-position:\s*var\(--glass-sheen-position\)/);

  // The static edge and sheen live outside the no-preference guard.
  const motionAt = css.indexOf("@media (prefers-reduced-motion: no-preference)");
  const staticAt = css.indexOf("var(--glass-sheen)");
  assert.ok(staticAt > 0 && staticAt < motionAt, "static sheen must be outside the motion guard");
  assert.doesNotMatch(reduce, /\.hero__panel::after\s*\{\s*opacity:/);
});

test("body text on glass stays at or above 4.5:1 with the sheen at full strength", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const vars = parseVariables(css);
  const peaks = sheenPeaks(vars["--glass-sheen"]);
  assert.ok(peaks.white > 0 && peaks.gold > 0, "sheen has both white and gold light");
  assert.ok(peaks.white <= 0.06, `sheen white alpha ${peaks.white} is too high`);
  assert.ok(peaks.gold <= 0.07, `sheen gold alpha ${peaks.gold} is too high`);

  const ink = rgba(vars["--panel-tint"]).rgb;
  const tintAlpha = rgba(vars["--panel-tint"]).alpha;
  const text = hexToRgb(vars["--text"]);
  const hi = rgba(vars["--glass-hi"]).alpha;
  const dark = (backdrop) => {
    let bg = blend(ink, tintAlpha, backdrop);
    bg = blend([255, 255, 255], hi, bg);
    bg = blend([230, 214, 184], 0.07, bg);
    bg = blend([255, 255, 255], peaks.white, bg);
    bg = blend([230, 214, 184], peaks.gold, bg);
    return bg;
  };
  const warm = contrast(text, dark([242, 200, 121]));
  const worst = contrast(text, dark([255, 255, 255]));
  assert.ok(warm >= 4.5, `warm star frame contrast is ${warm.toFixed(2)}:1`);
  assert.ok(worst >= 4.5, `pure white worst-case contrast is ${worst.toFixed(2)}:1`);

  // Light theme: dark body text on the light glass, with the same sheen.
  const lightVars = lastBlockVariables(css, ':root[data-theme="light"] {\ncolor-scheme: light;');
  const lightText = hexToRgb(lightVars["--text"]);
  const lightTint = rgba(lightVars["--panel-tint"]);
  let lightBg = blend(lightTint.rgb, lightTint.alpha, [255, 255, 255]);
  lightBg = blend([255, 255, 255], rgba(lightVars["--glass-hi"]).alpha, lightBg);
  lightBg = blend([255, 255, 255], peaks.white, lightBg);
  lightBg = blend([230, 214, 184], peaks.gold, lightBg);
  const lightRatio = contrast(lightText, lightBg);
  assert.ok(lightRatio >= 4.5, `light theme body contrast is ${lightRatio.toFixed(2)}:1`);
});
