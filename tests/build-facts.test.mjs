// Uplift — the fact guard on a generated build.
// A build must keep every brief fact. One bad city or address or a broken
// "no" item gets one repair; a missing price is only recorded as a warning.
import test from "node:test";
import assert from "node:assert/strict";
import { handleBuild } from "../shared/build.js";
import { buildFactRepairInstruction, buildFactNeedsRepair, buildFactReport } from "../shared/build-facts.js";
import { checkFacts } from "../shared/facts-check.js";
import { extractFacts } from "../shared/facts.js";

const ENV = {
  SUPABASE_URL: "https://project.test",
  SUPABASE_SERVICE_ROLE_KEY: "service",
  SUPABASE_ANON_KEY: "anon",
  GEMINI_API_KEY: "test-key",
};
const BRIEF = "Bakery in Leipzig. Bread costs 5 EUR.";
const BAD = { headline: "Bakery in Berlin", lede: "Fresh bread every morning." };
const GOOD = { headline: "Bakery in Leipzig", lede: "Fresh bread costs 5 EUR at our bakery in Leipzig." };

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

function geminiReply(copy) {
  return new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: JSON.stringify(copy) }] } }],
  }), { status: 200, headers: { "content-type": "application/json" } });
}

function buildRequest(body = {}) {
  return new Request("https://project.test/functions/v1/upl-build?action=build", {
    method: "POST",
    headers: { origin: "https://uplift-nro00c.freebuff.site", "x-forwarded-for": "203.0.113.9", "content-type": "application/json" },
    body: JSON.stringify({ brief: BRIEF, style: "brand", language: "en", ...body }),
  });
}

test("a fixture build repairs one invented city and keeps the brief price, then stores an all-kept report", async () => {
  const db = backend();
  const calls = [];
  const logs = [];
  let index = 0;
  const fetchImpl = async (url, init = {}) => {
    if (String(url).includes("generativelanguage.googleapis.com")) {
      calls.push(JSON.parse(init.body || "{}"));
      const reply = index === 0 ? BAD : GOOD;
      index += 1;
      return geminiReply(reply);
    }
    return db.fetchImpl(url, init);
  };
  const response = await handleBuild(buildRequest({ brief: BRIEF }), {
    env: ENV,
    fetch: fetchImpl,
    logger: (...parts) => logs.push(parts.join(" ")),
  });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(calls.length, 2, "the build makes exactly one repair call");

  const repairText = calls[1].contents[0].parts[0].text;
  assert.doesNotMatch(repairText, /Missing price/);
  assert.match(repairText, /Invented city: "Berlin"/);
  assert.match(repairText, /Fix exactly these problems/);

  const row = db.store.rows[0];
  assert.ok(row.facts, "the result record stores the fact report");
  assert.equal(row.facts.total, 2);
  assert.equal(row.facts.problemsBefore, 1);
  assert.equal(row.facts.problemsAfter, 0);
  assert.equal(row.facts.repair, "ran");
  assert.equal(row.facts.repairRan, true);
  assert.equal(row.facts.repaired, true);
  assert.equal(row.facts.allKept, true);
  assert.equal(row.facts.results.length, 2);
  assert.ok(row.facts.results.every((item) => item.status === "kept"), "every stored fact is kept");
  assert.deepEqual(row.facts.invented, []);
  assert.deepEqual(payload.build.facts, row.facts);
  assert.match(payload.build.files["index.html"], /Bakery in Leipzig/);
  assert.match(payload.build.files["index.html"], /Bread costs 5 EUR|Bread 5 EUR/);
  assert.doesNotMatch(payload.build.files["index.html"], /Berlin/);

  const factLogs = logs.filter((line) => line.includes("upl-build: facts"));
  assert.equal(factLogs.length, 1, "one fact log line per build");
  assert.match(factLogs[0], /count=2/);
  assert.match(factLogs[0], /problemsBefore=1/);
  assert.match(factLogs[0], /problemsAfter=0/);
  assert.match(factLogs[0], /repair=ran/);
  assert.doesNotMatch(factLogs[0], /Leipzig|Bread|Berlin|test-key/i, "the log carries no customer text or key");
});

test("the new home shape keeps a brief price, so the guard records no repair", async () => {
  const db = backend();
  let calls = 0;
  const fetchImpl = async (url, init = {}) => {
    if (String(url).includes("generativelanguage.googleapis.com")) {
      calls += 1;
      return geminiReply({ headline: "Bakery in Leipzig", lede: "Fresh bread every morning." });
    }
    return db.fetchImpl(url, init);
  };
  const response = await handleBuild(buildRequest({ brief: BRIEF }), { env: ENV, fetch: fetchImpl });
  assert.equal(response.status, 200);
  assert.equal(calls, 1, "kept facts do not trigger a repair call");
  const row = db.store.rows[0];
  assert.equal(row.facts.repair, "none");
  assert.equal(row.facts.repairRan, false);
  assert.equal(row.facts.problemsBefore, 0);
  assert.equal(row.facts.problemsAfter, 0);
  assert.equal(row.facts.allKept, true);
  assert.equal(row.facts.results.find((item) => item.kind === "price").status, "kept");
  const payload = await response.json();
  assert.match(payload.build.files["index.html"], /Bread costs 5 EUR|Bread 5 EUR/);
});

