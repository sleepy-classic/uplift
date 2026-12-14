// Uplift 1.48.1 — the upgrade shows real steps and keeps finished work.
// The browser writes the page, then saves it. A failed step can start again
// from where it stopped, and the bar and the line always tell the truth about
// the step and the time.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  barPercent,
  errorKey,
  errorReason,
  formatElapsed,
  progressLine,
  runUpgradeSteps,
  UPGRADE_STEPS,
} from "../docs/lib/upgrade-progress.js";

const root = path.resolve(import.meta.dirname, "..");

test("the elapsed time reads as minutes and seconds", () => {
  assert.equal(formatElapsed(0), "0:00");
  assert.equal(formatElapsed(400), "0:00");
  assert.equal(formatElapsed(7000), "0:07");
  assert.equal(formatElapsed(61000), "1:01");
  assert.equal(formatElapsed(15 * 60000), "15:00");
  assert.equal(formatElapsed(-5000), "0:00");
});

test("the bar creeps forward, never back, and never fills up alone", () => {
  let last = -1;
  for (const ms of [0, 1000, 5000, 15000, 30000, 60000, 90000, 150000]) {
    const width = barPercent(ms);
    assert.ok(width > last, `${ms} ms moves the bar forward`);
    assert.ok(width >= 6 && width <= 92, `${ms} ms stays inside the bar`);
    last = width;
  }
  assert.equal(barPercent(600000), barPercent(3600000), "the bar waits at its cap");
});

test("the progress line names the step and the time", () => {
  assert.equal(progressLine("Writing the new page", 7000), "Writing the new page · 0:07");
  assert.equal(progressLine("Saving your page", 65000), "Saving your page · 1:05");
  assert.deepEqual(UPGRADE_STEPS, ["write", "save"]);
});

test("a failure says which step and why", () => {
  assert.equal(errorKey("write", "timeout"), "upgrade.step.write.tooLong");
  assert.equal(errorKey("write", "large"), "upgrade.step.write.failed");
  assert.equal(errorKey("write", "failed"), "upgrade.step.write.failed");
  assert.equal(errorKey("save", "failed"), "upgrade.step.save.failed");
  const timeout = Object.assign(new Error("stopped"), { name: "AbortError" });
  assert.equal(errorReason(timeout), "timeout");
  assert.equal(errorReason(Object.assign(new Error("big"), { status: 413 })), "large");
  assert.equal(errorReason(new Error("other")), "failed");
  assert.equal(errorReason(null), "failed");
});

test("a job that finishes keeps the value of every step", async () => {
  const ran = [];
  const outcome = await runUpgradeSteps([
    { id: "write", run: async () => { ran.push("write"); return { html: "<p>new</p>" }; } },
    { id: "save", run: async (data) => { ran.push("save"); return { ...data, saved: true }; } },
  ]);
  assert.equal(outcome.ok, true);
  assert.deepEqual(ran, ["write", "save"]);
  assert.equal(outcome.value.saved, true);
  assert.equal(outcome.value.html, "<p>new</p>");
});

test("a failed step keeps the finished one and resumes from there", async () => {
  const ran = [];
  const steps = [
    { id: "write", run: async () => { ran.push("write"); return { html: "<p>new</p>" }; } },
    {
      id: "save",
      run: async (data) => {
        ran.push("save");
        if (!data.saved) throw new Error("no account");
        return data;
      },
    },
  ];
  const first = await runUpgradeSteps(steps);
  assert.equal(first.ok, false);
  assert.equal(first.step, "save");
  assert.deepEqual(ran, ["write", "save"]);
  assert.equal(first.value.html, "<p>new</p>", "the written page is kept");

  const again = await runUpgradeSteps(steps, { from: first.index, context: first.value });
  assert.equal(again.ok, false);
  assert.deepEqual(ran, ["write", "save", "save"], "the write step does not run twice");

  const finished = await runUpgradeSteps(
    [
      steps[0],
      { id: "save", run: async (data) => { ran.push("save"); return { ...data, saved: true }; } },
    ],
    { from: first.index, context: first.value },
  );
  assert.equal(finished.ok, true);
  assert.deepEqual(ran, ["write", "save", "save", "save"]);
});

