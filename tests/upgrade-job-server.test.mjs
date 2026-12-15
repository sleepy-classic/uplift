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

test("the write step gets 130 seconds", () => {
  assert.equal(job.WRITE_BUDGET_MS, 130000);
  assert.match(source, /setTimeout\(\(\) => controller\.abort\(\), STEP_LIMIT_MS\)/);
});

test("the input is trimmed: scripts, styles, svg, comments and blobs go", () => {
  const html = [
    "<!doctype html><html><head><title>Shop</title>",
    "<script>window.big = 1;</script>",
    "<style>.a{color:red}</style>",
    "<meta name=\"x\" content=\"y\">",
    "</head><body class=\"page home\">",
    "<!-- a long comment -->",
    "<svg viewBox=\"0 0 10 10\"><path d=\"M0 0\"></path></svg>",
    "<img src=\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB\">",
    "<p class=\"lead\">Fresh bread every morning.</p>",
    "<script type=\"application/ld+json\">{\"@type\":\"Bakery\"}</script>",
    "</body></html>",
  ].join("");
  const out = job.trimHtml(html);
  assert.doesNotMatch(out, /<script/i);
  assert.doesNotMatch(out, /<style/i);
  assert.doesNotMatch(out, /<svg/i);
  assert.doesNotMatch(out, /<!--/);
  assert.doesNotMatch(out, /base64/);
  assert.doesNotMatch(out, /window\.big/);
  assert.doesNotMatch(out, /@type/);
  assert.match(out, /<title>Shop<\/title>/);
  assert.match(out, /class="page home"/);
  assert.match(out, /Fresh bread every morning\./);
});

test("the trim keeps the head, the order and the class names", () => {
  const html = "<html><head><title>T</title></head><body><h1 class=\"one\">A</h1><p class=\"two\">B</p></body></html>";
  const out = job.trimHtml(html);
  assert.ok(out.indexOf("<title>T</title>") < out.indexOf("class=\"one\""));
  assert.ok(out.indexOf("class=\"one\"") < out.indexOf("class=\"two\""));
});

test("a long page is cut at the limit and still starts with the head", () => {
  const body = "<p class=\"row\">" + "x".repeat(200) + "</p>";
  const html = "<html><head><title>Big</title></head><body>" + body.repeat(400) + "</body></html>";
  const out = job.trimHtml(html, 5000);
  assert.ok(out.length <= 5000, `trimmed to ${out.length}`);
  assert.match(out, /<title>Big<\/title>/);
  assert.match(out, /class="row"/);
});

test("a retry uses the saved trimmed copy and never trims it again", () => {
  const saved = "<html><head><title>Shop</title></head><body><p>Hi</p></body></html>";
  const again = job.prepareWriteHtml({ html: saved });
  assert.equal(again.html, saved);
  assert.equal(again.trimmed, false);

  const long = "<html><head><title>Shop</title></head><body>" + "<p>word</p>".repeat(9000) + "</body></html>";
  const first = job.prepareWriteHtml({ html: long });
  assert.equal(first.trimmed, true);
  assert.ok(first.html.length <= job.TRIM_LIMIT);
  const second = job.prepareWriteHtml({ html: first.html });
  assert.equal(second.trimmed, false);
  assert.equal(second.html, first.html);
});

test("the read step saves the trimmed page, so the write step gets it", () => {
  assert.match(source, /patch: \{ html: trimHtml\(page\.html\) \}/);
  assert.match(source, /const prepared = prepareWriteHtml\(row\)/);
  assert.match(source, /html: prepared\.html/);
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
  assert.equal(view.version, "1.48.6");
});
