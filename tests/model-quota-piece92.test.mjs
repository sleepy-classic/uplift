// Uplift — piece 92: a free-tier quota error must show up in the build log.
import test from "node:test";
import assert from "node:assert/strict";
import { handleBuild, freeTierQuotaWarning } from "../shared/build.js";

const BRIEF = "Bakery in Leipzig. Bread costs 5 EUR.";
const KEY = "test-secret-key";

function backend() {
  const store = { rows: [] };
  let sequence = 0;
  const json = (payload, status = 200) => new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });
  const fetchImpl = async (url, init = {}) => {
    const target = new URL(url);
    const method = (init.method || "GET").toUpperCase();
    if (target.pathname.endsWith("/auth/v1/user")) return json({ id: "owner-1" });
    if (target.pathname.endsWith("/rest/v1/upl_waitlist")) return new Response("", { status: 200 });
    if (target.pathname.endsWith("/rest/v1/upl_builds")) {
      if (method === "POST") {
        sequence += 1;
        const row = { id: `build-${sequence}`, created_at: new Date().toISOString(), ...JSON.parse(init.body) };
        store.rows.push(row);
        return json([row], 201);
      }
      if (method === "DELETE") return new Response("", { status: 200 });
      return json(store.rows);
    }
    return new Response("not found", { status: 404 });
  };
  return fetchImpl;
}

function request() {
  return new Request("https://project.test/functions/v1/upl-build?action=build", {
    method: "POST",
    headers: { origin: "https://uplift-nro00c.freebuff.site", "x-forwarded-for": "203.0.113.11", "content-type": "application/json" },
    body: JSON.stringify({ brief: BRIEF, style: "brand", language: "en" }),
  });
}

const freeTierError = {
  error: {
    code: 429,
    message: "You exceeded your current quota, please check your plan and billing details.",
    status: "RESOURCE_EXHAUSTED",
    details: [{
      "@type": "type.googleapis.com/google.rpc.QuotaFailure",
      violations: [{
        quotaMetric: "generativelanguage.googleapis.com/generate_content_free_tier_requests",
        quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier",
      }],
    }],
  },
};

const paidQuotaError = {
  error: {
    code: 429,
    message: "You exceeded your current quota, please check your plan and billing details.",
    status: "RESOURCE_EXHAUSTED",
    details: [{
      "@type": "type.googleapis.com/google.rpc.QuotaFailure",
      violations: [{
        quotaMetric: "generativelanguage.googleapis.com/generate_content_requests",
        quotaId: "GenerateRequestsPerMinutePerProjectPerModel",
      }],
    }],
  },
};

test("only a quota error that explicitly names a free-tier limit is detected", () => {
  assert.equal(freeTierQuotaWarning(429, JSON.stringify(freeTierError)), "GenerateRequestsPerDayPerProjectPerModel-FreeTier");
  assert.equal(freeTierQuotaWarning(429, JSON.stringify(paidQuotaError)), "", "a paid rate limit is not a free-tier warning");
  assert.equal(freeTierQuotaWarning(429, JSON.stringify({ error: { status: "RESOURCE_EXHAUSTED", message: "Quota exceeded" } })), "", "a generic quota error is not guessed as free-tier");
  assert.equal(freeTierQuotaWarning(400, JSON.stringify(freeTierError)), "", "a non-quota status is not guessed as free-tier");
  assert.equal(freeTierQuotaWarning(429, "not json free tier"), "", "an unstructured body is not guessed as free-tier");
});

test("a free-tier quota error logs a warning with model and no brief or key", async () => {
  const logs = [];
  const fetchImpl = async (url, init = {}) => {
    if (String(url).includes("generativelanguage.googleapis.com")) {
      return new Response(JSON.stringify(freeTierError), { status: 429, headers: { "content-type": "application/json" } });
    }
    return backend()(url, init);
  };
  const response = await handleBuild(request(), {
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
  assert.equal(response.status, 502);
  const warnings = logs.filter((line) => line.includes("warning free-tier quota error"));
  assert.equal(warnings.length, 1, "one warning line for the free-tier quota error");
  assert.match(warnings[0], /^upl-build: warning free-tier quota error model=gemini-3\.8-flash status=429 quota=GenerateRequestsPerDayPerProjectPerModel-FreeTier check GEMINI_API_KEY billing and update the privacy page first$/);
  assert.doesNotMatch(warnings[0], /Leipzig|Bread|brief|test-secret-key/i, "no brief text or key in the warning");
});

test("a paid quota error does not log a free-tier warning", async () => {
  const logs = [];
  const fetchImpl = async (url, init = {}) => {
    if (String(url).includes("generativelanguage.googleapis.com")) {
      return new Response(JSON.stringify(paidQuotaError), { status: 429, headers: { "content-type": "application/json" } });
    }
    return backend()(url, init);
  };
  const response = await handleBuild(request(), {
    env: {
      SUPABASE_URL: "https://project.test",
      SUPABASE_SERVICE_ROLE_KEY: "service",
      SUPABASE_ANON_KEY: "anon",
      GEMINI_API_KEY: KEY,
    },
    fetch: fetchImpl,
    logger: (...parts) => logs.push(parts.join(" ")),
  });
  assert.equal(response.status, 502);
  assert.equal(logs.filter((line) => line.includes("warning free-tier quota error")).length, 0);
});