test("a job that needs several polls finishes, then the loop stops", async () => {
  let attempts = 0;
  let runs = 0;
  const steps = [
    { id: "write", run: async () => { runs += 1; return { html: "<p>new</p>" }; } },
    {
      id: "save",
      run: async (data) => {
        attempts += 1;
        if (attempts < 3) throw new Error("still busy");
        return { ...data, saved: true };
      },
    },
  ];
  let outcome = await runUpgradeSteps(steps);
  let polls = 1;
  while (!outcome.ok && polls < 10) {
    outcome = await runUpgradeSteps(steps, { from: outcome.index, context: outcome.value });
    polls += 1;
  }
  assert.equal(outcome.ok, true);
  assert.equal(polls, 3, "it stopped on the first success");
  assert.equal(runs, 1, "the finished write never runs again");
  assert.equal(outcome.value.saved, true);
});

test("the progress line reports the step that is running", async () => {
  const seen = [];
  await runUpgradeSteps(
    [
      { id: "write", run: async () => ({}) },
      { id: "save", run: async () => ({}) },
    ],
    { onStep: ({ id, running }) => seen.push(`${id}:${running ? "start" : "done"}`) },
  );
  assert.deepEqual(seen, ["write:start", "write:done", "save:start", "save:done"]);
});

test("the page shows the bar, the step line and a resume button", async () => {
  const html = await readFile(path.join(root, "docs/result.html"), "utf8");
  assert.match(html, /data-upgrade-bar/);
  assert.match(html, /data-upgrade-step/);
  assert.match(html, /data-upgrade-save-note hidden/);
  assert.match(html, /data-upgrade-retry data-i18n="upgrade.retry">Try again from here</);

  const js = await readFile(path.join(root, "docs/assets/js/result.js"), "utf8");
  assert.match(js, /runUpgradeSteps/);
  assert.match(js, /stepLabelKey\(stepId\)/);
  assert.match(js, /startUpgradeJob/);
  assert.match(js, /runJobLoop/);
  assert.match(js, /progressLine/);
  assert.doesNotMatch(js, /t\("upgrade\.timeout"\)/, "the generic timeout sentence is gone");

  const css = await readFile(path.join(root, "docs/assets/css/result.css"), "utf8");
  assert.match(css, /\.upgrade-progress__step \{/);
  assert.match(css, /transition: width/);
});

const PACKS = ["i18n.js", "i18n-de.js", "i18n-es.js", "i18n-fr.js", "i18n-tr.js"];

test("a failed write offers the old one call path as well", async () => {
  const html = await readFile(path.join(root, "docs/result.html"), "utf8");
  assert.match(html, /data-upgrade-old hidden data-i18n="upgrade.retry.old"/);

  const js = await readFile(path.join(root, "docs/assets/js/result.js"), "utf8");
  assert.match(js, /els\.upgradeOld\.hidden = capped \|\| step !== "write"/);
  assert.match(js, /startUpgrade\(upgrade\.answers, \{ old: true \}\)/);
  assert.match(js, /if \(!old\) \{/);

  // One pack per language: the words no longer sit in one shared file.
  const text = (await Promise.all(PACKS.map((pack) => readFile(path.join(root, "docs/assets/js", pack), "utf8")))).join("\n");
  assert.equal((text.match(/"upgrade\.retry\.old"/g) || []).length, 5, "five languages");
});

test("the step words exist in all five languages", async () => {
  const text = (await Promise.all(PACKS.map((pack) => readFile(path.join(root, "docs/assets/js", pack), "utf8")))).join("\n");
  const keys = [
    "upgrade.retry",
    "upgrade.step.write",
    "upgrade.step.save",
    "upgrade.step.write.tooLong",
    "upgrade.step.write.failed",
    "upgrade.step.save.failed",
  ];
  for (const key of keys) {
    const count = text.match(new RegExp(`"${key.replace(/\./g, "\\.")}"`, "g"))?.length || 0;
    assert.ok(count >= 5, `${key} is in every language (found ${count})`);
  }
});
