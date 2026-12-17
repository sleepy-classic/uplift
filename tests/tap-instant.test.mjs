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

function gatedContentVisibility(css) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const gated = [];
  for (const [, selector, body] of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const hasCv = /content-visibility\s*:/i.test(body);
    const hasSize = /contain-intrinsic-size\s*:/i.test(body);
    if (!hasCv && !hasSize) continue;
    const parts = selector.split(",").map((part) => part.trim()).filter(Boolean);
    if (!parts.every((part) => /^html\.cv\s+/.test(part))) return { error: `ungated selector: ${selector.trim()}` };
    if (!/content-visibility\s*:\s*auto\b/i.test(body)) return { error: `content-visibility is not auto: ${selector.trim()}` };
    if (!/contain-intrinsic-size\s*:\s*auto\s+\d+px/i.test(body)) return { error: `missing contain-intrinsic-size: ${selector.trim()}` };
    gated.push(...parts);
  }
  return { gated };
}

test("own content-visibility stays behind the html.cv gate with intrinsic sizes", async () => {
  // WebKit bugs 318216 and 321501: Safari and iOS must never get content-visibility.
  const sources = await sourceCss();
  assert.ok(sources.length > 10, "the stylesheets are scanned");
  const all = [];
  for (const { file, css } of sources) {
    const result = gatedContentVisibility(css);
    assert.ok(!result.error, `${file}: ${result.error}`);
    all.push(...result.gated);
  }
  const expected = [".section", ".site-footer", ".plan-grid", ".code-line", ".compare-section", ".faq-section", ".a11y-block", ".changes", ".findings", ".finding", ".site-card", ".work-row", ".build-row", ".published-row", ".wall-card"];
  for (const name of expected) assert.ok(all.includes(`html.cv ${name}`), `html.cv ${name} is in a gated rule`);
  const twins = ["uplift", "pricing", "result", "account", "wall"];
  for (const name of twins) {
    const file = `${name}.min.css`;
    const css = await readFile(path.join(cssDir, file), "utf8");
    const result = gatedContentVisibility(css);
    assert.ok(!result.error, `${file}: ${result.error}`);
    assert.ok(result.gated.length > 0, `${file} keeps the gated rules`);
    assert.match(css, /contain-intrinsic-size:\s*auto\s+\d+px/i, `${file} keeps intrinsic sizes`);
  }
  const page = await read("shared/page.js");
  assert.doesNotMatch(page, /content-visibility\s*:/i, "generated customer pages must not use content-visibility");
});

test("the Chromium gate excludes iPhone, iPad, iPod and plain Safari and includes Chrome, Edge and Android Chrome", async () => {
  async function findHtml(dir = docs) {
    const out = [];
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...(await findHtml(full)));
      else if (entry.name.endsWith(".html")) out.push(full);
    }
    return out;
  }
  let gateLine = "";
  for (const file of await findHtml()) {
    const html = await readFile(file, "utf8");
    if (!html.includes('classList.add("js")')) continue;
    const line = html.split("\n").find((row) => row.includes('classList.add("cv")'));
    assert.ok(line, `${path.relative(root, file)} has the html.cv gate`);
    gateLine = line.trim();
  }
  assert.ok(gateLine, "the gate line was found");
  const gate = (userAgent, userAgentData) => {
    let added = null;
    const document = { documentElement: { classList: { add: (name) => { added = name; } } } };
    new Function("navigator", "document", gateLine)({ userAgent, userAgentData }, document);
    return added === "cv";
  };
  const chrome = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
  const edge = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0";
  const safari = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
  const ipad = "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
  const ipod = "Mozilla/5.0 (iPod touch; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1";
  const crios = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1";
  const firefox = "Mozilla/5.0 (Android 14; Mobile; rv:131.0) Gecko/131.0 Firefox/131.0";
  assert.equal(gate(chrome), true, "Android Chrome gets the gate");
  assert.equal(gate(edge), true, "Edge gets the gate");
  assert.equal(gate("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"), true, "desktop Chrome gets the gate");
  assert.equal(gate(iphone), false, "iPhone Safari is excluded");
  assert.equal(gate(ipad), false, "iPad Safari is excluded");
  assert.equal(gate(ipod), false, "iPod touch is excluded");
  assert.equal(gate(crios), false, "iPhone Chrome is excluded");
  assert.equal(gate(safari), false, "plain Safari is excluded");
  assert.equal(gate(firefox), false, "Firefox is excluded");
  assert.equal(gate("Mozilla/5.0", { brands: [{ brand: "Chromium", version: "131" }] }), true, "UA-CH Chromium gets the gate");
  assert.equal(gate("Mozilla/5.0", { brands: [{ brand: "Microsoft Edge", version: "131" }, { brand: "Chromium", version: "131" }] }), true, "UA-CH Edge gets the gate");
  assert.equal(gate(iphone, { brands: [{ brand: "Chromium", version: "131" }] }), false, "iOS stays excluded even with brands");
  assert.equal(gate(safari, undefined), false, "Safari without brands is excluded");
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
