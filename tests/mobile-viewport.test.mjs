// Uplift — phone viewport polish: small-viewport heroes with a 100vh fallback
// and safe-area padding or offset around fixed and sticky UI.
import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const cssDir = path.join(root, "docs/assets/css");
const docs = path.join(root, "docs");
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

async function ownNames() {
  return (await readdir(cssDir))
    .filter((name) => name.endsWith(".css") && !name.endsWith(".min.css"))
    .map((name) => name.replace(/\.css$/, ""))
    .sort();
}

const read = (name) => readFile(path.join(cssDir, `${name}.css`), "utf8");
const readMin = (name) => readFile(path.join(cssDir, `${name}.min.css`), "utf8");

test("own first-screen blocks use 100svh with a 100vh fallback and never 100dvh", async () => {
  const names = await ownNames();
  for (const name of names) {
    const css = stripComments(await read(name));
    assert.doesNotMatch(css, /100dvh/, `${name}.css uses 100dvh`);
    assert.doesNotMatch(await readMin(name), /100dvh/, `${name}.min.css uses 100dvh`);
    for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      for (const match of body.matchAll(/(?:^|;)\s*(height|min-height|max-height)\s*:\s*([^;]*100vh[^;]*);/g)) {
        const property = match[1];
        const rest = body.slice(match.index + match[0].length);
        assert.match(
          rest,
          new RegExp(`(?:^|;)\\s*${property}\\s*:[^;]*100svh`),
          `${name}.css ${selector.trim()} has ${property}: 100vh without a later 100svh fallback`,
        );
      }
    }
  }

  const uplift = stripComments(await read("uplift"));
  assert.match(uplift, /body\s*\{\s*margin:\s*0;\s*min-height:\s*100vh;\s*min-height:\s*100svh;/);
  assert.match(
    uplift,
    /\.hero--photo\s*\{[\s\S]*?min-height:\s*100vh;\s*max-height:\s*100vh;\s*min-height:\s*100svh;\s*max-height:\s*100svh;/,
  );
  for (const [name, selector] of [
    ["for", ".for-hero"],
    ["ai", ".ai-page"],
    ["bot", ".bot-hero"],
    ["keep", ".edit-unknown"],
    ["owner", ".owner-page .page"],
    ["stage", ".hero--photo"],
  ]) {
    const css = stripComments(await read(name));
    assert.match(
      css,
      new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{[^}]*100vh[^;]*;[^}]*100svh[^;]*;`),
      `${name}.css ${selector} has the 100vh fallback before 100svh`,
    );
  }
  const publish = stripComments(await read("publish"));
  assert.match(publish, /height:\s*100vh;\s*height:\s*100svh;/);
  assert.match(publish, /min-height:\s*100vh;\s*min-height:\s*100svh;/);
  const assistant = stripComments(await read("assistant"));
  assert.match(assistant, /height:\s*100vh;\s*height:\s*100svh;/);
  const result = stripComments(await read("result"));
  assert.match(result, /min-height:\s*calc\(100vh - 190px\);\s*min-height:\s*calc\(100svh - 190px\);/);
  assert.match(result, /height:\s*calc\(100vh - 220px\);\s*height:\s*calc\(100svh - 220px\);/);
});

test("fixed and sticky top and bottom UI keeps the notch and home bar safe", async () => {
  const uplift = stripComments(await read("uplift"));
  const has = (name, css, pattern, label) => assert.match(css, pattern, `${name}.css ${label}`);
  has("uplift", uplift, /\.skip-link\s*\{[^}]*top:\s*max\(8px,\s*env\(safe-area-inset-top\)\)/, "skip link top inset");
  has("uplift", uplift, /\.skip-link\s*\{[^}]*left:\s*max\(8px,\s*env\(safe-area-inset-left\)\)/, "skip link left inset");
  has("uplift", uplift, /\.site-header\s*\{[^}]*padding-top:\s*max\(var\(--s-5\),\s*env\(safe-area-inset-top\)\)/, "header top inset");
  has("uplift", uplift, /\.site-header\s*\{[^}]*padding-left:\s*env\(safe-area-inset-left\);[^}]*padding-right:\s*env\(safe-area-inset-right\)/, "header side insets");
  has("uplift", uplift, /\.progress\s*\{[^}]*top:\s*env\(safe-area-inset-top\);/, "progress top inset");
  has("uplift", uplift, /\.catbar\s*\{[^}]*top:\s*max\(0px,\s*env\(safe-area-inset-top\)\)/, "catbar top inset");
  has("uplift", uplift, /\.catbar__scroll\s*\{[^}]*env\(safe-area-inset-right\)[^}]*env\(safe-area-inset-left\)/, "catbar side insets");
  has("uplift", uplift, /\.site-nav\s*\{[^}]*padding:\s*max\(14px,\s*env\(safe-area-inset-top\)\)[^}]*env\(safe-area-inset-right\)[^}]*env\(safe-area-inset-bottom\)[^}]*env\(safe-area-inset-left\)/, "mobile nav sheet insets");
  has("uplift", uplift, /\.site-footer\s*\{[^}]*env\(safe-area-inset-bottom\)/, "footer bottom inset");
  has("uplift", uplift, /\.signin-card\s*\{[^}]*env\(safe-area-inset-top\)[^}]*env\(safe-area-inset-bottom\)/, "signin card vertical insets");
  has("uplift", uplift, /\.page::after\s*\{[^}]*top:\s*env\(safe-area-inset-top\)/, "scroll progress top inset");

  const account = stripComments(await read("account"));
  has("account", account, /\.account-tabs\s*\{[^}]*top:\s*max\(0px,\s*env\(safe-area-inset-top\)\)/, "tabs top inset");
  has("account", account, /\.account-tabs\s*\{[^}]*env\(safe-area-inset-right\)[^}]*env\(safe-area-inset-left\)/, "tabs side insets");

  const stage = stripComments(await read("stage"));
  has("stage", stage, /\.account-tabs\s*\{[^}]*top:\s*max\(0px,\s*env\(safe-area-inset-top\)\)/, "tabs top inset");
  has("stage", stage, /\.plan-dialog\s*\{[^}]*padding:\s*max\(24px,\s*env\(safe-area-inset-top\)\)[^}]*env\(safe-area-inset-bottom\)/, "plan dialog insets");

  const ai = stripComments(await read("ai"));
  has("ai", ai, /\.ai-composer-wrap\s*\{[^}]*padding-bottom:\s*max\(14px,\s*env\(safe-area-inset-bottom\)\)/, "composer bottom inset");
  has("ai", ai, /\.ai-composer-wrap\s*\{[^}]*padding-left:\s*env\(safe-area-inset-left\);[^}]*padding-right:\s*env\(safe-area-inset-right\)/, "composer side insets");
  has("ai", ai, /\.ai-page \.site-header\s*\{[^}]*padding-top:\s*max\(12px,\s*env\(safe-area-inset-top\)\)/, "AI mobile header top inset");

  const assistant = stripComments(await read("assistant"));
  has("assistant", assistant, /\.support__bubble\s*\{[^}]*right:\s*max\(18px,\s*env\(safe-area-inset-right\)\);[^}]*bottom:\s*max\(18px,\s*calc\(env\(safe-area-inset-bottom\) \+ 12px\)\)/, "assistant bubble insets");
  has("assistant", assistant, /\.support__panel\s*\{[^}]*max-height:\s*calc\(100svh - 36px - env\(safe-area-inset-top\) - env\(safe-area-inset-bottom\)\)/, "assistant panel height keeps insets");
  has("assistant", assistant, /\.support__panel\s*\{[^}]*height:\s*100svh;[^}]*padding-top:\s*env\(safe-area-inset-top\);[^}]*padding-right:\s*env\(safe-area-inset-right\);[^}]*padding-left:\s*env\(safe-area-inset-left\)/, "phone assistant sheet insets");
  has("assistant", assistant, /\.support__note\s*\{[^}]*margin:[^;]*env\(safe-area-inset-bottom\)/, "assistant note bottom inset");

  const tour = stripComments(await read("tour"));
  has("tour", tour, /\.tour__card\s*\{[^}]*left:\s*max\(12px,\s*env\(safe-area-inset-left\)\)[^}]*env\(safe-area-inset-right\)[^}]*bottom:\s*max\(16px,\s*env\(safe-area-inset-bottom\)\)/, "tour card insets");

  const publish = stripComments(await read("publish"));
  has("publish", publish, /\.publish-card\s*\{[^}]*padding:\s*max\(24px,\s*env\(safe-area-inset-top\)\)[^}]*env\(safe-area-inset-right\)[^}]*env\(safe-area-inset-bottom\)[^}]*env\(safe-area-inset-left\)/, "full-screen publish insets");

  const result = stripComments(await read("result"));
  has("result", result, /\.preview\.is-expanded\s*\{[^}]*padding:\s*max\(16px,\s*env\(safe-area-inset-top\)\)[^}]*env\(safe-area-inset-right\)[^}]*env\(safe-area-inset-bottom\)[^}]*env\(safe-area-inset-left\)/, "expanded preview insets");

  const build = stripComments(await read("build"));
  has("build", build, /\.build-example\s*\{[^}]*position:\s*sticky;[^}]*top:\s*calc\(96px \+ env\(safe-area-inset-top\)\)/, "sticky example top inset");

  for (const name of ["uplift", "account", "stage", "ai", "assistant", "tour", "publish", "result", "build", "numbers"]) {
    const min = await readMin(name);
    assert.match(min, /safe-area-inset-(?:top|bottom|left|right)/, `${name}.min.css keeps the safe-area rules`);
  }
});

test("generated customer pages and templates do not receive the own-page viewport edits", async () => {
  for (const file of ["shared/page.js", "shared/upgrade.js"]) {
    const source = await readFile(path.join(root, file), "utf8");
    assert.doesNotMatch(source, /safe-area-inset-(?:top|left|right)/, `${file} gains no new top or side safe-area rules`);
    assert.doesNotMatch(source, /100dvh/, `${file} keeps no dvh viewport unit`);
  }
  const showcase = await readFile(path.join(docs, "showcase/backhaus.html"), "utf8");
  const showcase2 = await readFile(path.join(docs, "showcase/dachdecker.html"), "utf8");
  assert.match(showcase, /min-height:\s*calc\(100vh - 100px\);/);
  assert.match(showcase2, /min-height:\s*calc\(100vh - 80px\);/);
  for (const dir of ["showcase", "preview", "demo", "example"]) {
    const entries = await readdir(path.join(docs, dir), { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith(".html")) continue;
      const html = await readFile(path.join(docs, dir, entry.name), "utf8");
      assert.doesNotMatch(html, /safe-area-inset-top/, `${dir}/${entry.name} gets no own-page top inset`);
    }
  }
});
