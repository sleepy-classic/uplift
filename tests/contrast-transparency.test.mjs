// Uplift — system contrast, reduced transparency and themed scrollbars.
// Reads the own CSS and checks the rules that the browser checks cannot cover
// in every engine (for example WebKit transparency emulation).
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const cssDir = path.join(root, "docs/assets/css");
const read = (name) => readFile(path.join(cssDir, `${name}.css`), "utf8");
const readMin = (name) => readFile(path.join(cssDir, `${name}.min.css`), "utf8");

const ownNames = async () =>
  (await readdir(cssDir)).filter((name) => name.endsWith(".css") && !name.endsWith(".min.css")).map((name) => name.replace(/\.css$/, ""));

const pageFiles = ["uplift", "pricing", "result", "account", "wall", "stage", "assistant", "publish"];

const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

test("own CSS uses prefers-contrast: more and never bare prefers-contrast", async () => {
  const names = await ownNames();
  for (const name of names) {
    const css = stripComments(await read(name));
    assert.doesNotMatch(css, /@media\s*\(\s*prefers-contrast\s*\)/i, `${name}.css has a bare prefers-contrast media query`);
    assert.doesNotMatch(css, /prefers-contrast\s*:\s*(less|custom|no-preference)/i, `${name}.css uses a non-more contrast value`);
  }
  for (const name of pageFiles) {
    const css = stripComments(await read(name));
    assert.match(css, /@media\s*\(\s*prefers-contrast:\s*more\s*\)/, `${name}.css has a prefers-contrast: more block`);
    assert.match(css, /@media\s*\(\s*prefers-reduced-transparency:\s*reduce\s*\)/, `${name}.css has a prefers-reduced-transparency: reduce block`);
    const min = await readMin(name);
    assert.match(min, /@media\(prefers-contrast:more\)/, `${name}.min.css has the high contrast media query`);
    assert.match(min, /@media\(prefers-reduced-transparency:reduce\)/, `${name}.min.css has the reduced transparency media query`);
  }
});