test("a dropped price alone is a recorded warning and never starts a repair", () => {
  const facts = extractFacts(BRIEF);
  const results = checkFacts(facts, "Bakery in Leipzig.");
  const report = buildFactReport(facts, results);
  assert.equal(report.results.find((item) => item.kind === "price").status, "missing");
  assert.equal(buildFactNeedsRepair(report), false);
  assert.match(buildFactRepairInstruction(report), /Missing price: "Bread 5 EUR"/);
});

test("a brief with no facts skips the check and records no report", async () => {
  const db = backend();
  let calls = 0;
  const logs = [];
  const fetchImpl = async (url, init = {}) => {
    if (String(url).includes("generativelanguage.googleapis.com")) {
      calls += 1;
      return geminiReply({ headline: "Friendly barber shop", lede: "A warm welcome and a careful haircut for every visitor in town." });
    }
    return db.fetchImpl(url, init);
  };
  const response = await handleBuild(buildRequest({ brief: "A friendly barber shop with a warm welcome." }), {
    env: ENV,
    fetch: fetchImpl,
    logger: (...parts) => logs.push(parts.join(" ")),
  });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(calls, 1);
  assert.equal(db.store.rows[0].facts, undefined, "no facts means no stored report");
  assert.equal(payload.build.facts, undefined);
  const factLogs = logs.filter((line) => line.includes("upl-build: facts"));
  assert.equal(factLogs.length, 1, "one fact log line per build, even with zero facts");
  assert.match(factLogs[0], /count=0 problemsBefore=0 problemsAfter=0 repair=none/);
  assert.doesNotMatch(factLogs[0], /barber|welcome|test-key/i);
});

test("one repair only: a still-wrong reply is delivered with its remaining problems recorded", async () => {
  const db = backend();
  let calls = 0;
  const fetchImpl = async (url, init = {}) => {
    if (String(url).includes("generativelanguage.googleapis.com")) {
      calls += 1;
      return geminiReply(BAD);
    }
    return db.fetchImpl(url, init);
  };
  const response = await handleBuild(buildRequest({ brief: BRIEF }), { env: ENV, fetch: fetchImpl });
  assert.equal(response.status, 200, "the page is still delivered");
  assert.equal(calls, 2, "there is no second repair attempt");
  const report = db.store.rows[0].facts;
  assert.equal(report.repair, "ran");
  assert.equal(report.repairRan, true);
  assert.equal(report.problemsBefore, 1);
  assert.equal(report.problemsAfter, 1);
  assert.equal(report.allKept, false);
  assert.equal(report.results.find((item) => item.kind === "price").status, "kept");
  assert.ok(report.invented.some((item) => item.kind === "city" && item.text === "Berlin"));
});

test("a build near its time limit skips the repair and records it as skipped", async () => {
  const db = backend();
  let calls = 0;
  let now = 0;
  const fetchImpl = async (url, init = {}) => {
    if (String(url).includes("generativelanguage.googleapis.com")) {
      calls += 1;
      now = 130_000;
      return geminiReply(BAD);
    }
    return db.fetchImpl(url, init);
  };
  const response = await handleBuild(buildRequest({ brief: BRIEF }), {
    env: ENV,
    fetch: fetchImpl,
    now: () => now,
    timeBudgetMs: 140_000,
  });
  assert.equal(response.status, 200);
  assert.equal(calls, 1, "the repair call is skipped when less than 25 seconds remain");
  const report = db.store.rows[0].facts;
  assert.equal(report.repair, "skipped");
  assert.equal(report.repairSkipped, true);
  assert.equal(report.repairRan, false);
  assert.equal(report.problemsAfter, 1);
});

test("a broken do-not item needs repair and the instruction names it", () => {
  const facts = extractFacts("Barber in Berlin, haircut 25 EUR, no booking.");
  const results = checkFacts(facts, "Barber in Berlin. Haircut 25 EUR. Book now!");
  const report = buildFactReport(facts, results);
  assert.equal(buildFactNeedsRepair(report), true);
  const text = buildFactRepairInstruction(report);
  assert.match(text, /Broken do-not item: "no booking"/);
  assert.match(text, /Book/);
});
