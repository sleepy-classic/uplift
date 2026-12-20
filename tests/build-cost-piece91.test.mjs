// Uplift — piece 91: know what each build costs from the model's own usage.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { handleBuild, GEMINI_PRICE_TABLE, geminiCostCents, geminiUsage } from "../shared/build.js";

const BRIEF = "Bakery in Leipzig. Bread costs 5 EUR.";
const BAD = { headline: "Bakery in Berlin", lede: "Fresh bread every morning." };
const GOOD = { headline: "Bakery in Leipzig", lede: "Fresh bread costs 5 EUR at our bakery in Leipzig." };
const KEY = "test-secret-key";

function backend() {
  const store = { rows: [], waitlist: [] };
  let sequence = 0;
  const json = (payload, status = 200) => new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
  const fetchImpl = async (url, init = {}) => {
    const target = new URL(url);
    const method = (init.method || "GET").toUpperCase();
    const body = init.body ? JSON.parse(init.body) : null;
    if (target.pathname.endsWith("/auth/v1/user")) return json({ id: "owner-1" });
    if (target.pathname.endsWith("/rest/v1/upl_waitlist")) return new Response("", { status: 200 });
    if (target.pathname.endsWith("/rest/v1/upl_builds")) {
      if (method === "POST") {
        sequence += 1;
        const row = { id: `build-${sequence}`, created_at: new Date().toISOString(), ...body };
        store.rows.push(row);
        return json([row], 201);
      }
      if (method === "DELETE") return new Response("", { status: 200 });
      return json(store.rows);
    }
    return new Response("not found", { status: 404 });
  };
  return { store, fetchImpl };
}

function geminiReply(copy, usageMetadata = { promptTokenCount: 8000, candidatesTokenCount: 800, thoughtsTokenCount: 200, totalTokenCount: 9000 }) {
  return new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: JSON.stringify(copy) }] } }],
    usageMetadata,
  }), { status: 200, headers: { "content-type": "application/json" } });
}

function buildRequest(body = {}) {
  return new Request("https://project.test/functions/v1/upl-build?action=build", {
    method: "POST",
    headers: { origin: "https://uplift-nro00c.freebuff.site", "x-forwarded-for": "203.0.113.9", "content-type": "application/json" },
    body: JSON.stringify({ brief: BRIEF, style: "brand", language: "en", ...body }),
  });
}

test("the price table carries its checked date and the January change comment", async () => {
  assert.equal(GEMINI_PRICE_TABLE.checkedOn, "2026-12-20");
  assert.equal(GEMINI_PRICE_TABLE.tier, "paid");
  assert.equal(GEMINI_PRICE_TABLE.models["gemini-3.8-flash"].inputPerMillion, 0.75);
  assert.equal(GEMINI_PRICE_TABLE.models["gemini-3.8-flash"].outputPerMillion, 3.75);
  const source = await readFile("shared/build.js", "utf8");
  assert.match(source, /checked on 2026-12-20/);
  assert.match(source, /3\.8 Flash doubles[\s\S]{0,20}?on 1 Jan 2027/);
  assert.match(source, /input \$0\.75 -> \$1\.50/);
  assert.match(source, /output \$3\.75 -> \$7\.50/);
});

test("cost arithmetic uses the response usage fixture in cents", () => {
  const usage = geminiUsage({
    usageMetadata: { promptTokenCount: 8000, candidatesTokenCount: 800, thoughtsTokenCount: 200, totalTokenCount: 9000 },
  });
  assert.deepEqual(usage, { inputTokens: 8000, outputTokens: 1000 });
  assert.ok(Math.abs(geminiCostCents("gemini-3.8-flash", usage.inputTokens, usage.outputTokens) - 0.975) < 1e-9);
  assert.ok(Math.abs(geminiCostCents("gemini-3.5-flash-lite", usage.inputTokens, usage.outputTokens) - 0.49) < 1e-9);
  assert.equal(geminiCostCents("unknown-model", 8000, 1000), 0);
  assert.deepEqual(geminiUsage({ usageMetadata: { promptTokenCount: 10, totalTokenCount: 30 } }), { inputTokens: 10, outputTokens: 20 });
});

test("one build with no repair logs one cost line with no brief or key", async () => {
  const db = backend();
  const logs = [];
  const fetchImpl = async (url, init = {}) => {
    if (String(url).includes("generativelanguage.googleapis.com")) return geminiReply(GOOD);
    return db.fetchImpl(url, init);
  };
  const response = await handleBuild(buildRequest({ brief: BRIEF }), {
    env: { SUPABASE_URL: "https://project.test", SUPABASE_SERVICE_ROLE_KEY: "service", SUPABASE_ANON_KEY: "anon", GEMINI_API_KEY: KEY },
    fetch: fetchImpl,
    logger: (...parts) => logs.push(parts.join(" ")),
  });
  assert.equal(response.status, 200);
  const costLogs = logs.filter((line) => line.startsWith("upl-build: cost "));
  assert.equal(costLogs.length, 1, "one cost line per build");
  assert.match(costLogs[0], /^upl-build: cost model=gemini-3\.5-flash-lite inputTokens=8000 outputTokens=1000 costCents=0\.4900 repair=none$/);
  assert.doesNotMatch(costLogs[0], /Leipzig|Bread|brief|test-secret-key/i, "no brief text or key in the log");
});

test("one build with a repair adds both calls' tokens and says the repair ran", async () => {
  const db = backend();
  const logs = [];
  let calls = 0;
  const fetchImpl = async (url, init = {}) => {
    if (String(url).includes("generativelanguage.googleapis.com")) {
      calls += 1;
      return geminiReply(calls === 1 ? BAD : GOOD);
    }
    return db.fetchImpl(url, init);
  };
  const response = await handleBuild(buildRequest({ brief: BRIEF }), {
    env: {
      SUPABASE_URL: "https://project.test",
      SUPABASE_SERVICE_ROLE_KEY: "service",
      SUPABASE_ANON_KEY: "anon",
      GEMINI_API_KEY: KEY,
      GEMINI_MODEL: "gemini-3.8-flash",
    },
    fetch: fetchImpl,
    logger: (...parts) => logs.push(parts.join(" ")),
  });
  assert.equal(response.status, 200);
  assert.equal(calls, 2, "the build made one copy call and one repair call");
  const costLogs = logs.filter((line) => line.startsWith("upl-build: cost "));
  assert.equal(costLogs.length, 1, "one cost line per build");
  assert.match(costLogs[0], /^upl-build: cost model=gemini-3\.8-flash inputTokens=16000 outputTokens=2000 costCents=1\.9500 repair=ran$/);
  assert.doesNotMatch(costLogs[0], /Leipzig|Berlin|Bread|brief|test-secret-key/i, "no brief text or key in the log");
});
