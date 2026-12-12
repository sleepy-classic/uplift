// Uplift — the small badge: three dot colours, the exact embed line, and 404.
import test from "node:test";
import assert from "node:assert/strict";
import { BADGE_HEIGHT, BADGE_WIDTH, badgeDot, badgePng } from "../shared/card.js";
import { badgeKey, handleBadge } from "../shared/card-server.js";
import { badgeAlt, badgeLine } from "../docs/assets/js/badge.js";

function be32(bytes, at) {
  return ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
}

function palette(bytes) {
  let at = 8;
  while (at < bytes.length) {
    const length = be32(bytes, at);
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    if (type === "PLTE") return Array.from(bytes.subarray(at + 8, at + 8 + length));
    at += 12 + length;
  }
  return [];
}

test("the badge is 220x64 and has four colours", () => {
  const png = badgePng(91);
  assert.ok(png instanceof Uint8Array);
  assert.deepEqual(Array.from(png.subarray(0, 8)), [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(be32(png, 16), BADGE_WIDTH);
  assert.equal(be32(png, 20), BADGE_HEIGHT);
  assert.equal(palette(png).length, 12);
});

test("the dot is green, amber or red from the score", () => {
  assert.equal(badgeDot(91), "green");
  assert.equal(badgeDot(80), "green");
  assert.equal(badgeDot(79), "amber");
  assert.equal(badgeDot(50), "amber");
  assert.equal(badgeDot(49), "red");
  assert.equal(badgeDot(0), "red");
  assert.equal(palette(badgePng(91)).slice(9, 12).join(","), "158,207,174");
  assert.equal(palette(badgePng(71)).slice(9, 12).join(","), "220,178,110");
  assert.equal(palette(badgePng(41)).slice(9, 12).join(","), "231,142,120");
});

test("the alt text names the real score", () => {
  assert.equal(badgeAlt(91), "Checked by Uplift — score 91 out of 100");
  assert.equal(badgeAlt(0), "Checked by Uplift — score 0 out of 100");
  assert.equal(badgeAlt(null), "");
});

test("the copied line points at the public result page and the badge", () => {
  const line = badgeLine({
    origin: "https://uplift.test",
    resultUrl: "https://www.baeckerei-sommer.de/",
    host: "baeckerei-sommer.de",
    score: 91,
  });
  assert.equal(
    line,
    '<a href="https://uplift.test/result#u=https%3A%2F%2Fwww.baeckerei-sommer.de%2F" target="_blank" rel="noopener"><img src="https://uplift.test/badge?host=baeckerei-sommer.de&amp;v=1" width="220" height="64" alt="Checked by Uplift — score 91 out of 100"></a>',
  );
  assert.equal(line.includes("/owner"), false);
  assert.equal(line.includes("@"), false);
  assert.equal(line.includes("key="), false);
});

test("a site with no check on record gets a plain 404", async () => {
  const fetchImpl = async (url) => {
    const target = String(url);
    if (target.includes("/upl_sites?") || target.includes("/upl_events?")) return new Response("[]", { status: 200 });
    return new Response("{}", { status: 200 });
  };
  const response = await handleBadge(new Request("https://example.test/badge?host=missing.example"), {
    env: { SUPABASE_URL: "https://example.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "service" },
    fetch: fetchImpl,
  });
  assert.equal(response.status, 404);
  assert.match(response.headers.get("content-type"), /text\/plain/);
});

test("the badge route reads the last score, renders and keeps the image", async () => {
  const writes = [];
  const fetchImpl = async (url, options = {}) => {
    const target = String(url);
    if (target.includes("/upl_sites?")) {
      return new Response(JSON.stringify([{ score_before: 58, score_after: 91, created_at: "2026-12-10T09:00:00Z" }]), { status: 200 });
    }
    if (target.includes("/upl_cards?") && (!options.method || options.method === "GET")) return new Response("[]", { status: 200 });
    if (target.includes("/upl_cards") && options.method === "POST") {
      writes.push(JSON.parse(options.body));
      return new Response(null, { status: 201 });
    }
    return new Response("{}", { status: 200 });
  };
  const response = await handleBadge(new Request("https://example.test/badge?host=baeckerei-sommer.de&v=1"), {
    env: { SUPABASE_URL: "https://example.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "service" },
    fetch: fetchImpl,
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/png");
  assert.match(response.headers.get("cache-control"), /max-age=300/);
  const bytes = new Uint8Array(await response.arrayBuffer());
  assert.equal(be32(bytes, 16), BADGE_WIDTH);
  assert.equal(be32(bytes, 20), BADGE_HEIGHT);
  assert.equal(writes.length, 1);
  assert.match(writes[0].key, /^badge\|v1\|baeckerei-sommer\.de\|91$/);
  assert.equal(writes[0].host, "baeckerei-sommer.de");
});

test("the badge key changes with the score and the version", () => {
  assert.notEqual(badgeKey("site.de", 91, "1"), badgeKey("site.de", 92, "1"));
  assert.notEqual(badgeKey("site.de", 91, "1"), badgeKey("site.de", 91, "2"));
});

test("HEAD gives the same status without a body", async () => {
  const fetchImpl = async (url) => {
    if (String(url).includes("/upl_sites?")) return new Response(JSON.stringify([{ score_before: 74 }]), { status: 200 });
    return new Response("[]", { status: 200 });
  };
  const response = await handleBadge(new Request("https://example.test/badge?host=before.de", { method: "HEAD" }), {
    env: { SUPABASE_URL: "https://example.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "service" },
    fetch: fetchImpl,
  });
  assert.equal(response.status, 200);
  assert.equal((await response.arrayBuffer()).byteLength, 0);
});
