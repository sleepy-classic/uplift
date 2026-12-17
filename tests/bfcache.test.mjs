// Uplift — bfcache safety: own pages are cacheable and refresh on pageshow.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";

const root = process.cwd();
const docs = path.join(root, "docs");
const read = (rel) => readFile(path.join(root, rel), "utf8");

async function jsFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await jsFiles(full)));
    else if (entry.name.endsWith(".js") && !entry.name.endsWith(".min.js") && entry.name !== "checks-block.min.js") out.push(full);
  }
  return out;
}

async function ownPages() {
  const root = (await readdir(docs)).filter((name) => name.endsWith(".html")).map((name) => name);
  const nested = ["ai/index.html", ...(await readdir(path.join(docs, "for"))).map((slug) => `for/${slug}/index.html`)];
  return [...root, ...nested];
}

test("own pages and shared JS have no unload, beforeunload, WebSocket, EventSource or RTCPeerConnection blockers", async () => {
  const files = [
    ...(await ownPages()).map((name) => path.join(docs, name)),
    ...(await jsFiles(path.join(docs, "assets/js"))),
    ...(await jsFiles(path.join(docs, "lib"))),
  ];
  for (const file of files) {
    const source = await readFile(file, "utf8");
    const name = path.relative(root, file);
    assert.doesNotMatch(source, /addEventListener\s*\(\s*["'](?:unload|beforeunload)["']/, `${name} adds an unload listener`);
    assert.doesNotMatch(source, /\.on(?:unload|beforeunload)\s*=/, `${name} assigns an unload handler`);
    assert.doesNotMatch(source, /\bnew\s+(?:WebSocket|EventSource|RTCPeerConnection)\b/, `${name} opens a socket or peer connection`);
  }
});

test("every window.open uses noopener and never keeps a window.opener", async () => {
  const files = [
    ...(await jsFiles(path.join(docs, "assets/js"))),
    ...(await jsFiles(path.join(docs, "lib"))),
  ];
  let calls = 0;
  for (const file of files) {
    const source = await readFile(file, "utf8");
    const name = path.relative(root, file);
    assert.doesNotMatch(source, /window\.opener\s*=/, `${name} writes window.opener`);
    for (const match of source.matchAll(/window\.open\s*\(([^\n;]*)/g)) {
      const args = match[1];
      calls += 1;
      assert.match(args, /["']noopener["']/, `${name} window.open without noopener: ${args}`);
      assert.doesNotMatch(args, /^\s*["']["']/, `${name} pre-opens a blank popup`);
    }
  }
  assert.ok(calls >= 4, "expected window.open calls to be audited");
});

test("own HTML pages share the pageshow/pagehide restore helper", async () => {
  const htmls = await ownPages();
  let count = 0;
  for (const name of htmls) {
    const source = await readFile(path.join(docs, name), "utf8");
    if (!source.includes("classList.add(\"js\")")) continue;
    count += 1;
    assert.match(source, /addEventListener\("pagehide", function \(\) \{[\s\S]*classList\.add\("is-paused"\)[\s\S]*CustomEvent\("uplift:leave"\)/, `${name} misses pagehide`);
    assert.match(source, /addEventListener\("pageshow", function \(event\) \{[\s\S]*if \(!event\.persisted\) return;[\s\S]*CustomEvent\("uplift:restore"\)/, `${name} misses pageshow persisted`);
    assert.doesNotMatch(source, /addEventListener\("(?:unload|beforeunload)"/, `${name} has an unload listener`);
  }
  assert.ok(count >= 28, `expected the own pages, saw ${count}`);
});

test("module restore handlers exist for account, wall, search, result, build and owner", async () => {
  const expected = {
    "docs/assets/js/signin.js": ["uplift:restore"],
    "docs/assets/js/account.js": ["uplift:restore", "uplift:leave"],
    "docs/assets/js/wall.js": ["uplift:restore", "uplift:leave"],
    "docs/assets/js/search.js": ["uplift:restore", "uplift:leave"],
    "docs/assets/js/result.js": ["uplift:restore", "uplift:leave"],
    "docs/assets/js/build.js": ["uplift:restore", "uplift:leave"],
    "docs/assets/js/owner.js": ["uplift:restore", "uplift:leave"],
    "docs/assets/js/ai.js": ["uplift:restore", "uplift:leave"],
    "docs/assets/js/for.js": ["uplift:restore", "uplift:leave"],
  };
  for (const [file, events] of Object.entries(expected)) {
    const source = await read(file);
    for (const event of events) assert.ok(source.includes(event), `${file} listens for ${event}`);
  }
  const result = await read("docs/assets/js/result.js");
  assert.doesNotMatch(result, /window\.open\(""/, "result must not pre-open a blank tab");
  assert.match(result, /window\.open\(share\.url, "_blank", "noopener"\)/);
  const build = await read("docs/assets/js/build.js");
  assert.match(build, /buildAbort\.abort\(\)/, "build stream aborts on pagehide");
  assert.match(build, /signal: controller\.signal/);
});

test("owner HTML is served private, no-cache instead of no-store", async () => {
  const worker = await read("worker/index.js");
  const owner = worker.slice(worker.indexOf("async function ownerPage"), worker.indexOf("async function buildApi"));
  assert.match(owner, /headers\.set\("cache-control", "private, no-cache"\)/);
  assert.doesNotMatch(owner, /headers\.set\("cache-control", "no-store"\)/);
  const headersFile = await readFile(path.join(docs, "_headers"), "utf8").catch(() => "");
  assert.doesNotMatch(headersFile, /Cache-Control[^\n]*no-store/i);
});

function makeHelper() {
  const listeners = new Map();
  const events = [];
  const classes = new Set();
  const store = new Map();
  const root = {
    dataset: {},
    lang: "en",
    classList: {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      contains: (name) => classes.has(name),
    },
    removeAttribute(name) {
      if (name === "data-theme") delete this.dataset.theme;
    },
  };
  const toggles = [];
  const langs = {};
  const active = { blurs: 0, blur() { this.blurs += 1; } };
  const elements = new Map();
  elements.set("[data-theme-toggle]", {
    click() {
      this.clicks += 1;
      root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    },
    clicks: 0,
  });
  const document = {
    documentElement: root,
    activeElement: active,
    querySelector(selector) {
      if (elements.has(selector)) return elements.get(selector);
      if (selector === '[data-lang-switch="de"]') return langs.de;
      if (selector === '[data-lang-switch="es"]') return langs.es;
      return null;
    },
    dispatchEvent(event) {
      events.push(event.type);
      return true;
    },
    querySelectorAll(selector) {
      return selector === "[data-lang-switch]" ? Object.values(langs) : [];
    },
  };
  for (const code of ["de", "es"]) {
    langs[code] = {
      clicks: 0,
      getAttribute(name) {
        return name === "data-lang-switch" ? code : null;
      },
      click() {
        this.clicks += 1;
        root.lang = code;
      },
    };
  }
  const sandbox = {
    document,
    localStorage: {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => store.set(key, String(value)),
    },
    location: { search: "" },
    navigator: { userAgent: "" },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    CustomEvent: class CustomEvent {
      constructor(type) {
        this.type = type;
      }
    },
    URLSearchParams,
  };
  sandbox.window = sandbox;
  return { sandbox, listeners, events, classes, root, store, elements, langs, active };
}

async function runOwnBootstrap() {
  const html = await read("docs/index.html");
  const match = /<script>([\s\S]*?classList\.add\("js"\)[\s\S]*?)<\/script>/.exec(html);
  assert.ok(match, "index has the head bootstrap");
  const helper = makeHelper();
  vm.runInNewContext(match[1], helper.sandbox);
  return helper;
}

test("shared pageshow handler refreshes paused state, theme and language only when persisted", async () => {
  const helper = await runOwnBootstrap();
  const show = helper.listeners.get("pageshow");
  const hide = helper.listeners.get("pagehide");
  assert.ok(show?.length && hide?.length);

  show[0]({ persisted: false });
  assert.deepEqual(helper.events, []);
  assert.equal(helper.elements.get("[data-theme-toggle]").clicks, 0);
  assert.equal(helper.langs.de.clicks, 0);

  hide[0]({ persisted: true });
  assert.equal(helper.active.blurs, 1);
  assert.ok(helper.classes.has("is-paused"));
  assert.deepEqual(helper.events, ["uplift:leave"]);

  helper.root.dataset.theme = "light";
  helper.root.lang = "en";
  helper.store.set("uplift:theme", "dark");
  helper.store.set("uplift:lang", "de");
  show[0]({ persisted: true });
  assert.equal(helper.classes.has("is-paused"), false);
  assert.equal(helper.elements.get("[data-theme-toggle]").clicks, 1);
  assert.equal(helper.root.dataset.theme, "dark");
  assert.equal(helper.langs.de.clicks, 1);
  assert.equal(helper.root.lang, "de");
  assert.ok(helper.events.includes("uplift:restore"));
});

test("shared pageshow handler returns to the system theme without saving a new one", async () => {
  const helper = await runOwnBootstrap();
  helper.root.dataset.theme = "light";
  helper.store.clear();
  helper.listeners.get("pageshow")[0]({ persisted: true });
  assert.equal(helper.elements.get("[data-theme-toggle]").clicks, 0);
  assert.equal(helper.root.dataset.theme, undefined);
  assert.equal(helper.store.get("uplift:theme"), undefined);
  assert.ok(helper.events.includes("uplift:theme"));
  assert.ok(helper.events.includes("uplift:restore"));
});
