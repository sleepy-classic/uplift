// Uplift — tap first, yield, abort the old work, and split reads from writes.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { afterPaint, paintFirst } from "../docs/assets/js/paint.js";
import { fitAllFrames } from "../docs/assets/js/slider.js";

const root = process.cwd();
const read = (name) => readFile(path.join(root, name), "utf8");
const paintSource = await read("docs/assets/js/paint.js");
const resultJs = await read("docs/assets/js/result.js");
const buildJs = await read("docs/assets/js/build.js");
const aiJs = await read("docs/assets/js/ai.js");
const supportJs = await read("docs/assets/js/support.js");
const appJs = await read("docs/assets/js/app.js");
const statusJs = await read("docs/assets/js/status.js");
const sliderJs = await read("docs/assets/js/slider.js");

function setGlobal(key, value) {
  const had = Object.prototype.hasOwnProperty.call(globalThis, key);
  const previous = globalThis[key];
  if (value === undefined) delete globalThis[key];
  else globalThis[key] = value;
  return () => {
    if (had) globalThis[key] = previous;
    else delete globalThis[key];
  };
}

function block(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  assert.ok(start > -1, `${startMarker} must exist`);
  const end = source.indexOf(endMarker, start + startMarker.length);
  assert.ok(end > start, `${endMarker} must follow ${startMarker}`);
  return source.slice(start, end);
}

test("paintFirst shows the change before scheduler.yield hands the thread back", async () => {
  const order = [];
  const restore = setGlobal("scheduler", {
    yield: async () => {
      order.push("yield");
    },
  });
  try {
    await paintFirst(() => order.push("paint"));
  } finally {
    restore();
  }
  assert.deepEqual(order, ["paint", "yield"]);
});

test("afterPaint falls back to one frame and then a timer for Safari", async () => {
  const order = [];
  const restoreScheduler = setGlobal("scheduler", undefined);
  const restoreRaf = setGlobal("requestAnimationFrame", (callback) => {
    order.push("raf");
    callback();
    return 1;
  });
  try {
    await afterPaint();
  } finally {
    restoreRaf();
    restoreScheduler();
  }
  assert.equal(order[0], "raf");
  assert.match(paintSource, /scheduler\.yield\(\)/);
  assert.match(paintSource, /requestAnimationFrame\(\(\) => setTimeout\(resolve, 0\)\)/);
});

test("the URL check aborts the old fetch, paints loading, then calls analyze", () => {
  const run = block(resultJs, "async function run(url)", "function go(value)");
  const abortAt = run.indexOf("state.controller?.abort()");
  const paintAt = run.indexOf("await paintFirst");
  const fetchAt = run.indexOf("fetch(ANALYZE_ENDPOINT");
  assert.ok(abortAt > -1 && abortAt < paintAt, "the old fetch aborts before the paint");
  assert.ok(paintAt > -1 && paintAt < fetchAt, "the heavy fetch sits after the paint");
  assert.match(run, /if \(runId !== state\.checkRun \|\| state\.controller !== controller\) return;/);
  assert.match(run, /const runId = \(state\.checkRun \+= 1\);/);
});

test("the upgrade form keeps its paint then start order and paints before the job call", () => {
  assert.match(resultJs, /void paintFirst\(\(\) => \{[\s\S]*?\}\)\.then\(\(\) => startUpgrade\(\)\);/);
  const start = block(resultJs, "async function startUpgrade", "/** The job stopped.");
  const paintAt = start.indexOf("await paintFirst();");
  const jobAt = start.indexOf("startUpgradeJob(");
  assert.ok(paintAt > -1 && paintAt < jobAt, "the job call sits after the paint");
  assert.match(start, /if \(upgrade\.loading\) stopUpgrade\(\);/);
  assert.ok(start.indexOf("if (upgrade.loading) stopUpgrade();") < start.indexOf("new AbortController()"));
});

