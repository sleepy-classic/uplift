// Uplift — the owner console API. No network, no real key, no raw IP.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  handleOwner,
  normalizeCopy,
  normalizeOwnerKey,
  nextGuard,
} from "../shared/owner.js";
import { mergeDemoCopy } from "../docs/demos/copy.js";

const root = process.cwd();
const ENV = {
  OWNER_KEY: "the-right-key",
  SUPABASE_URL: "https://project.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-role",
};
const IP = "203.0.113.7";
const SITE_ID = "11111111-1111-4111-8111-111111111111";
const NOW = Date.parse("2026-12-10T12:00:00.000Z");

const STATS = {
  visitors: { today: 4, week: 19, total: 88 },
  checks: { today: 2, total: 31 },
  upgrades: { today: 1, total: 8 },
  shares: 3,
  downloads: 2,
  waitlist: 5,
  avgScoreBefore: 54,
  avgScoreAfter: 87,
  sites: [],
  updatedAt: "2026-12-10T12:00:00.000Z",
};

function makeBackend() {
  const store = {
    guard: null,
    sites: [
      {
        id: SITE_ID,
        host: "shop.example",
        title: "Shop",
        score_before: 54,
        score_after: 87,
        style: "brand",
        industry: "food",
        shown_on_wall: true,
        featured: false,
        took_upgrade: true,
        visits: 3,
        share_id: "abc123def4",
        slug: "shop-live",
        created_at: "2026-12-09T10:00:00.000Z",
        public_html: "<html>private</html>",
      },
    ],
    waitlist: [
      { email: "a@shop.de", host: "shop.example", source: "result", created_at: "2026-12-09T10:00:00.000Z", contacted_at: null },
      { email: "b@shop.de", host: null, source: "landing", created_at: "2026-12-08T10:00:00.000Z", contacted_at: "2026-12-09T09:00:00.000Z" },
    ],
    events: [
      {
        id: "evt-1",
        kind: "upgrade_shown",
        host: "shop.example",
        created_at: "2026-12-10T11:00:00.000Z",
        score_before: 54,
        score_after: 87,
        style: "brand",
        took_upgrade: true,
      },
    ],
    settings: {
      price_line: "Free to look. 29 € to keep the code.",
      free_site_limit: 10,
      daily_check_cap: 600,
      wall_headline: "Real shops. Better pages.",
    },
    demo: { sommer: { de: { name: "Bäckerei Sommer" } } },
    links: [
      { discord_id: "discord-ada", discord_name: "Ada", created_at: "2026-12-10T09:00:00.000Z" },
      { discord_id: "discord-ben", discord_name: "Ben", created_at: "2026-12-09T09:00:00.000Z" },
    ],
    patches: [],
    published: [
      { slug: "shop-live", host: "shop.example", live: true, build_version: 2, title: "Shop", views: 9, owner_id: null, created_at: "2026-12-10T10:00:00.000Z", updated_at: "2026-12-10T10:00:00.000Z" },
      { slug: "old-live", host: "old.example", live: true, build_version: 1, title: "Old", views: 2, owner_id: null, created_at: "2026-11-20T10:00:00.000Z", updated_at: "2026-11-20T10:00:00.000Z" },
    ],
    profiles: [
      { created_at: "2026-12-09T10:00:00.000Z" },
      { created_at: "2026-12-08T10:00:00.000Z" },
      { created_at: "2026-11-25T10:00:00.000Z" },
    ],
    free: [
      { used_at: "2026-12-09T10:00:00.000Z" },
      { used_at: "2026-11-20T10:00:00.000Z" },
    ],
  };

  const json = (payload, status = 200, headers = {}) =>
    new Response(JSON.stringify(payload), {
      status,
      headers: { "content-type": "application/json", ...headers },
    });

  const fetch = async (url, init = {}) => {
    const target = new URL(url);
    const method = (init.method || "GET").toUpperCase();
    const body = init.body ? JSON.parse(init.body) : null;

    if (target.pathname.endsWith("/functions/v1/upl-stats")) return json(STATS);
    if (target.pathname.endsWith("/rpc/upl_owner_series")) {
      return json({
        checks: [{ date: "2026-12-10", count: 2 }],
        upgrades: [{ date: "2026-12-10", count: 1 }],
      });
    }
    if (target.pathname.endsWith("/upl_owner_guard")) {
      if (method === "POST") {
        store.guard = body;
        return new Response("", { status: 201 });
      }
      if (method === "DELETE") {
        store.guard = null;
        return new Response("", { status: 204 });
      }
      return json(store.guard ? [store.guard] : []);
    }
    if (target.pathname.endsWith("/upl_demo_copy")) {
      const demo = (target.searchParams.get("demo") || "").replace("eq.", "");
      const row = store.demo[demo]
        ? [{ copy: store.demo[demo], updated_at: "2026-12-10T12:00:00.000Z" }]
        : [];
      return json(row);
    }
    if (target.pathname.endsWith("/upl_settings")) {
      if (method === "POST") {
        store.settings = { ...body };
        return json([{ ...body }], 201);
      }
      return json([store.settings]);
    }
    if (target.pathname.endsWith("/upl_sites")) {
      if (method === "PATCH") {
        const id = target.searchParams.get("id")?.replace("eq.", "");
        const row = store.sites.find((site) => site.id === id);
        if (!row) return json([]);
        store.patches.push({ id, patch: body });
        Object.assign(row, body);
        return json([row]);
      }
      if (method === "DELETE") {
        const id = target.searchParams.get("id")?.replace("eq.", "");
        store.sites = store.sites.filter((site) => site.id !== id);
        return new Response(null, { status: 204 });
      }
      return json(store.sites);
    }
    if (target.pathname.endsWith("/upl_waitlist")) {
      if (method === "PATCH") {
        const email = target.searchParams.get("email")?.replace("eq.", "");
        const row = store.waitlist.find((entry) => entry.email === email);
        if (row) row.contacted_at = body?.contacted_at ?? null;
        return new Response(null, { status: 204 });
      }
      const total = store.waitlist.length;
      return json(store.waitlist, 200, { "content-range": `0-${Math.max(0, total - 1)}/${total}` });
    }
    if (target.pathname.endsWith("/upl_links")) {
      if (method === "DELETE") {
        const id = target.searchParams.get("discord_id")?.replace("eq.", "");
        store.links = store.links.filter((link) => link.discord_id !== id);
        return new Response(null, { status: 204 });
      }
      return json(store.links);
    }
    if (target.pathname.endsWith("/upl_events")) return json(store.events);
    if (target.pathname.endsWith("/upl_published")) return json(store.published);
    if (target.pathname.endsWith("/upl_profiles")) return json(store.profiles);
    if (target.pathname.endsWith("/upl_free_sites")) return json(store.free);
    if (target.pathname.endsWith("/upl_best_week")) return json(store.bestWeek || []);
    return new Response("not found", { status: 404 });
  };
  return { store, fetch };
}

