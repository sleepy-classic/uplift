// Uplift — before/after picture links on the upgrade response.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  PICTURE_WIDTH,
  UPLIFT_SITE_ORIGIN,
  attachUpgradeImageLinks,
  buildUpgradeImageLinks,
  pictureServiceLink,
  upgradePreviewAddress,
} from "../shared/upgrade-images.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");
const THUM = `https://image.thum.io/get/width/${PICTURE_WIDTH}/`;
const SNAP = (target) => `https://snap.i2dev.com/v1/screenshot?url=${encodeURIComponent(target)}`;
const SHOT = (target) => `https://screenshotapi.to/api/v1/public/screenshot?url=${encodeURIComponent(target)}`;
const SHOP = "https://www.bakery-sommer.de/";
const PREVIEW = `${UPLIFT_SITE_ORIGIN}/upgrade/bakery-sommer.de`;

test("snap.i2dev.com is first and builds both public links with the encoded address", () => {
  const links = buildUpgradeImageLinks({ url: SHOP });
  assert.equal(links.beforeImage, SNAP(SHOP));
  assert.equal(links.afterImage, SNAP(PREVIEW));
  assert.equal(pictureServiceLink("https://bakery-sommer.de/a?x=1&y=2"), SNAP("https://bakery-sommer.de/a?x=1&y=2"));
  assert.equal(buildUpgradeImageLinks({ url: "bakery-sommer.de" }).beforeImage, SNAP("https://bakery-sommer.de/"));
  assert.equal(upgradePreviewAddress("https://www.bakery-sommer.de/menu"), PREVIEW);
  assert.equal(upgradePreviewAddress("https://www.bakery-sommer.de/"), PREVIEW);
  // A final address after redirects is the page the customer sees.
  const redirected = buildUpgradeImageLinks({ url: "https://old-shop.de/", finalUrl: "https://new-shop.de/" });
  assert.equal(redirected.beforeImage, SNAP("https://new-shop.de/"));
  assert.equal(redirected.afterImage, SNAP(`${UPLIFT_SITE_ORIGIN}/upgrade/new-shop.de`));
  assert.equal(pictureServiceLink("https://bakery-sommer.de/a?x=1&y=2").includes("x=1&y=2"), false);
});

test("the thum and screenshotapi options keep their old shapes", () => {
  const target = "https://bakery-sommer.de/a?x=1&y=2";
  assert.equal(buildUpgradeImageLinks({ url: SHOP }, "thum").beforeImage, `${THUM}${SHOP}`);
  assert.equal(buildUpgradeImageLinks({ url: SHOP }, "thum").afterImage, `${THUM}${PREVIEW}`);
  assert.equal(buildUpgradeImageLinks({ url: SHOP }, "screenshotapi").beforeImage, SHOT(SHOP));
  assert.equal(buildUpgradeImageLinks({ url: SHOP }, "screenshotapi").afterImage, SHOT(PREVIEW));
  assert.equal(pictureServiceLink(target, "thum"), `${THUM}${target}`);
  assert.equal(
    pictureServiceLink(target, "snap"),
    `https://snap.i2dev.com/v1/screenshot?url=${encodeURIComponent("https://bakery-sommer.de/a?x=1&y=2")}`,
  );
  assert.equal(
    pictureServiceLink(target, "screenshotapi"),
    `https://screenshotapi.to/api/v1/public/screenshot?url=${encodeURIComponent("https://bakery-sommer.de/a?x=1&y=2")}`,
  );
  assert.equal(pictureServiceLink(target, "other"), "");
});

test("missing addresses, bad hosts and non-http(s) links build nothing", () => {
  for (const input of [undefined, null, {}, { url: "" }, { url: "   " }, { url: null }, { url: 42 }, { url: [] }]) {
    assert.deepEqual(buildUpgradeImageLinks(input), {}, JSON.stringify(input));
    assert.equal(upgradePreviewAddress(input?.url), "");
  }
  for (const bad of [
    "localhost",
    "http://localhost:3000/",
    "http://127.0.0.1/",
    "https://10.0.0.5/",
    "http://192.168.1.10/",
    "http://172.20.0.1/",
    "http://169.254.169.254/latest/meta-data",
    "http://[::1]/",
    "http://printer.local/",
    "http://metadata.google.internal/",
    "http://user:pass@bakery-sommer.de/",
    "ftp://bakery-sommer.de/",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "data:text/html,<h1>x</h1>",
    "http://",
    "a".repeat(3000),
  ]) {
    assert.deepEqual(buildUpgradeImageLinks({ url: bad }), {}, bad);
    assert.equal(pictureServiceLink(bad), "", bad);
    for (const service of ["snap", "thum", "screenshotapi"]) {
      assert.equal(pictureServiceLink(bad, service), "", `${service}: ${bad}`);
      assert.equal(buildUpgradeImageLinks({ url: bad }, service).beforeImage, undefined, `${service}: ${bad}`);
    }
    assert.equal(upgradePreviewAddress(bad), "", bad);
  }
});

