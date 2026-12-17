// Uplift — clear wait labels while a site or page is built.
// The four labels come from the shared dictionary in all five languages, the
// builder follows real stream stages, and the result page cycles slowly until
// the real result arrives.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  addStrings,
  hasKeyIn,
  loadAllLanguages,
  tFor,
} from "../docs/assets/js/i18n.js";
import { BUILD_EXTRA } from "../docs/assets/js/i18n-build-extra.js";

const root = process.cwd();
const WAIT_STEP_KEYS = [
  "build.waitReading",
  "build.waitWords",
  "build.waitRestyle",
  "build.waitFast",
];
await loadAllLanguages();
addStrings(BUILD_EXTRA);

test("the four wait labels exist in all five languages and stay short", () => {
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    for (const key of WAIT_STEP_KEYS) {
      assert.ok(hasKeyIn(key, lang), `${lang}:${key} is missing`);
      const text = tFor(key, lang);
      assert.ok(text.length > 1 && text.length <= 27, `${lang}:${key} is ${text.length} chars: ${text}`);
    }
  }
  assert.equal(tFor("build.waitReading", "en"), "Reading your site");
  assert.equal(tFor("build.waitWords", "en"), "Keeping your facts");
  assert.equal(tFor("build.waitRestyle", "en"), "Writing the pages");
  assert.equal(tFor("build.waitFast", "en"), "Fixing the checks");
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    for (const key of ["upgrade.step.read", "upgrade.step.facts", "upgrade.step.write", "upgrade.step.save"]) {
      assert.ok(hasKeyIn(key, lang), `${lang}:${key} is missing`);
      const text = tFor(key, lang);
      assert.ok(text.length > 1 && text.length <= 27, `${lang}:${key} is ${text.length} chars: ${text}`);
    }
  }
});

test("the builder maps real stream stages to the four wait labels", async () => {
  const build = await readFile(path.join(root, "docs/assets/js/build.js"), "utf8");
  const html = await readFile(path.join(root, "docs/build.html"), "utf8");
  assert.ok(build.includes('const WAIT_STEP_KEYS = ["build.waitReading", "build.waitWords", "build.waitRestyle", "build.waitFast"]'));
  assert.match(build, /function progressStep\(event\)/);
  assert.match(build, /if \(stage === "queued" \|\| stage === "input"\) return 0/);
  assert.match(build, /if \(stage === "limits"\) return 1/);
  assert.match(build, /if \(stage === "copy"\) return status === "start" \? 1 : 2/);
  assert.match(build, /if \(stage === "render"\) return status === "start" \? 2 : 3/);
  assert.match(build, /if \(stage === "save"\) return status === "start" \? 3 : 4/);
  assert.match(build, /wait\.step\(progressStep\(event\)\)/);
  assert.doesNotMatch(build, /setInterval/, "the build wait must follow real events, never a timer");
  for (const key of WAIT_STEP_KEYS) {
    assert.ok(html.includes(`data-i18n="${key}"`), `build.html needs ${key}`);
  }
});

test("the result page uses the four wait labels and the slow cycle stops on the result", async () => {
  const result = await readFile(path.join(root, "docs/assets/js/result.js"), "utf8");
  const craft = await readFile(path.join(root, "docs/assets/js/craft.js"), "utf8");
  const html = await readFile(path.join(root, "docs/result.html"), "utf8");
  assert.ok(result.includes('const WAIT_KEYS = ["upgrade.step.read", "upgrade.step.facts", "upgrade.step.write", "upgrade.step.save"]'));
  assert.match(result, /WAIT_KEYS\.map\(t\)/);
  assert.match(result, /Math\.min\(3, 1 \+ Math\.floor\(\(Date\.now\(\) - startedAt\) \/ 6000\)\)/);
  assert.match(result, /progressLine\(t\(WAIT_KEYS\[waitIndex\]\), elapsed\)/);
  assert.match(result, /craft\.stage\(waitIndex\)/);
  assert.match(result, /craft\.done\(\)/);
  assert.match(result, /craft\.fail\(\)/);
  assert.match(result, /progressStop\(\)/);
  assert.match(result, /clearInterval\(ticker\)/);
  assert.match(html, /data-upgrade-step[^>]*>Reading your site · 0:00</);
  assert.doesNotMatch(html, /Writing the new page · 0:00/);
  assert.doesNotMatch(craft, /setInterval/, "the result wait cycle lives in the page ticker");
});
