import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// The function file must deploy on its own, so the test loads the real file.
const source = await readFile(new URL("../supabase/functions/upl-upgrade-job/index.ts", import.meta.url), "utf8");
const dir = await mkdtemp(join(tmpdir(), "upl-job-"));
const copy = join(dir, "upl-upgrade-job.mjs");
await writeFile(copy, source);
const job = await import(copy);

const MINUTE = 60 * 1000;
const iso = (msAgo) => new Date(Date.now() - msAgo).toISOString();

test("the function file has no local imports", () => {
  assert.equal(/^\s*import\s/m.test(source), false);
  assert.equal(/from\s+["']\.\.?\//.test(source), false);
});

test("the serve call is guarded, so the file can be loaded outside Deno", () => {
  assert.match(source, /typeof Deno !== "undefined"/);
});

test("the steps run in order: read, then write", () => {
  assert.equal(job.nextStep({ read: "pending", write: "pending" }), "read");
  assert.equal(job.nextStep({ read: "done", write: "pending" }), "write");
  assert.equal(job.nextStep({ read: "done", write: "done" }), "done");
  assert.equal(job.nextStep(null), "read");
});

test("a failed step keeps the steps before it", () => {
  const steps = job.applyStepResult({ read: "done", write: "pending" }, "write", false);
  assert.equal(steps.read, "done");
  assert.equal(steps.write, "failed");
  assert.equal(job.nextStep(steps), "write");
});

test("a cut step resumes at the step that did not finish", () => {
  const steps = { read: "done", write: "failed" };
  assert.equal(job.nextStep(steps), "write");
  const view = job.jobView({ id: "a", status: "failed", steps, error: { step: "write", message: "cut" } });
  assert.equal(view.step, "write");
  assert.equal(view.nextStep, "write");
  assert.equal(view.steps.read, "done");
});

test("the cap is fifteen minutes of steps", () => {
  assert.equal(job.capReached(iso(16 * MINUTE)), true);
  assert.equal(job.capReached(iso(14 * MINUTE)), false);
  assert.equal(job.capReached("not a date"), false);
});

test("a capped job says the page is too big and keeps what finished", () => {
  const view = job.jobView({
    id: "a",
    status: "running",
    steps: { read: "done", write: "pending" },
    created_at: iso(16 * MINUTE),
  });
  assert.equal(view.status, "too_large");
  assert.equal(view.capped, true);
  assert.equal(view.steps.read, "done");
});

test("the job view never carries the page HTML", () => {
  const view = job.jobView({
    id: "a",
    status: "done",
    steps: { read: "done", write: "done" },
    html: "<html>big</html>",
    result: { html: "<html>new</html>" },
  });
  assert.equal("html" in view, false);
  assert.equal(view.result.html, "<html>new</html>");
  assert.equal(view.status, "done");
});

test("only public web addresses are read", () => {
  for (const bad of [
    "localhost",
    "http://127.0.0.1/",
    "http://10.0.0.5/",
    "http://192.168.1.1/",
    "http://172.20.0.1/",
    "http://169.254.169.254/latest/meta-data",
    "http://[::1]/",
    "file:///etc/passwd",
    "https://user:pass@shop.de/",
    "",
  ]) {
    assert.equal(job.safeTarget(bad).ok, false, bad);
  }
  const good = job.safeTarget("shop.de");
  assert.equal(good.ok, true);
  assert.equal(good.url, "https://shop.de/");
});

test("the job answers the site with the step, the status and the elapsed time", () => {
  const view = job.jobView({
    id: "a",
    status: "running",
    steps: { read: "done", write: "pending" },
    created_at: iso(30 * 1000),
  });
  assert.equal(view.step, "write");
  assert.equal(view.status, "running");
  assert.ok(view.elapsedMs >= 29 * 1000);
  assert.equal(view.version, "1.47.0");
});