test("high contrast raises muted text, makes panels solid, adds strong focus and clear borders", async () => {
  const css = stripComments(await read("uplift"));
  const block = css.slice(css.indexOf("@media (prefers-contrast: more)"));
  assert.ok(block.length > 0, "uplift.css has a high contrast block");
  assert.match(block, /--text-2:\s*var\(--text\);/);
  assert.match(block, /--text-3:\s*var\(--text\);/);
  assert.match(block, /--muted:\s*var\(--text\);/);
  assert.match(block, /--line:\s*var\(--text\);/);
  assert.match(block, /--line-strong:\s*var\(--text\);/);
  assert.match(block, /--glass:\s*var\(--bg-soft\);/);
  assert.match(block, /--panel-tint:\s*var\(--bg-soft\);/);
  assert.match(block, /--panel-bg:\s*var\(--bg-soft\);/);
  assert.match(block, /--glass-bg:\s*var\(--bg-soft\);/);
  assert.match(block, /--glass-shadow:\s*none;/);
  assert.match(block, /--card-shadow:\s*none;/);
  assert.match(block, /--mat-edge:\s*var\(--text\);/);
  assert.match(block, /--mat-shadow:\s*none;/);
  assert.match(block, /backdrop-filter:\s*none !important;/);
  assert.match(block, /:focus-visible\s*\{[^}]*outline:\s*3px solid var\(--text\) !important/);
  assert.match(block, /border:\s*2px solid var\(--text\) !important/);
  assert.match(block, /:root\[data-theme="light"\]\s*\{\s*--accent:\s*#5a3a04;/);
  assert.match(block, /:root,\s*:root\[data-theme="dark"\]\s*\{\s*--accent:\s*#ffd98a;/);
  for (const name of ["pricing", "result", "account", "wall", "stage", "assistant"]) {
    const page = stripComments(await read(name));
    const pageBlock = page.slice(page.indexOf("@media (prefers-contrast: more)"));
    assert.ok(pageBlock.length > 0, `${name}.css has a high contrast block`);
    assert.match(pageBlock, /background:\s*var\(--bg-soft\) !important;/, `${name}.css makes panels solid in high contrast`);
    assert.match(pageBlock, /backdrop-filter:\s*none !important;/, `${name}.css removes backdrop blur in high contrast`);
    assert.match(pageBlock, /border:\s*2px solid var\(--text\)(?: !important)?/, `${name}.css gives cards clear borders in high contrast`);
  }
});

test("reduced transparency makes glass, header, footer and overlays solid and removes blur", async () => {
  const css = stripComments(await read("uplift"));
  const block = css.slice(css.indexOf("@media (prefers-reduced-transparency: reduce)"));
  assert.ok(block.length > 0);
  assert.match(block, /\*,\s*\*::before,\s*\*::after\s*\{[^}]*backdrop-filter:\s*none !important/);
  assert.match(block, /::backdrop\s*\{[^}]*background:\s*var\(--bg\) !important/);
  assert.match(block, /\.site-header,\s*\.site-footer[^{]*\{[^}]*background:\s*var\(--bg\) !important/);
  assert.match(block, /--panel-bg:\s*var\(--bg-soft\);/);
  assert.match(block, /--glass-bg:\s*var\(--bg-soft\);/);
  for (const name of ["pricing", "result", "account", "wall", "stage", "assistant", "publish"]) {
    const page = stripComments(await read(name));
    const pageBlock = page.slice(page.indexOf("@media (prefers-reduced-transparency: reduce)"));
    assert.ok(pageBlock.length > 0, `${name}.css has a reduced transparency block`);
    assert.match(pageBlock, /background:\s*var\(--bg-soft\) !important;/, `${name}.css has a solid panel surface`);
    assert.match(pageBlock, /backdrop-filter:\s*none !important;/, `${name}.css removes backdrop blur`);
  }
  const publish = stripComments(await read("publish"));
  const publishBlock = publish.slice(publish.indexOf("@media (prefers-reduced-transparency: reduce)"));
  assert.match(publishBlock, /\.publish-dialog::backdrop\s*\{[^}]*background:\s*var\(--bg\) !important/);
});

test("scrollbar colours follow data-theme and color scheme, with a WebKit fallback split", async () => {
  const css = stripComments(await read("uplift"));
  assert.match(css, /:root\s*\{\s*--scroll-thumb:\s*#7f8790;\s*--scroll-track:\s*#0d0e11;/);
  assert.match(css, /:root\[data-theme="light"\]\s*\{\s*--scroll-thumb:\s*#6b7078;\s*--scroll-track:\s*#eae7e1;/);
  assert.match(css, /@media\s*\(prefers-color-scheme:\s*light\)\s*\{\s*:root:not\(\[data-theme="dark"\]\)\s*\{\s*--scroll-thumb:\s*#6b7078;\s*--scroll-track:\s*#eae7e1;/);
  assert.match(css, /@supports\s*\(scrollbar-color:\s*auto\)\s*\{\s*html\s*\{\s*scrollbar-color:\s*var\(--scroll-thumb\)\s+var\(--scroll-track\);\s*scrollbar-width:\s*thin;/);
  assert.match(css, /@supports\s+not\s*\(scrollbar-color:\s*auto\)\s*\{[\s\S]*?html::-webkit-scrollbar-track[\s\S]*?html::-webkit-scrollbar-thumb/);
  assert.notEqual(
    css.match(/:root\s*\{\s*--scroll-thumb:\s*([^;]+);/)?.[1],
    css.match(/:root\[data-theme="light"\]\s*\{\s*--scroll-thumb:\s*([^;]+);/)?.[1],
  );
  for (const name of ["uplift", "wall", "stage", "account", "result", "owner"]) {
    const source = stripComments(await read(name));
    assert.match(source, /::-webkit-scrollbar/, `${name}.css keeps its existing webkit scrollbar rules`);
  }
});

test("scrollbar-color is never transitioned or animated, and generated pages stay untouched", async () => {
  const names = await ownNames();
  for (const name of names) {
    for (const source of [stripComments(await read(name)), await readMin(name)]) {
      assert.doesNotMatch(source, /transition[^;{}]*scrollbar-color/i, `${name}.css transitions scrollbar-color`);
      assert.doesNotMatch(source, /animation[^;{}]*scrollbar-color/i, `${name}.css animates scrollbar-color`);
    }
  }
  const sharedDir = path.join(root, "shared");
  const shared = (await readdir(sharedDir)).filter((name) => name.endsWith(".js"));
  for (const name of shared) {
    const source = await readFile(path.join(sharedDir, name), "utf8");
    assert.doesNotMatch(source, /scrollbar-color/i, `shared/${name} adds scrollbar styling to generated pages`);
  }
});