test("the response stays the same when no picture link can be built", () => {
  const response = {
    ok: true,
    url: "",
    before: { score: 62, findings: 7, metrics: { title: "Old" } },
    after: { score: 91, findings: 1, metrics: { title: "New" } },
    scoreBefore: 62,
    scoreAfter: 91,
  };
  const missing = attachUpgradeImageLinks(response, { url: "" });
  assert.equal(missing, response, "the same object comes back when there is no address");
  assert.equal("beforeImage" in missing, false);
  assert.equal("afterImage" in missing, false);
  for (const bad of ["http://localhost/", "http://169.254.169.254/", "ftp://bakery-sommer.de/"]) {
    const out = attachUpgradeImageLinks(response, { url: bad });
    assert.equal(out, response, bad);
    assert.equal("beforeImage" in out, false);
    assert.equal("afterImage" in out, false);
  }
});

test("links sit on the same response as the before and after scores", () => {
  const response = {
    ok: true,
    url: SHOP,
    before: { score: 62, findings: 7, metrics: { title: "Old" } },
    after: { score: 91, findings: 1, metrics: { title: "New" } },
    scoreBefore: 62,
    scoreAfter: 91,
  };
  const out = attachUpgradeImageLinks(response, { url: SHOP });
  assert.notEqual(out, response);
  assert.equal(out.before, response.before);
  assert.equal(out.after, response.after);
  assert.equal(out.scoreBefore, 62);
  assert.equal(out.scoreAfter, 91);
  assert.equal(out.beforeImage, SNAP(SHOP));
  assert.equal(out.afterImage, SNAP(PREVIEW));
  assert.deepEqual(Object.keys(out).filter((key) => /Image$/.test(key)).sort(), ["afterImage", "beforeImage"]);
});

test("the handler attaches links from the validated base address, never the raw input", async () => {
  const handler = await read("supabase/functions/upl-upgrade/handler.ts");
  const index = await read("supabase/functions/upl-upgrade/index.ts");
  const helper = await read("shared/upgrade-images.js");
  const start = handler.indexOf("const payload = attachUpgradeImageLinks({");
  assert.ok(start > -1, "the handler wraps its response payload");
  const end = handler.indexOf("if (cacheKey)", start);
  const call = handler.slice(start, end);
  assert.match(call, /\}, \{ url: base \}\);/);
  assert.doesNotMatch(call, /rawUrl/, "the raw user string never reaches the helper");
  assert.match(handler, /const base = finalUrl \|\| target;/);
  assert.match(index, /function buildUpgradeImageLinks/);
  assert.match(index, /function attachUpgradeImageLinks/);
  assert.doesNotMatch(helper, /\bfetch\s*\(/, "the helper never fetches a picture");
  assert.match(helper, /service = "snap"/);
  assert.match(helper, /snap\.i2dev\.com\/v1\/screenshot\?url=\$\{encodeURIComponent\(url\)\}/);
  assert.match(helper, /image\.thum\.io\/get\/width\/\$\{PICTURE_WIDTH\}\/\$\{url\}/);
});

test("the result page still renders when the upgrade has no picture links", async () => {
  const html = await read("docs/result.html");
  const js = await read("docs/assets/js/result.js");
  const payload = {
    ok: true,
    html: "<!doctype html><html><body><h1>New page</h1></body></html>",
    beforeHtml: "<!doctype html><html><body><h1>Old page</h1></body></html>",
    scoreBefore: 62,
    scoreAfter: 91,
    changes: [],
  };
  const out = attachUpgradeImageLinks(payload, { url: "" });
  assert.equal("beforeImage" in out, false);
  assert.equal("afterImage" in out, false);
  assert.match(html, /data-upgrade-before-frame/);
  assert.match(html, /data-upgrade-frame/);
  const start = js.indexOf("function renderUpgrade(");
  const end = js.indexOf("\nfunction ", start + 10);
  const render = js.slice(start, end);
  assert.match(render, /els\.upgradeBeforeFrame\.srcdoc = data\.beforeHtml \|\| ""/);
  assert.match(render, /els\.upgradeAfterFrame\.srcdoc = data\.html/);
  assert.doesNotMatch(render, /beforeImage|afterImage/, "the result page never requires the new fields");
  assert.doesNotMatch(js, /beforeImage|afterImage/, "result JS stays inside its 72,909 gzip budget");
});