test("both upgrade pollers pass a real abort signal and ignore stale answers", () => {
  const start = block(resultJs, "async function startUpgrade", "/** The job stopped.");
  const drive = block(resultJs, "async function driveStoredJob", "function resumeUpgradeJob");
  for (const part of [start, drive]) {
    assert.match(part, /signal: controller\.signal/);
    assert.match(part, /if \(upgrade\.controller !== controller\) return;/);
    assert.match(part, /if \(upgrade\.controller === controller\) \{[\s\S]*?upgrade\.controller = null;[\s\S]*?upgrade\.loading = false;/);
    const paintAt = part.indexOf("await paintFirst();");
    const jobAt = part.search(/(startUpgradeJob|getUpgradeJob|stepUpgradeJob)\(/);
    assert.ok(paintAt > -1 && paintAt < jobAt, "the poller paints before it asks");
  }
  const loops = [...resultJs.matchAll(/runJobLoop\(\{/g)];
  assert.equal(loops.length, 2, "there are two upgrade polling call sites");
  for (const loop of loops) {
    assert.match(resultJs.slice(loop.index, loop.index + 500), /signal: controller\.signal/, "every poller carries the abort signal");
  }
  const stop = block(resultJs, "function stopUpgrade()", "async function startUpgrade");
  assert.match(stop, /upgrade\.controller = null/);
  assert.match(stop, /upgrade\.loading = false/);
  assert.match(stop, /controller\.abort\("replaced"\)/);
});

test("the build page paints its busy state before its network calls", () => {
  assert.match(buildJs, /import \{ debounce, paintFirst \} from "\.\/paint\.js\?v=1\.50\.0"/);
  const build = block(buildJs, "async function onBuild", "async function onRelook");
  assert.ok(build.indexOf("await paintFirst();") > -1 && build.indexOf("await paintFirst();") < build.indexOf('api("build"'));
  const relook = block(buildJs, "async function onRelook", "function applyPayload");
  assert.ok(relook.indexOf("await paintFirst();") > -1 && relook.indexOf("await paintFirst();") < relook.indexOf('api("relook"'));
  const change = block(buildJs, "async function onChange", "async function downloadZip");
  assert.ok(change.indexOf("await paintFirst();") > -1 && change.indexOf("await paintFirst();") < change.indexOf('api("change"'));
  const keep = buildJs.slice(buildJs.indexOf("async function onKeepSubmit"));
  assert.ok(keep.indexOf("await paintFirst();") > -1 && keep.indexOf("await paintFirst();") < keep.indexOf('api("keep"'));
});

test("the status check and the intake press paint before the wait", () => {
  const status = block(statusJs, "async function run()", "initLanguage();");
  assert.ok(status.indexOf("await paintFirst();") > -1 && status.indexOf("await paintFirst();") < status.indexOf("runChecks(fetch"));
  assert.match(statusJs, /import \{ paintFirst \} from "\.\/paint\.js\?v=1\.50\.0"/);
  const intake = block(appJs, 'form.addEventListener("submit"', "document.querySelectorAll(\"[data-version]\")");
  assert.ok(intake.indexOf("await paintFirst(") > -1 && intake.indexOf("await paintFirst(") < intake.indexOf("window.location.href"));
  assert.match(intake, /button\?\.disabled\) return;/);
});

test("the AI chat aborts the older request and blocks its stale answer from painting", () => {
  assert.match(aiJs, /import \{ paintFirst \} from "\.\/paint\.js\?v=1\.50\.0"/);
  const ask = block(aiJs, "async function ask(question", "if (els.input) {\n  els.input.addEventListener");
  const abortAt = ask.indexOf('state.controller?.abort("superseded")');
  assert.ok(abortAt > -1 && abortAt < ask.indexOf("new AbortController()"), "a newer question stops the older request");
  const paintAt = ask.indexOf("await paintFirst();");
  assert.ok(paintAt > -1 && paintAt < ask.indexOf("fetch(ASSISTANT_ENDPOINT"), "the assistant call sits after the paint");
  const stale = ask.match(/if \(state\.controller !== controller\) \{\s*typing\.remove\(\);\s*return;\s*\}\s*typing\.remove\(\);/);
  assert.ok(stale, "a stale response removes only its own typing row and returns");
  assert.ok(stale.index < ask.indexOf("showFailure(message)"), "a stale failure cannot paint");
  assert.ok(stale.index < ask.indexOf('const message = add({ role: "assistant"'), "a stale answer cannot paint");
  assert.match(ask, /if \(state\.controller === controller\) \{[\s\S]*?setBusy\(false\);/);
  const clear = block(aiJs, 'els.clear?.addEventListener("click"', 'document.querySelectorAll("[data-ai-suggest]")');
  assert.match(clear, /controller\.abort\("cleared"\)/);
});

test("the support assistant opens on the paint and cannot paint a stale answer", () => {
  assert.match(supportJs, /import \{ paintFirst \} from "\.\/paint\.js\?v=1\.50\.0"/);
  const bubble = block(supportJs, 'els.bubble.addEventListener("click"', "els.close?.addEventListener");
  assert.match(bubble, /void paintFirst\(\(\) => setOpen\(true\)\)/);
  const ask = block(supportJs, "async function ask(question)", "function setOpen(open)");
  const abortAt = ask.indexOf('state.controller?.abort("superseded")');
  assert.ok(abortAt > -1 && abortAt < ask.indexOf("new AbortController()"), "a newer question stops the older request");
  const paintAt = ask.indexOf("await paintFirst();");
  assert.ok(paintAt > -1 && paintAt < ask.indexOf("fetch(ASSISTANT_ENDPOINT"), "the assistant call sits after the paint");
  const afterJson = ask.slice(ask.indexOf("payload = await response.json()"));
  assert.ok(afterJson.indexOf("if (state.controller !== controller) return;") < afterJson.indexOf("failureMessage("), "a stale failure cannot paint");
  assert.ok(afterJson.indexOf("if (state.controller !== controller) return;") < afterJson.indexOf('role: "assistant"'), "a stale answer cannot paint");
  assert.match(ask, /if \(state\.controller === controller\) \{[\s\S]*?setBusy\(false\);/);
});

test("result page loops read every measurement before writing a style", () => {
  const steps = [];
  const makeFrame = (width, height) => ({
    get clientWidth() {
      steps.push(`read:w:${width}`);
      return width;
    },
    get clientHeight() {
      steps.push(`read:h:${width}`);
      return height;
    },
    style: {
      setProperty(name, value) {
        assert.ok(String(value).length > 0);
        steps.push(`write:${width}:${name}`);
      },
    },
  });
  const measured = fitAllFrames([makeFrame(640, 360), makeFrame(320, 180)]);
  assert.equal(measured.length, 2);
  const firstWrite = steps.findIndex((step) => step.startsWith("write"));
  const reads = steps.map((step, index) => ({ step, index })).filter(({ step }) => step.startsWith("read"));
  assert.equal(reads.length, 4);
  assert.ok(reads.every(({ index }) => index < firstWrite), "all frame measures come before the first style write");
  assert.equal(steps.filter((step) => step.startsWith("write")).length, 4);
  assert.match(sliderJs, /const width = frame\.clientWidth;\s*const height = frame\.clientHeight;\s*applyFit\(frame, width, height\)/);
  assert.match(sliderJs, /const measured = fitAllFrames\(frames\);/);

  const fill = block(resultJs, "function measureFill()", "function renderUpgrade");
  assert.match(fill, /const readings = sections\.map/);
  const mapPart = fill.slice(fill.indexOf("const readings = sections.map"), fill.indexOf("let worst = 0"));
  assert.doesNotMatch(mapPart, /\.style\.|\.hidden\s*=|\.textContent\s*=|setProperty/);
  const firstFillWrite = fill.search(/els\.fill\.hidden\s*=\s*false/);
  assert.ok(fill.indexOf("getBoundingClientRect") < firstFillWrite);
  assert.ok(fill.indexOf("getComputedStyle") < firstFillWrite);
  assert.ok(fill.indexOf("for (const reading of readings)") < firstFillWrite);
  const move = block(resultJs, 'doc.addEventListener(\n    "pointermove"', 'doc.addEventListener(\n    "pointerout"');
  assert.ok(move.indexOf("card.getBoundingClientRect()") < move.indexOf(".style.setProperty"));
});

test("the extra result blocks stay lazy after the answer paint and quiet scroll", () => {
  const soon = block(resultJs, "function renderChecksSoon(data)", "function renderFindings");
  const worker = block(resultJs, "async function runChecksNow()", "function renderChecksSoon(data)");
  assert.match(soon, /void afterPaint\(\)\.then\(runChecksNow\)/);
  assert.doesNotMatch(soon, /requestIdleCallback/);
  assert.match(soon, /new IntersectionObserver/);
  assert.match(soon, /rootMargin: "120px 0px"/);
  assert.match(soon, /checksDelay = window\.setTimeout\(start, 700\)/);
  assert.match(soon, /window\.addEventListener\("scroll", bump, \{ passive: true \}\)/);
  assert.match(soon, /window\.removeEventListener\("scroll", bump\)/);
  assert.match(soon, /void afterPaint\(\)\.then\(runChecksNow\)/);
  assert.match(soon, /checksWanted = data/);
  assert.match(worker, /if \(!checksModule\) checksModule = await import\(url\)/);
  assert.match(worker, /await checksModule\.render\(checksWanted/);
});
