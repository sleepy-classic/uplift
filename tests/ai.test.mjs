// Uplift — static checks for the full AI chat page.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const page = await readFile(path.join(root, "docs/ai/index.html"), "utf8");
const js = await readFile(path.join(root, "docs/assets/js/ai.js"), "utf8");
const css = await readFile(path.join(root, "docs/assets/css/ai.css"), "utf8");
const config = await readFile(path.join(root, "docs/assets/js/config.js"), "utf8");

test("the AI page has a full-screen composer, transcript and disclaimer", () => {
  assert.match(page, /class="ai-main"/);
  assert.match(page, /data-ai-form/);
  assert.match(page, /data-ai-input/);
  assert.match(page, /data-ai-thread[^>]*role="log"/);
  assert.match(page, /data-ai-send/);
  assert.match(page, /data-ai-stop/);
  assert.match(page, /data-ai-clear/);
  assert.match(page, /AI can be wrong\. Check important facts\./);
  assert.match(page, /data-ai-status[^>]*aria-live="polite"/);
});

test("the AI page keeps history locally and can clear it with confirmation", () => {
  assert.match(js, /const STORAGE_KEY = "uplift:ai"/);
  assert.match(js, /localStorage\.getItem\(STORAGE_KEY\)/);
  assert.match(js, /localStorage\.setItem\(STORAGE_KEY/);
  assert.match(js, /window\.confirm\("Clear this conversation\?"\)/);
  assert.match(js, /localStorage\.removeItem\(STORAGE_KEY\)/);
});

test("the AI page can stop a request and copy one answer", () => {
  assert.match(js, /new AbortController\(\)/);
  assert.match(js, /state\.controller\?\.abort\("stopped"\)/);
  assert.match(js, /navigator\.clipboard\.writeText/);
  assert.match(js, /Copy this answer/);
  assert.match(js, /Stopped\. Ask again when you are ready\./);
});

test("the chat posts the documented payload to the assistant endpoint", () => {
  assert.match(js, /ASSISTANT_ENDPOINT/);
  assert.match(js, /question: clean/);
  assert.match(js, /history/);
  assert.match(js, /mode: "general"/);
  assert.match(js, /lang: \(document\.documentElement\.lang \|\| "en"\)\.slice\(0, 2\)/);
  assert.match(js, /payload\.source === "fallback"/);
  assert.match(js, /import "\.\/support\.js\?v=1.41.1"/);
  assert.ok(!/GEMINI_API_KEY|service_role|SUPABASE_SERVICE/.test(js), "the page carries no key");
});

test("the AI page has a JavaScript-off fallback and reduced motion", () => {
  assert.match(page, /<noscript>[\s\S]*The chat needs JavaScript\.[\s\S]*<\/noscript>/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /@media\s*\(max-width:\s*479px\)/);
  assert.match(css, /min-height:\s*100svh/);
});

test("the composer has five strength steps and remembers the last choice", () => {
  const group = page.match(/<div class="ai-strength glass"[\s\S]*?<\/div>\s*<\/div>/)?.[0] || "";
  for (const label of ["Low", "Medium", "High", "Extra", "Max"]) assert.match(group, new RegExp(`>${label}<`));
  assert.equal((page.match(/data-ai-strength="[a-z]+"/g) || []).length, 5);
  assert.match(js, /const STRENGTH_KEY = "uplift:ai-strength"/);
  assert.match(js, /localStorage\.setItem\(STRENGTH_KEY/);
  assert.match(js, /strengthKey\(localStorage\.getItem\(STRENGTH_KEY\)\)/);
  assert.match(js, /strength,/);
  assert.match(js, /t\(`ai\.strength\.\$\{strengthKey\(strength\)\}`\)/);
});

test("the paperclip takes one picture or page and shows a removable chip", () => {
  assert.match(page, /data-ai-attach/);
  assert.match(page, /data-ai-file/);
  assert.match(page, /accept="[^"]*image\/jpeg[^"]*text\/html/);
  assert.match(page, /data-ai-attachment[^>]*hidden/);
  assert.match(page, /data-ai-attachment-remove/);
  assert.match(js, /MAX_IMAGE_BYTES = 5 \* 1024 \* 1024/);
  assert.match(js, /MAX_PAGE_BYTES = 200 \* 1024/);
  assert.match(js, /t\("ai\.fileRefusal"\)/);
  assert.match(js, /state\.attachment = null/);
  assert.match(js, /attachment: file \?/);
});

test("the strength caps and the mode typing line stay in step", () => {
  for (const cap of [300, 900, 1600, 2400, 3500]) assert.match(config, new RegExp(`maxChars: ${cap}`));
  assert.match(js, /Thinking · \$\{label\}/);
  assert.match(js, /payload\.answer\.slice\(0, AI_STRENGTHS\[strength\]\.maxChars\)/);
  assert.match(css, /\.ai-strength__steps/);
  assert.match(css, /aria-pressed="true"/);
  assert.match(css, /\.ai-attachment\[hidden\]/);
});

test("the AI page has accessible controls and focus styles", () => {
  assert.match(page, /<label class="sr-only" for="ai-question"[^>]*>/);
  assert.match(js, /aria-label", "Copy this answer"/);
  assert.match(page, /data-theme-toggle[^>]*aria-pressed/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /min-height:\s*44px/);
});