function request(pathname, { method = "GET", token = "", key = "", body, ip = IP } = {}) {
  const headers = { "x-forwarded-for": ip };
  if (token) headers.authorization = `Bearer ${token}`;
  if (key) headers["x-owner-key"] = key;
  if (body) headers["content-type"] = "application/json";
  return new Request(`https://owner.test/${pathname}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function login(backend, key = ENV.OWNER_KEY) {
  const response = await handleOwner(request("?action=login", { method: "POST", body: { key } }), {
    env: ENV,
    fetch: backend.fetch,
    now: () => NOW,
    sleep: async () => {},
  });
  return response;
}

async function tokenFor(backend) {
  const response = await login(backend);
  assert.equal(response.status, 200);
  return (await response.json()).token;
}

test("the owner key is the only way in, and the token is signed", async () => {
  const backend = makeBackend();
  const wrong = await login(backend, "wrong");
  assert.equal(wrong.status, 401);
  assert.match((await wrong.json()).error.message, /not right/i);

  const right = await login(backend);
  assert.equal(right.status, 200);
  const body = await right.json();
  assert.ok(body.token.includes("."));
  assert.equal(JSON.stringify(body).includes(ENV.OWNER_KEY), false);

  const blocked = await handleOwner(request("?action=dashboard"), { env: ENV, fetch: backend.fetch, now: () => NOW });
  assert.equal(blocked.status, 401);
  const tampered = await handleOwner(request("?action=dashboard", { token: `${body.token}x` }), {
    env: ENV,
    fetch: backend.fetch,
    now: () => NOW,
  });
  assert.equal(tampered.status, 401);
});

test("a wrong key waits one second", async () => {
  const backend = makeBackend();
  let waited = 0;
  const response = await handleOwner(request("?action=login", { method: "POST", body: { key: "wrong" } }), {
    env: ENV,
    fetch: backend.fetch,
    now: () => NOW,
    sleep: async (ms) => {
      waited = ms;
    },
  });
  assert.equal(response.status, 401);
  assert.equal(waited, 1000);
});

test("ten wrong tries lock the address for ten minutes", async () => {
  const backend = makeBackend();
  const statuses = [];
  for (let i = 0; i < 10; i += 1) {
    const response = await login(backend, `wrong-${i}`);
    statuses.push(response.status);
  }
  assert.deepEqual(statuses, Array(10).fill(401));
  assert.equal(backend.store.guard.failures, 10);
  assert.ok(Date.parse(backend.store.guard.blocked_until) > NOW + 9 * 60 * 1000);
  const blocked = await login(backend);
  assert.equal(blocked.status, 429);
  assert.match((await blocked.json()).error.message, /ten minutes/i);
});

test("the Links tab counts and unlinks a Discord row", async () => {
  const backend = makeBackend();
  const token = await tokenFor(backend);
  const list = await handleOwner(request("?action=links", { token }), {
    env: ENV,
    fetch: backend.fetch,
    now: () => NOW,
  });
  assert.equal(list.status, 200);
  const body = await list.json();
  assert.equal(body.linked, 2);
  assert.equal(body.links[0].discordName, "Ada");
  assert.equal(body.links[0].createdAt, "2026-12-10T09:00:00.000Z");

  const removed = await handleOwner(request("?action=link-unlink", {
    method: "POST",
    token,
    body: { action: "link-unlink", discordId: "discord-ada" },
  }), { env: ENV, fetch: backend.fetch, now: () => NOW });
  assert.equal(removed.status, 200);
  assert.deepEqual(await removed.json(), { ok: true });
  assert.equal(backend.store.links.length, 1);
  assert.equal(backend.store.links[0].discord_id, "discord-ben");
});

test("the console routes are closed without a signed token", async () => {
  const backend = makeBackend();
  const calls = [
    ["?action=session", "GET"],
    ["?action=dashboard", "GET"],
    ["?action=sites", "GET"],
    ["?action=waitlist", "GET"],
    ["?action=waitlist&format=csv", "GET"],
    ["?action=inbox", "GET"],
    ["?action=logout", "POST"],
    ["?action=dashboard", "POST", { action: "settings", priceLine: "X" }],
    ["?action=dashboard", "POST", { action: "site", id: SITE_ID, shown: false }],
    ["?action=dashboard", "POST", { action: "delete-site", id: SITE_ID }],
  ];
  for (const [pathname, method, body] of calls) {
    const response = await handleOwner(request(pathname, { method, body }), {
      env: ENV,
      fetch: backend.fetch,
      now: () => NOW,
    });
    assert.equal(response.status, 401, `${method} ${pathname} must be closed`);
  }
});

test("the dashboard reads the live function and the 30-day series", async () => {
  const backend = makeBackend();
  const token = await tokenFor(backend);
  const response = await handleOwner(request("?action=dashboard", { token }), {
    env: { ...ENV, OPENAI_API_KEY: "never-returned" },
    fetch: backend.fetch,
    now: () => NOW,
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.stats.visitors, STATS.visitors);
  assert.equal(body.stats.checks.total, 31);
  assert.equal(body.series.checks[0].count, 2);
  assert.equal(body.settings.freeSiteLimit, 10);
  assert.equal(JSON.stringify(body).includes("never-returned"), false);
  assert.equal(JSON.stringify(body).includes(IP), false);
});

test("the room counts real rows and reads the last published pages", async () => {
  const backend = makeBackend();
  backend.store.bestWeek = [
    { host: "small.example", score_before: 40, score_after: 60, style: "brand" },
    { host: "big.example", score_before: 52, score_after: 91, style: "editorial" },
  ];
  const token = await tokenFor(backend);
  const response = await handleOwner(request("?action=dashboard", { token }), {
    env: ENV,
    fetch: backend.fetch,
    now: () => NOW,
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.room.publishedAll, 2);
  assert.equal(body.room.publishedWeek, 1);
  assert.equal(body.room.upgradesWeek, 1);
  assert.equal(body.room.signupsWeek, 2);
  assert.equal(body.room.freeUsed, 2);
  assert.equal(body.room.freeWeek, 1);
  assert.equal(body.room.daily.length, 7);
  assert.equal(body.room.daily.at(-1).publishes, 1);
  assert.equal(body.room.recent.length, 2);
  assert.equal(body.room.recent[0].host, "shop.example");
  assert.equal(body.room.recent[0].style, "brand");
  assert.equal(body.room.recent[0].before, 54);
  assert.equal(body.room.recent[0].after, 87);
  assert.equal(JSON.stringify(body).includes("public_html"), false);

  const built = await handleOwner(request("?action=dashboard", {
    method: "POST",
    token,
    body: { action: "best-build" },
  }), { env: ENV, fetch: backend.fetch, now: () => NOW });
  assert.equal(built.status, 200);
  const result = await built.json();
  assert.equal(result.count, 2);
  assert.equal(result.top.host, "big.example");
  assert.equal(result.top.gain, 39);
});

test("wall rows can be hidden, featured, edited and deleted", async () => {
  const backend = makeBackend();
  const token = await tokenFor(backend);
  const update = async (body) => {
    const response = await handleOwner(request("?action=dashboard", { method: "POST", token, body }), {
      env: ENV,
      fetch: backend.fetch,
      now: () => NOW,
    });
    assert.equal(response.status, 200);
    return response.json();
  };

  const hidden = await update({ action: "site", id: SITE_ID, shown: false });
  assert.equal(hidden.site.shown, false);
  const featured = await update({ action: "site", id: SITE_ID, featured: true });
  assert.equal(featured.site.featured, true);
  const edited = await update({ action: "site", id: SITE_ID, title: "New shop", industry: "studio" });
  assert.equal(edited.site.title, "New shop");
  assert.equal(edited.site.industry, "studio");
  assert.deepEqual(backend.store.patches.at(-1).patch, { title: "New shop", industry: "studio" });

  const deleted = await update({ action: "delete-site", id: SITE_ID });
  assert.equal(deleted.ok, true);
  assert.equal(backend.store.sites.length, 0);
});

test("the waitlist has host, source, contacted and a real CSV", async () => {
  const backend = makeBackend();
  const token = await tokenFor(backend);
  const list = await handleOwner(request("?action=waitlist", { token }), {
    env: ENV,
    fetch: backend.fetch,
    now: () => NOW,
  });
  const body = await list.json();
  assert.equal(body.total, 2);
  assert.equal(body.rows[0].host, "shop.example");
  assert.equal(body.rows[0].contacted, false);
  assert.equal(body.rows[1].contacted, true);

  const contact = await handleOwner(
    request("?action=dashboard", {
      method: "POST",
      token,
      body: { action: "waitlist-contact", email: "a@shop.de", contacted: true },
    }),
    { env: ENV, fetch: backend.fetch, now: () => NOW },
  );
  assert.equal(contact.status, 200);

  const csv = await handleOwner(request("?action=waitlist&format=csv", { token }), {
    env: ENV,
    fetch: backend.fetch,
    now: () => NOW,
  });
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get("content-type"), /text\/csv/);
  assert.match(csv.headers.get("content-disposition"), /attachment; filename="uplift-waitlist-2026-12-10\.csv"/);
  const bytes = new Uint8Array(await csv.arrayBuffer());
  assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf]);
  const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
  assert.match(text, /^\uFEFFemail,host,date,source,contacted/);
  assert.match(text, /a@shop\.de/);
});

test("the inbox carries scores, style, upgrade and share", async () => {
  const backend = makeBackend();
  const token = await tokenFor(backend);
  const response = await handleOwner(request("?action=inbox&kind=upgrade_shown", { token }), {
    env: ENV,
    fetch: backend.fetch,
    now: () => NOW,
  });
  const body = await response.json();
  assert.equal(body.items[0].scoreBefore, 54);
  assert.equal(body.items[0].scoreAfter, 87);
  assert.equal(body.items[0].style, "brand");
  assert.equal(body.items[0].tookUpgrade, true);
  assert.equal(body.items[0].shareId, "abc123def4");
  assert.equal(body.items[0].shown, true);
});

test("settings save and feed every page, with today's values as fallback", async () => {
  const backend = makeBackend();
  const token = await tokenFor(backend);
  const saved = await handleOwner(
    request("?action=dashboard", {
      method: "POST",
      token,
      body: { action: "settings", priceLine: "Free to look. 19 € to keep.", freeSiteLimit: 12, dailyCheckCap: 250, wallHeadline: "Good shops. Better pages." },
    }),
    { env: ENV, fetch: backend.fetch, now: () => NOW },
  );
  assert.equal(saved.status, 200);
  assert.equal(backend.store.settings.free_site_limit, 12);

  const dashboard = await handleOwner(request("?action=dashboard", { token }), {
    env: ENV,
    fetch: backend.fetch,
    now: () => NOW,
  });
  const body = await dashboard.json();
  assert.deepEqual(body.settings, {
    priceLine: "Free to look. 19 € to keep.",
    freeSiteLimit: 12,
    dailyCheckCap: 250,
    wallHeadline: "Good shops. Better pages.",
  });
});

test("a missing settings row keeps the current values", async () => {
  const backend = makeBackend();
  backend.store.settings = null;
  backend.fetch = async (url, init = {}) => {
    const target = new URL(url);
    if (target.pathname.endsWith("/upl_settings")) return new Response(JSON.stringify([]), { status: 200, headers: { "content-type": "application/json" } });
    return makeBackend().fetch(url, init);
  };
  const token = await tokenFor(backend);
  const response = await handleOwner(request("?action=dashboard", { token }), {
    env: ENV,
    fetch: backend.fetch,
    now: () => NOW,
  });
  const body = await response.json();
  assert.equal(body.settings.priceLine, "Free to look. 19 € to keep the code.");
  assert.equal(body.settings.freeSiteLimit, 10);
  assert.equal(body.settings.dailyCheckCap, 600);
  assert.equal(body.settings.wallHeadline, "Real shops. Better pages.");
});

test("demo copy stays public and the normaliser is small and safe", async () => {
  const backend = makeBackend();
  const response = await handleOwner(request("?demo=sommer"), {
    env: ENV,
    fetch: backend.fetch,
    now: () => NOW,
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ok: true,
    demo: "sommer",
    copy: { de: { name: "Bäckerei Sommer" } },
    updatedAt: "2026-12-10T12:00:00.000Z",
  });
  const missing = await handleOwner(request("?demo=other"), {
    env: ENV,
    fetch: backend.fetch,
    now: () => NOW,
  });
  assert.equal(missing.status, 404);

  const clean = normalizeCopy({
    de: { name: "  A  ", about: "", items: Array.from({ length: 30 }, () => ({ title: "x" })) },
  });
  assert.equal(clean.de.name, "A");
  assert.equal("about" in clean.de, false);
  assert.equal(clean.de.items.length, 24);
  assert.equal(clean.en, undefined);
});

test("normalizeCopy merges into the demo fallback", () => {
  const base = {
    de: { "hero.lede": "Alt", "story.p1": "Alt about", "map.addr": "Alt 1" },
    en: { "hero.lede": "Old", "story.p1": "Old about" },
  };
  const plain = mergeDemoCopy(base, null, "sommer");
  assert.equal(plain.copy.de["hero.lede"], "Alt");
  assert.equal(plain.items.de, null);

  const merged = mergeDemoCopy(
    base,
    { de: { name: "Neu", tagline: "Frisch", about: "Neu about", hours: "6–18", phone: "0341", address: "Markt 2", items: [{ title: "Brot" }] } },
    "sommer",
  );
  assert.equal(merged.copy.de["hero.lede"], "Frisch");
  assert.equal(merged.copy.de["story.p1"], "Neu about");
  assert.equal(merged.copy.de["map.addr"], "Markt 2");
  assert.equal(merged.owner.de.name, "Neu");
  assert.equal(merged.items.de[0].title, "Brot");
  assert.equal(merged.copy.en["hero.lede"], "Old");
});

test("normalizeOwnerKey accepts real pasted forms", () => {
  assert.equal(normalizeOwnerKey("the\u00A0owner’s\u00A0key"), "the owner's key");
  assert.equal(normalizeOwnerKey("  the   owner's   key  "), "the owner's key");
});

test("nextGuard blocks on the tenth failure and recovers after the window", () => {
  let row = null;
  for (let i = 0; i < 10; i += 1) row = nextGuard(row, NOW);
  assert.equal(row.failures, 10);
  assert.ok(row.blockedUntil);
  assert.equal(nextGuard(row, NOW + 60_000).blocked, true);
  const later = nextGuard(row, NOW + 11 * 60 * 1000);
  assert.equal(later.blocked, false);
  assert.equal(later.failures, 1);
});

test("the console page is a real room, readable without scripts, and safe", async () => {
  const html = await readFile(path.join(root, "docs/owner.html"), "utf8");
  assert.match(html, /type="password"/);
  assert.match(html, /autocomplete="off"/);
  assert.match(html, /autocapitalize="off"/);
  assert.match(html, /autocorrect="off"/);
  assert.match(html, /spellcheck="false"/);
  assert.match(html, /data-key-toggle/);
  assert.match(html, /data-gate/);
  assert.match(html, /<noscript>/);
  assert.match(html, /__OWNER_CHECKS_TODAY__/);
  assert.match(html, /data-tab="wall"/);
  assert.match(html, /data-kpi="published"/);
  assert.match(html, /data-room-chart/);
  assert.match(html, /data-recent-list/);
  assert.match(html, /data-best-build/);
  assert.match(html, /data-tab="inbox"/);
  assert.match(html, /data-tab="settings"/);
  assert.match(html, /data-tab="links"/);
  assert.match(html, /data-links-list/);
  assert.match(html, /data-waitlist-copy/);
  assert.match(html, /data-waitlist-list/);
  assert.match(html, /assets\/css\/owner\.min\.css\?v=1\.48\.2/);
  assert.equal(html.includes("x-owner-key"), false);
  assert.equal(/name="email"/.test(html), false);
});

test("the console client never carries a key and every request is same-origin", async () => {
  const js = await readFile(path.join(root, "docs/assets/js/owner.js"), "utf8");
  assert.match(js, /const API = "\/owner\/api"/);
  assert.match(js, /credentials: "same-origin"/);
  assert.match(js, /60_000/);
  assert.match(js, /data-settings-form/);
  assert.match(js, /Open shared page/);
  assert.match(js, /data-site-featured|data-site-feature/);
  assert.match(js, /data-waitlist-copy/);
  assert.equal(js.includes("x-owner-key"), false);
  assert.equal(/OWNER_KEY\s*=/.test(js), false);
});

test("the worker keeps the key in the function and the token in an HttpOnly cookie", async () => {
  const worker = await readFile(path.join(root, "worker/index.js"), "utf8");
  assert.match(worker, /url\.pathname === "\/owner\/api"/);
  assert.match(worker, /HttpOnly/);
  assert.match(worker, /SameSite=Lax/);
  assert.match(worker, /Path=\/owner/);
  assert.match(worker, /authorization: `Bearer \$\{token\}`/);
  assert.match(worker, /x-robots-tag/);
  assert.equal(worker.includes("x-owner-key"), false);
});
