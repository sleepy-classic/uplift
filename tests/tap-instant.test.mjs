// Uplift — taps stay instant. These checks hold the CSS visibility rules,
// the menu and theme state, and the no-idle-callback rule.
import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const docs = path.join(root, "docs");
const cssDir = path.join(docs, "assets/css");
const jsDir = path.join(docs, "assets/js");
const read = (file) => readFile(path.join(root, file), "utf8");

function withoutComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

function rules(css) {
  const clean = withoutComments(css);
  const list = [];
  for (const match of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = match[1].trim().replace(/\s+/g, " ");
    if (!selector || selector.startsWith("@")) continue;
    list.push({ selector, body: match[2] });
  }
  return list;
}

function selectors(selector) {
  return selector
    .split(",")
    .map((part) => part.trim().replace(/\s+/g, " "))
    .filter(Boolean);
}

function classesOf(selector) {
  return new Set([...selector.matchAll(/\.([a-zA-Z0-9_-]+)/g)].map((match) => match[1]));
}

function sharesClass(a, b) {
  const left = classesOf(a);
  for (const name of classesOf(b)) if (left.has(name)) return true;
  return false;
}

/** Return every content-visibility selector that breaks a safety rule. */
function visibilityOffenders(sources) {
  const transition = [];
  const sticky = [];
  const visible = [];
  for (const { file, css } of sources) {
    for (const rule of rules(css)) {
      for (const selector of selectors(rule.selector)) {
        if (/view-transition-name\s*:/.test(rule.body)) transition.push({ file, selector });
        if (/position\s*:\s*sticky/i.test(rule.body)) sticky.push({ file, selector });
        if (/content-visibility\s*:\s*auto/i.test(rule.body)) {
          visible.push({ file, selector, body: rule.body });
        }
      }
    }
  }

  // The last compound of a view-transition selector carries the named element.
  const transitionClasses = new Set();
  const transitionTags = new Set();
  for (const item of transition) {
    const last = item.selector.split(/[ >+~]+/).filter(Boolean).pop() || "";
    for (const name of classesOf(last)) transitionClasses.add(name);
    const tag = /^([a-z][a-z0-9-]*)/i.exec(last)?.[1];
    if (tag) transitionTags.add(tag.toLowerCase());
  }

  const bad = [];
  for (const item of visible) {
    const { selector } = item;
    const classes = classesOf(selector);
    const isHero = /\.hero(?=[^a-zA-Z0-9]|$)|#hero\b/i.test(selector);
    const isHeader = /\.site-header\b|(?:^|[\s,>+~])header(?![a-z0-9_-])|#site-header\b/i.test(selector);
    const hitsTransitionClass = [...classes].some((name) => transitionClasses.has(name));
    const hitsTransitionTag = [...transitionTags].some((tag) => {
      const local = selector.split(/[ >+~]+/).filter(Boolean).pop() || "";
      return new RegExp(`(?:^|[^a-z0-9-])${tag}(?:$|[^a-z0-9-])`, "i").test(local);
    });
    const hitsSticky = sticky.some((entry) => sharesClass(selector, entry.selector));
    if (isHero || isHeader || hitsTransitionClass || hitsTransitionTag || hitsSticky) {
      bad.push({ ...item, isHero, isHeader, hitsTransitionClass, hitsTransitionTag, hitsSticky });
    }
  }
  return bad;
}

async function sourceCss() {
  const files = (await readdir(cssDir)).filter((name) => name.endsWith(".css") && !name.endsWith(".min.css"));
  const out = [];
  for (const name of files.sort()) {
    out.push({ file: `assets/css/${name}`, css: await readFile(path.join(cssDir, name), "utf8") });
  }
  return out;
}

test("content-visibility never lands on the hero, the header, a named view-transition element or sticky elements", async () => {
  const sources = await sourceCss();
  const bad = visibilityOffenders(sources);
  assert.deepEqual(
    bad,
    [],
    `content-visibility must not apply to hero, header, view-transition or sticky elements: ${bad
      .map((entry) => `${entry.file} ${entry.selector}`)
      .join("; ")}`,
  );

  // The guard must catch the three cases it exists for.
  const fake = [
    { file: "fake.css", css: ".hero { content-visibility: auto; contain-intrinsic-size: auto 0px auto 300px; }" },
    { file: "fake.css", css: ".site-header { content-visibility: auto; contain-intrinsic-size: auto 0px auto 60px; }" },
    { file: "fake.css", css: ".site-header { view-transition-name: site-header; } .site-header { content-visibility: auto; }" },
  ];
  const fakeBad = visibilityOffenders(fake);
  assert.ok(fakeBad.some((entry) => entry.isHero), "a hero rule is caught");
  assert.ok(fakeBad.some((entry) => entry.isHeader), "a header rule is caught");
  assert.ok(fakeBad.some((entry) => entry.hitsTransitionClass), "a view-transition target rule is caught");
});

