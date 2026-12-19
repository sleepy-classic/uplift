// Uplift piece 54 — the before/after compare works without dragging.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

const PAGES = [
  { file: "docs/index.html", frame: /data-alt-name="examples\.shopTitle"/ },
  { file: "docs/result.html", frame: /data-alt-name="upgrade\.altName"/ },
];

test("home and result carry Before, Split and After buttons in one row", async () => {
  for (const { file } of PAGES) {
    const html = await read(file);
    const block = /<div class="compare__buttons">([\s\S]*?)<\/div>/.exec(html)?.[1] || "";
    const buttons = [...block.matchAll(/<button\b[^>]*data-compare-set="(\d+)"[^>]*>([^<]*)<\/button>/g)];
    assert.deepEqual(buttons.map((m) => m[1]), ["0", "50", "100"], `${file} sets 0, 50 and 100`);
    assert.deepEqual(buttons.map((m) => m[2].trim()), ["Before", "Side by side", "After"], file);
    for (const key of ["example.before", "compare.split", "example.after"]) {
      assert.ok(block.includes(`data-i18n="${key}"`), `${file} uses the existing translated key ${key}`);
    }
    assert.match(block, /data-compare-set="0"[^>]*aria-pressed="false"/);
    assert.match(block, /data-compare-set="50"[^>]*aria-pressed="true"/);
    assert.match(block, /data-compare-set="100"[^>]*aria-pressed="false"/);
    for (const button of buttons) assert.match(button[0], /type="button"/);
    assert.equal((html.match(/data-compare-set=/g) || []).length, 3, `${file} has one button per stop`);
  }
});

test("both compare panes name the change in plain words, never image 1", async () => {
  for (const { file, frame } of PAGES) {
    const html = await read(file);
    assert.match(html, frame);
    const iframes = [...html.matchAll(/<iframe\b[^>]*data-compare-(?:before|after)[^>]*>/g)].map((m) => m[0]);
    assert.equal(iframes.length, 2, `${file} has two compare panes`);
    for (const [index, tag] of iframes.entries()) {
      assert.match(tag, /role="img"/, `${file} pane ${index} is an image to assistive tech`);
      assert.match(tag, new RegExp(`title="(?:Before|After): [^"]+"`), tag);
      assert.match(tag, new RegExp(`aria-label="(?:Before|After): [^"]+"`), tag);
      assert.doesNotMatch(tag, /aria-hidden="true"/, `${file} pane ${index} stays in the accessibility tree`);
      assert.doesNotMatch(tag, /image\s*[12]/i, `${file} pane ${index} does not say image 1`);
    }
    const divider = /<div class="compare__divider"[^>]*>/.exec(html)?.[0] || "";
    assert.match(divider, /aria-hidden="true"/, `${file} divider is hidden from assistive tech`);
    const frameTag = /<div class="compare__frame[^"]*"[^>]*data-compare-frame[^>]*>/.exec(html)?.[0] || "";
    assert.match(frameTag, /role="slider"/);
    assert.match(frameTag, /tabindex="0"/);
    assert.match(frameTag, /aria-valuemin="0"/);
    assert.match(frameTag, /aria-valuemax="100"/);
    assert.match(frameTag, /aria-valuenow="50"/);
    assert.match(frameTag, /aria-valuetext="50%|aria-valuetext="50 percent/);
  }
  const home = await read("docs/index.html");
  assert.match(home, /title="Before: Bäckerei Sommer, Leipzig — a demo"/);
  assert.match(home, /title="After: Bäckerei Sommer, Leipzig — a demo"/);
  const result = await read("docs/result.html");
  assert.match(result, /title="Before: Your page"/);
  assert.match(result, /title="After: Your page"/);
});

test("Before, Split and After keys exist in all five languages and altName is translated", async () => {
  const base = await read("docs/assets/js/i18n.js");
  assert.match(base, /"compare\.split":"Side by side"/);
  assert.match(base, /"example\.before":"Before"/);
  assert.match(base, /"example\.after":"After"/);
  assert.match(base, /"upgrade\.altName":"Your page"/);
  for (const [file, words] of [
    ["docs/assets/js/i18n-de.js", ["upgrade.altName", "example.before", "example.after", "compare.split"]],
    ["docs/assets/js/i18n-es.js", ["upgrade.altName", "example.before", "example.after", "compare.split"]],
    ["docs/assets/js/i18n-fr.js", ["upgrade.altName", "example.before", "example.after", "compare.split"]],
    ["docs/assets/js/i18n-tr.js", ["upgrade.altName", "example.before", "example.after", "compare.split"]],
  ]) {
    const source = await read(file);
    for (const key of words) assert.match(source, new RegExp(`"${key.replace(".", "\\.")}":"[^"]+"`), `${file} has ${key}`);
  }
});

