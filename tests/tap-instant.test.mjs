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

async function sourceCss() {
  const files = (await readdir(cssDir)).filter((name) => name.endsWith(".css") && !name.endsWith(".min.css"));
  const out = [];
  for (const name of files.sort()) {
    out.push({ file: `assets/css/${name}`, css: await readFile(path.join(cssDir, name), "utf8") });
  }
  return out;
}

test("Uplift's own stylesheets never use content-visibility on iPhone Safari", async () => {
  // WebKit bugs 318216 and 321501: content-visibility: auto stutters while
  // scrolling and can leave revealed blocks with a stale zero-height layout.
  const sources = await sourceCss();
  assert.ok(sources.length > 10, "the stylesheets are scanned");
  for (const { file, css } of sources) {
    const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
    assert.doesNotMatch(clean, /content-visibility\s*:/i, `${file} must not use content-visibility`);
    assert.doesNotMatch(clean, /contain-intrinsic-size\s*:/i, `${file} must not carry content-visibility sizing`);
  }
  const minFiles = (await readdir(cssDir)).filter((name) => name.endsWith(".min.css"));
  for (const name of minFiles) {
    const css = await readFile(path.join(cssDir, name), "utf8");
    assert.doesNotMatch(css, /content-visibility\s*:/i, `${name} must not use content-visibility`);
  }
  const page = await read("shared/page.js");
  assert.doesNotMatch(page, /content-visibility\s*:/i, "generated customer pages must not use content-visibility");
});

test("generated page reveals use one IntersectionObserver class toggle on touch, iOS and long lists", async () => {
  const page = await read("shared/page.js");
  assert.match(page, /animation-timeline:view\(\)/, "small desktop lists keep the view timeline");
  assert.match(page, /reveal\.length<=50/, "lists over 50 items leave the per-item view timeline");
  assert.match(page, /pointer:coarse/, "touch devices leave the per-item view timeline");
  assert.match(page, /\/iP\/\.test\(navigator\.userAgent\)/, "iPhone and iPad leave the per-item view timeline");
  assert.match(page, /h\.classList\.add\("reveal-fallback"\)/, "the fallback class is shared");
  assert.match(page, /e\.target\.classList\.add\("is-in"\)/, "one class toggle reveals each block");
  assert.match(page, /\.reveal-fallback \[data-reveal\]:not\(\.is-in\)/, "the fallback hides only transform and opacity");
});

test("own pages keep per-item view timelines off long lists", async () => {
  const live = await read("docs/assets/js/live.js");
  const wallCss = await read("docs/assets/css/wall.css");
  const search = await read("docs/assets/js/search.js");
  const result = await read("docs/assets/js/result.js");
  assert.match(live, /\.slice\(0, 40\)/, "live reveals cap at 40 items");
  assert.doesNotMatch(wallCss, /animation-timeline/, "wall cards use a one-shot entrance, not a scroll timeline");
  assert.match(search, /new IntersectionObserver/, "search results reveal with a class toggle");
  assert.doesNotMatch(result, /attachScrollReveal/, "result findings are not bound to per-item view timelines");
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