test("every content-visibility rule names a sensible intrinsic height", async () => {
  const sources = await sourceCss();
  let count = 0;
  for (const { file, css } of sources) {
    for (const rule of rules(css)) {
      if (!/content-visibility\s*:\s*auto/i.test(rule.body)) continue;
      count += 1;
      const value = /contain-intrinsic-size\s*:\s*([^;]+)/i.exec(rule.body)?.[1] || "";
      assert.ok(value, `${file} ${rule.selector} needs contain-intrinsic-size`);
      const heights = [...value.matchAll(/([0-9.]+)px/g)].map((match) => Number(match[1]));
      assert.ok(heights.some((height) => height > 0), `${file} ${rule.selector} needs a positive fallback height`);
    }
  }
  assert.ok(count >= 5, "the long lists use content-visibility");
});

test("the long result, account and wall lists skip offscreen work", async () => {
  const result = await read("docs/assets/css/result.css");
  const account = await read("docs/assets/css/account.css");
  const wall = await read("docs/assets/css/wall.css");
  assert.match(result, /\.a11y-block,\s*\.changes \{[\s\S]*?content-visibility: auto;/);
  assert.match(result, /\.findings \{[\s\S]*?content-visibility: auto;/);
  assert.match(result, /\.finding \{[\s\S]*?content-visibility: auto;/);
  for (const name of ["site-card", "work-row", "build-row", "published-row"]) {
    assert.match(account, new RegExp(`\\.${name} \\{\\s*content-visibility: auto;`), `${name} skips offscreen layout`);
  }
  assert.match(wall, /\.wall-card \{[\s\S]*?content-visibility: auto;/);
});

test("the menu open state lives on the menu element, not on body or html", async () => {
  const nav = await read("docs/assets/js/nav.js");
  const stage = await read("docs/assets/js/stage.js");
  const css = await read("docs/assets/css/uplift.css");
  const result = await read("docs/assets/js/result.js");

  assert.match(nav, /panel\.classList\.toggle\("is-open", open\)/);
  assert.match(stage, /panel\.classList\.toggle\("is-open", open\)/);
  assert.doesNotMatch(nav, /body\.classList\.(?:toggle|contains)\("nav-open"/);
  assert.doesNotMatch(stage, /body\.classList\.(?:toggle|contains)\("nav-open"/);
  assert.doesNotMatch(css, /body\.nav-open/);
  assert.match(css, /\.site-nav\.is-open \{ transform: none; \}/);
  assert.doesNotMatch(result, /preview-menu-open/);
  assert.doesNotMatch(result, /documentElement\.classList\.toggle\("preview-menu-open"/);
});

test("theme switching uses the root and never a body class", async () => {
  const ui = await read("docs/assets/js/ui.js");
  const pricing = await read("docs/assets/js/pricing.js");
  assert.match(ui, /root\.dataset\.theme = next/);
  assert.match(pricing, /document\.documentElement\.dataset\.theme = theme/);
  assert.doesNotMatch(ui, /document\.body\.classList/);
  assert.doesNotMatch(pricing, /document\.body\.classList/);
});

async function sourceJs(dir = jsDir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await sourceJs(full)));
    else if (entry.name.endsWith(".js") && !entry.name.endsWith(".min.js")) out.push(full);
  }
  return out;
}

test("no script uses requestIdleCallback", async () => {
  const files = await sourceJs();
  assert.ok(files.length > 20, "the shared scripts are scanned");
  for (const file of files) {
    const text = await readFile(file, "utf8");
    assert.doesNotMatch(
      text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ""),
      /\brequestIdleCallback\b/,
      `${path.relative(root, file)} must use the paint helper, not requestIdleCallback`,
    );
  }
});

test("tap handlers paint the visible state before the heavy work", async () => {
  const result = await read("docs/assets/js/result.js");
  const build = await read("docs/assets/js/build.js");
  const wall = await read("docs/assets/js/wall.js");
  const account = await read("docs/assets/js/account.js");
  const slider = await read("docs/assets/js/slider.js");
  const nav = await read("docs/assets/js/nav.js");

  assert.match(result, /async function relocalize\(\) \{[\s\S]*?await paintFirst\(\);/);
  assert.match(build, /function fillExample\(name\)[\s\S]*?void paintFirst\(/);
  assert.match(build, /function setDevice\(device\)[\s\S]*?void paintFirst\(/);
  assert.match(wall, /function pickFilter\(value\)[\s\S]*?void paintFirst\(\)/);
  assert.match(wall, /const slice = yieldBudget\(\);[\s\S]*?await slice\(\);/);
  assert.match(account, /void paintFirst\(paintTabs\)\.then\(showPanel\)/);
  assert.match(slider, /void paintFirst\(\)\.then\(syncValue\)/);
  assert.match(nav, /void paintFirst\(\(\) => \{[\s\S]*?panel\.classList\.toggle\("is-open", open\)/);
});
