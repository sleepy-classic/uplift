// Uplift — before/after picture links on the build response.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { handleBuild } from "../shared/build.js";
import { PICTURE_WIDTH, UPLIFT_SITE_ORIGIN } from "../shared/upgrade-images.js";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => readFile(path.join(root, file), "utf8");
const THUM = `https://image.thum.io/get/width/${PICTURE_WIDTH}/`;
const SNAP = (target) => `https://snap.i2dev.com/v1/screenshot?url=${encodeURIComponent(target)}`;
const SHOP = "https://www.bakery-sommer.de/";
const PREVIEW = `${UPLIFT_SITE_ORIGIN}/upgrade/bakery-sommer.de`;
const BRIEF = "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders";
const ENV = { SUPABASE_URL: "https://project.test", SUPABASE_SERVICE_ROLE_KEY: "service", SUPABASE_ANON_KEY: "anon" };

function backend() {
  const rows = [];
  let sequence = 0;
  const response = (payload, status = 200, headers = {}) => new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
  const fetch = async (url, init = {}) => {
    const target = new URL(url);
    const method = (init.method || "GET").toUpperCase();
    const body = init.body ? JSON.parse(init.body) : null;
    if (target.pathname.endsWith("/auth/v1/user")) return response({ id: "owner-1" });
    if (target.pathname.endsWith("/rest/v1/upl_settings")) return response([{ free_site_limit: 1 }]);
    if (target.pathname.endsWith("/rest/v1/upl_waitlist")) return new Response("", { status: 200 });
    if (target.pathname.endsWith("/rest/v1/upl_builds")) {
      if (method === "POST") {
        sequence += 1;
        const row = { id: `build-${sequence}`, created_at: new Date().toISOString(), ...body };
        rows.push(row);
        return response([row], 201);
      }
      if (method === "DELETE") return new Response("", { status: 200 });
      let result = [...rows];
      const owner = target.searchParams.get("owner_id")?.replace("eq.", "");
      const key = target.searchParams.get("build_key")?.replace("eq.", "");
      if (owner) result = result.filter((row) => row.owner_id === owner);
      if (key) result = result.filter((row) => row.build_key === key);
      return response(result);
    }
    return new Response("not found", { status: 404 });
  };
  return { rows, fetch };
}

function request(body) {
  return new Request("https://project.test/functions/v1/upl-build?action=build", {
    method: "POST",
    headers: {
      origin: "https://uplift-nro00c.freebuff.site",
      "x-forwarded-for": "203.0.113.7",
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

async function build(body) {
  const db = backend();
  const response = await handleBuild(request({ brief: BRIEF, style: "brand", language: "en", ...body }), { env: ENV, fetch: db.fetch });
  return { response, payload: await response.json(), db };
}

test("a build with a valid address gets both snap.i2dev.com links", async () => {
  const { response, payload, db } = await build({ url: SHOP });
  assert.equal(response.status, 200);
  assert.equal(payload.ok, true);
  assert.equal(payload.build.score, 100);
  assert.equal(payload.beforeImage, SNAP(SHOP));
  assert.equal(payload.afterImage, SNAP(PREVIEW));
  assert.equal(db.rows.length, 1);
});

test("a build without an address or with a private or bad address gets no picture fields", async () => {
  const baseline = await build({});
  assert.equal(baseline.response.status, 200);
  assert.equal("beforeImage" in baseline.payload, false);
  assert.equal("afterImage" in baseline.payload, false);
  const baselineKeys = Object.keys(baseline.payload).sort();
  for (const url of [
    "",
    "http://localhost:3000/",
    "http://127.0.0.1/",
    "https://10.0.0.5/",
    "http://169.254.169.254/latest/meta-data",
    "http://printer.local/",
    "ftp://bakery-sommer.de/",
    "javascript:alert(1)",
    "not a url",
  ]) {
    const { response, payload } = await build({ url });
    assert.equal(response.status, 200, url);
    assert.equal("beforeImage" in payload, false, url);
    assert.equal("afterImage" in payload, false, url);
    assert.deepEqual(Object.keys(payload).sort(), baselineKeys, url);
    assert.equal(payload.build.score, 100, url);
  }
});

test("a failed build gets no picture fields", async () => {
  const { response, payload } = await build({ brief: "short", url: SHOP });
  assert.equal(response.status, 400);
  assert.equal(payload.ok, false);
  assert.equal("beforeImage" in payload, false);
  assert.equal("afterImage" in payload, false);
});

test("the build attaches links from the validated address, never raw input, and never fetches", async () => {
  const source = await read("shared/build.js");
  const index = await read("supabase/functions/upl-build/index.ts");
  const helper = await read("shared/upgrade-images.js");
  const start = source.indexOf("const address = typeof body.url");
  assert.ok(start > -1, "the builder reads the optional address");
  const end = source.indexOf("\n}", start);
  const call = source.slice(start, end);
  assert.match(call, /validateTargetUrl\(address\)/);
  assert.match(call, /attachUpgradeImageLinks\(payload, \{ url: checked\.url \}\)/);
  assert.match(helper, /service = "snap"/);
  assert.match(index, /function validateTargetUrl/);
  assert.match(index, /function buildUpgradeImageLinks/);
  assert.match(index, /function attachUpgradeImageLinks/);
  assert.doesNotMatch(helper, /\bfetch\s*\(/, "the helper never fetches a picture");
});
