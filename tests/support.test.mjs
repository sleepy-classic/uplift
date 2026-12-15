// Uplift — the support assistant on every page. Static checks for the contract,
// keyboard path, phone sheet, reduced motion, human follow-up and JS-off fallback.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const js = await readFile(path.join(root, "docs/assets/js/support.js"), "utf8");
const css = await readFile(path.join(root, "docs/assets/css/assistant.css"), "utf8");
const index = await readFile(path.join(root, "docs/index.html"), "utf8");
const result = await readFile(path.join(root, "docs/result.html"), "utf8");
const ai = await readFile(path.join(root, "docs/ai/index.html"), "utf8");
const notFound = await readFile(path.join(root, "docs/404.html"), "utf8");

test("the assistant panel has six topic chips and the Uplift header", () => {
  for (const id of ["check", "price", "how", "styles", "waitlist", "other"]) {
    assert.match(js, new RegExp(`id: "${id}"`));
  }
  assert.match(js, /class="support__mark"/);
  assert.match(js, /data-support-thread/);
  assert.match(js, /data-support-typing/);
  assert.match(js, /data-support-open/);
  assert.match(js, /data-support-close/);
});

test("each support answer gets one real next step", () => {
  assert.match(js, /function nextButton/);
  assert.match(js, /link\.className = "support__next"/);
  assert.match(js, /if \(message\.role === "assistant" && message\.next\) body\.append\(nextButton\(message\.next\)\)/);
  assert.match(js, /payload\.next \|\| nextFor\(lang\(\)\)/);
});

test("the panel keeps session history and offers a human after three answers", () => {
  assert.match(js, /sessionStorage\.getItem\(STORAGE_KEY\)/);
  assert.match(js, /sessionStorage\.setItem\(STORAGE_KEY/);
  assert.match(js, /assistantCount\(\) < 3/);
  assert.match(js, /Talk to a human/);
});

test("the human follow-up writes to the waitlist with a note", () => {
  assert.match(js, /WAITLIST_ENDPOINT/);
  assert.match(js, /source: "assistant"/);
  assert.match(js, /note/);
  assert.match(js, /Support chat:/);
});

test("Escape closes it, focus returns and Tab stays inside the panel", () => {
  assert.match(js, /event\.key === "Escape"/);
  assert.match(js, /state\.lastFocus/);
  assert.match(js, /returnTo\.focus/);
  assert.match(js, /event\.key !== "Tab"/);
  assert.match(js, /focusable\[0\]/);
});

test("it posts support mode to the assistant and keeps the key out of the browser", () => {
  assert.match(js, /ASSISTANT_ENDPOINT/);
  assert.match(js, /mode: "support"/);
  assert.match(js, /lang: lang\(\)/);
  assert.ok(!/GEMINI_API_KEY|service_role|SUPABASE_SERVICE/.test(js), "the support panel carries no key");
});

test("the phone sheet is full screen and motion has a reduced path", () => {
  assert.match(css, /@media \(max-width: 639px\)/);
  assert.match(css, /height: 100svh/);
  assert.match(css, /min-height: 44px/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /prefers-reduced-transparency: reduce/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /\.support__panel\.is-open/);
});

test("the assistant is on the landing, result, AI and 404 pages", async () => {
  for (const html of [index, result, notFound]) {
    assert.match(html, /assets\/css\/assistant\.min\.css\?v=1.48.7/);
  }
  assert.match(ai, /assets\/css\/assistant\.min\.css\?v=1.48.7/);
  assert.match(await readFile(path.join(root, "docs/assets/js/ai.js"), "utf8"), /import "\.\/support\.js\?v=1.48.7"/);
  // The page scripts and the assistant ride in the one page bundle now.
  const home = await readFile(path.join(root, "docs/assets/js/pages/home.min.js"), "utf8");
  assert.match(home, /support/, "the home bundle carries the assistant");
  const missing = await readFile(path.join(root, "docs/assets/js/pages/404.min.js"), "utf8");
  assert.match(missing, /support/, "the 404 bundle carries the assistant");
});

test("every page with the panel has JavaScript-off fallback text and an AI link", () => {
  for (const html of [index, result, notFound]) {
    assert.match(html, /support-noscript/);
    assert.match(html, /href="ai\/"/);
  }
  assert.match(ai, /<noscript>[\s\S]*The chat needs JavaScript/);
});
