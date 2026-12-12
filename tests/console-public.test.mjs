// Uplift — the two public reads behind the console: safe settings and the wall.
import test from "node:test";
import assert from "node:assert/strict";
import { handleConfig, normalizeSettings, SETTINGS_DEFAULTS, SETTINGS_ORIGINS } from "../shared/settings.js";
import { handleWall, WALL_ORIGINS } from "../shared/wall.js";

const ORIGIN = SETTINGS_ORIGINS[0];
const ENV = {
  get(name) {
    if (name === "SUPABASE_URL") return "https://db.test";
    if (name === "SUPABASE_SERVICE_ROLE_KEY") return "service-test";
    return "";
  },
};

function configRequest(headers = { origin: ORIGIN }) {
  return new Request("https://fn.test/functions/v1/upl-config", { headers });
}

function wallRequest(headers = { origin: WALL_ORIGINS[0] }) {
  return new Request("https://fn.test/functions/v1/upl-wall", { headers });
}

test("config returns only the four safe fields, with today's values as fallback", async () => {
  const response = await handleConfig(configRequest(), {
    env: ENV,
    fetch: async () => new Response(JSON.stringify([{
      price_line: "Real price.",
      free_site_limit: 14,
      daily_check_cap: 240,
      wall_headline: "Real wall.",
      secret: "never",
    }]), { status: 200 }),
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), ORIGIN);
  assert.match(response.headers.get("cache-control"), /max-age=15/);
  assert.deepEqual(await response.json(), {
    ok: true,
    priceLine: "Real price.",
    freeSiteLimit: 14,
    dailyCheckCap: 240,
    wallHeadline: "Real wall.",
  });

  const missing = await handleConfig(configRequest(), {
    env: ENV,
    fetch: async () => new Response("[]", { status: 200 }),
  });
  assert.deepEqual(await missing.json(), { ok: true, ...SETTINGS_DEFAULTS });
});

test("config clamps wild values and refuses other origins", async () => {
  assert.deepEqual(normalizeSettings({ free_site_limit: 999, daily_check_cap: -2 }), {
    priceLine: SETTINGS_DEFAULTS.priceLine,
    freeSiteLimit: 100,
    dailyCheckCap: 1,
    wallHeadline: SETTINGS_DEFAULTS.wallHeadline,
  });
  const response = await handleConfig(configRequest({ origin: "https://evil.example" }), { env: ENV });
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("access-control-allow-origin"), null);
  const options = await handleConfig(new Request("https://fn.test/functions/v1/upl-config", { method: "OPTIONS", headers: { origin: ORIGIN } }), { env: ENV });
  assert.equal(options.status, 204);
});

test("the wall only returns shown rows, newest first, with server counts", async () => {
  let table = "";
  const response = await handleWall(wallRequest(), {
    env: ENV,
    fetch: async (url) => {
      table = String(url);
      return new Response(JSON.stringify([
        {
          id: "11111111-1111-4111-8111-111111111111",
          host: "featured.example",
          title: "Featured",
          score_before: 50,
          score_after: 90,
          style: "brand",
          industry: "food",
          took_upgrade: true,
          featured: true,
          visits: 4,
          created_at: "2026-12-10T10:00:00.000Z",
          wall_image: "https://cdn.example/shop.jpg",
          reactions_nice: 2,
          reactions_wow: 1,
          reactions_same: 0,
          reactions_total: 3,
          public_html: "<html>private</html>",
          email: "private@example.com",
        },
        {
          id: "22222222-2222-4222-8222-222222222222",
          host: "normal.example",
          title: "Normal",
          score_before: 40,
          score_after: 82,
          style: "studio",
          industry: "",
          took_upgrade: true,
          featured: false,
          visits: 1,
          created_at: "2026-12-09T10:00:00.000Z",
          reactions_total: 0,
        },
      ]), { status: 200 });
    },
  });
  assert.match(table, /shown_on_wall=eq\.true/);
  assert.match(table, /order=created_at\.desc/);
  assert.match(table, /reactions_nice/);
  assert.match(table, /wall_image/);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = await response.json();
  assert.equal(body.sites[0].host, "featured.example");
  assert.equal(body.sites[0].featured, true);
  assert.equal(body.sites[0].industry, "food");
  assert.equal(body.sites[0].image, "https://cdn.example/shop.jpg");
  assert.deepEqual(body.sites[0].counts, { nice: 2, wow: 1, same: 0, total: 3 });
  assert.equal("public_html" in body.sites[0], false);
  assert.equal(JSON.stringify(body).includes("private@example.com"), false);
});

test("the wall needs its server key and refuses other origins", async () => {
  const noEnv = await handleWall(wallRequest(), { env: { get: () => "" } });
  assert.equal(noEnv.status, 500);
  const evil = await handleWall(wallRequest({ origin: "https://evil.example" }), { env: ENV });
  assert.equal(evil.status, 403);
  const bad = await handleWall(wallRequest(), {
    env: ENV,
    fetch: async () => new Response("no", { status: 503 }),
  });
  assert.equal(bad.status, 502);
});