test("slider buttons set the same value as the range and keep aria-pressed true only on the active stop", async () => {
  const slider = await read("docs/assets/js/slider.js");
  assert.match(slider, /querySelectorAll\("\[data-compare-set\]"\)/);
  assert.match(slider, /button\.onclick = \(\) => \{[\s\S]*?setValue\(Number\(button\.dataset\.compareSet\) \|\| 0\)/);
  assert.match(slider, /syncButtons/);
  assert.match(slider, /aria-pressed/);
  assert.match(slider, /aria-valuetext/);
  assert.match(slider, /compare\.value/);
  assert.match(slider, /frame\.setAttribute\("aria-valuenow", value\)/);
  assert.match(slider, /const setValue = \(percent\) => \{\s*setSplit\(percent\);\s*syncValue\(\);/);
  // Both panes take their words from the frame's example key and the language files.
  assert.match(slider, /data-alt-name/);
  assert.match(slider, /for \(const side of \["before", "after"\]\)/);
  assert.match(slider, /el\.title = el\.ariaLabel = `\$\{t\(`example\.\$\{side\}`\)\}: \$\{name\}`/);
  assert.match(slider, /document\.addEventListener\("uplift:lang", refresh\)/);
  // The home page passes the active example name to the frame on every tab change.
  const app = await read("docs/assets/js/app.js");
  assert.match(app, /const frame = before\.closest\("\[data-compare-frame\]"\)/);
  assert.match(app, /if \(frame\) frame\.dataset\.altName = key, frame\._cr\?\.\(\)/);
  assert.match(app, /const key = active\?\.getAttribute\("data-caption"\)/);
});

test("only the range frame gets a pointerdown listener, never the whole section", async () => {
  const slider = await read("docs/assets/js/slider.js");
  const pointerLines = slider.split(/\r?\n/).filter((line) => line.includes('addEventListener("pointerdown"'));
  assert.equal(pointerLines.length, 1, "one pointerdown listener in the slider");
  assert.match(pointerLines[0], /frame\.addEventListener\("pointerdown"/);
  assert.doesNotMatch(slider, /document\.addEventListener\("pointerdown"/);
  assert.doesNotMatch(slider, /section\.addEventListener\("pointerdown"/);
  assert.doesNotMatch(slider, /root\.addEventListener\("pointerdown"/);
  for (const file of ["docs/index.html", "docs/result.html", "docs/assets/js/app.js"]) {
    assert.doesNotMatch(await read(file), /onpointerdown|addEventListener\("pointerdown"/, file);
  }
});

test("handle hit area is 48 px with the art inside, and range plus handle show a focus ring", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const stage = await read("docs/assets/css/stage.css");
  assert.match(css, /\.compare__handle \{[^}]*width: 48px;[^}]*height: 48px;/);
  assert.match(css, /\.compare__handle::before \{[^}]*content: "";[^}]*position: absolute;[^}]*inset: 3px;/);
  assert.match(css, /\.compare__handle svg \{[^}]*width: 20px; height: 20px;/);
  assert.match(css, /@media \(max-width: 600px\) \{\s*\.compare__handle \{ width: 48px; height: 48px;/);
  assert.match(stage, /\.compare__handle \{\s*width: 48px;\s*height: 48px;/);
  assert.match(css, /\.compare__frame:focus-visible \{ outline: 2px solid var\(--accent\); outline-offset: 3px; \}/);
  assert.match(css, /\.compare__frame:focus-visible \.compare__handle \{ outline: 2px solid var\(--accent\); outline-offset: 2px; \}/);
  assert.match(css, /\.compare__buttons \{ display: flex; flex-wrap: wrap;/);
  assert.match(css, /\.compare__btn \{/);
  assert.match(css, /\.compare__btn\[aria-pressed="true"\] \{/);
  assert.doesNotMatch(css, /\.compare__tag \{[^}]*display:\s*none/);
});

test("the compare starts at 50%, labels stay put, and reduced motion never drifts on its own", async () => {
  const slider = await read("docs/assets/js/slider.js");
  assert.match(slider, /if \(dragging \|\| reducedMotion\(\) \|\|/);
  assert.match(slider, /prefers-reduced-motion: reduce/);
  assert.match(slider, /frame\.dataset\.mode = mode/);
  assert.match(slider, /setValue\(start && Number\.isFinite\(\+start\) \? \+start : 50\)/);
  for (const file of ["docs/index.html", "docs/result.html"]) {
    const html = await read(file);
    assert.match(html, /class="compare__tag compare__tag--before"/);
    assert.match(html, /class="compare__tag compare__tag--after"/);
    assert.match(html, /aria-valuenow="50"/);
  }
  const css = await read("docs/assets/css/result.css");
  assert.match(css, /\.upgrade-section \.compare__tag \{ display: inline-flex;/);
  assert.doesNotMatch(css, /\.upgrade-section \.compare__tag\s*\{[^}]*display:\s*none/);
});
