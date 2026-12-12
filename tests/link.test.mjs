import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  handleBotLink,
  linkDisconnect,
  linkMakeCode,
  linkStatus,
} from "../shared/link.js";

const ROOT = process.cwd();
const ENV = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "service-role",
  UPL_BOT_KEY: "bot-secret",
  PUBLIC_ORIGIN: "https://uplift.example",
};
const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";

function store() {
  return {
    links: [],
    logs: [],
    profiles: [
      { id: USER_A, name: "Ada", created_at: "2026-01-02T00:00:00.000Z" },
      { id: USER_B, name: "Ben", created_at: "2026-02-03T00:00:00.000Z" },
    ],
    sites: [
      { owner_id: USER_A, slug: "ada-shop", title: "Ada shop", live: true, build_version: 2, views: 7, expires_at: null },
      { owner_id: USER_B, slug: "ben-shop", title: "Ben shop", live: true, build_version: 1, views: 3, expires_at: null },
    ],
    builds: [
      { owner_id: USER_A, id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", score: 88, style: "brand", created_at: "2026-01-03T00:00:00.000Z" },
    ],
    events: [
      { user_id: USER_A, kind: "check" },
      { user_id: USER_A, kind: "check" },
      { user_id: USER_A, kind: "upgrade_shown" },
    ],
  };
}

function queryValue(url, name) {
  return url.searchParams.get(name) || "";
}

function eqValue(value) {
  return decodeURIComponent(value.replace(/^eq\./, ""));
}

function mockFetch(state) {
  let sequence = 0;
  return async (input, init = {}) => {
    const url = new URL(String(input));
    const table = url.pathname.split("/").pop();
    const method = String(init.method || "GET").toUpperCase();
    const body = init.body ? JSON.parse(init.body) : null;
    const reply = (payload, status = 200) => new Response(JSON.stringify(payload), { status });

    if (table === "upl_link_log") {
      if (method === "POST") {
        state.logs.push({ id: ++sequence, ...body, created_at: new Date().toISOString() });
        return reply({}, 201);
      }
      const discord = queryValue(url, "discord_id");
      const action = queryValue(url, "action");
      const ok = queryValue(url, "ok");
      const limit = Number(queryValue(url, "limit")) || 100;
      const rows = state.logs
        .filter((row) => !discord || row.discord_id === eqValue(discord))
        .filter((row) => !action || row.action === eqValue(action))
        .filter((row) => !ok || row.ok === (eqValue(ok) === "true"))
        .slice(0, limit)
        .map((row) => ({ id: row.id }));
      return reply(rows);
    }

    if (table === "upl_links") {
      if (method === "GET") {
        const user = queryValue(url, "user_id");
        const discord = queryValue(url, "discord_id");
        const hash = queryValue(url, "code_hash");
        const expires = queryValue(url, "code_expires_at");
        const rows = state.links.filter((row) => {
          if (user && row.user_id !== eqValue(user)) return false;
          if (discord && row.discord_id !== eqValue(discord)) return false;
          if (hash && row.code_hash !== eqValue(hash)) return false;
          if (expires && !(Date.parse(row.code_expires_at) > Date.parse(expires.replace(/^gt\./, "")))) return false;
          return true;
        }).slice(0, Number(queryValue(url, "limit")) || 100);
        return reply(rows);
      }
      if (method === "POST") {
        const existing = state.links.find((row) => row.user_id === body.user_id);
        if (existing) {
          Object.assign(existing, body);
          return reply([existing], 201);
        }
        const row = {
          id: `link-${++sequence}`,
          discord_id: null,
          discord_name: "",
          discord_avatar: "",
          created_at: "2026-03-01T00:00:00.000Z",
          code_hash: null,
          code_expires_at: null,
          tries: 0,
          locked_until: null,
          ...body,
        };
        state.links.push(row);
        return reply([row], 201);
      }
      if (method === "PATCH") {
        const id = eqValue(queryValue(url, "id"));
        const row = state.links.find((entry) => entry.id === id);
        if (!row) return reply([], 200);
        Object.assign(row, body);
        return reply([row], 200);
      }
      if (method === "DELETE") {
        const id = queryValue(url, "id");
        const user = queryValue(url, "user_id");
        const discord = queryValue(url, "discord_id");
        state.links = state.links.filter((row) => {
          if (id && row.id === eqValue(id)) return false;
          if (user && row.user_id === eqValue(user)) return false;
          if (discord && row.discord_id === eqValue(discord)) return false;
          return true;
        });
        return reply([], 200);
      }
    }

    if (table === "upl_profiles") {
      const id = eqValue(queryValue(url, "id"));
      return reply(state.profiles.filter((row) => row.id === id));
    }
    if (table === "upl_published") {
      const owner = eqValue(queryValue(url, "owner_id"));
      return reply(state.sites.filter((row) => row.owner_id === owner));
    }
    if (table === "upl_builds") {
      const owner = eqValue(queryValue(url, "owner_id"));
      return reply(state.builds.filter((row) => row.owner_id === owner));
    }
    if (table === "upl_events") {
      const owner = eqValue(queryValue(url, "user_id"));
      const kind = eqValue(queryValue(url, "kind"));
      return reply(state.events.filter((row) => row.user_id === owner && row.kind === kind).map((_, i) => ({ id: i })));
    }
    return reply({ message: "not found" }, 404);
  };
}

function request(body, headers = { "x-upl-bot-key": "bot-secret" }, method = "POST") {
  return new Request("https://function.example/upl-link", {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: method === "GET" ? undefined : JSON.stringify(body),
  });
}

async function bot(action, body, headers = { "x-upl-bot-key": "bot-secret" }) {
  return handleBotLink(request({ action, ...body }, headers), { env: ENV, fetch: mockFetch(body.state) });
}

async function makeStoreFetch(state) {
  return mockFetch(state);
}

test("a six-digit code is stored hashed, lives ten minutes and works once", async () => {
  const state = store();
  const fetch = mockFetch(state);
  const made = await linkMakeCode(fetch, ENV, USER_A);
  assert.equal(made.status, 200);
  assert.match(made.payload.code, /^\d{6}$/);
  assert.equal(state.links.length, 1);
  assert.notEqual(state.links[0].code_hash, made.payload.code);
  assert.match(state.links[0].code_hash, /^[a-f0-9]{64}$/);
  const minutes = (Date.parse(made.payload.expiresAt) - Date.now()) / 60000;
  assert.ok(minutes > 9.9 && minutes <= 10);

  const first = await handleBotLink(
    request({ action: "exchange", code: made.payload.code, discordId: "discord-a", discordName: "Ada#1", discordAvatar: "https://cdn.example/ada.png" }),
    { env: ENV, fetch: mockFetch(state) },
  );
  assert.equal(first.status, 200);
  const payload = await first.json();
  assert.equal(payload.ok, true);
  assert.equal(payload.account.name, "Ada");
  assert.deepEqual(payload.sites.map((site) => site.slug), ["ada-shop"]);
  assert.equal(payload.sites[0].url, "https://uplift.example/s/ada-shop");
  assert.equal(payload.builds[0].score, 88);
  assert.deepEqual(payload.score, { checks: 2, upgrades: 1 });
  assert.equal(state.links[0].code_hash, null);
  assert.equal(state.links[0].discord_id, "discord-a");

  const second = await handleBotLink(
    request({ action: "exchange", code: made.payload.code, discordId: "discord-a", discordName: "Ada#1" }),
    { env: ENV, fetch: mockFetch(state) },
  );
  assert.deepEqual(await second.json(), { ok: false, reason: "code" });
});

test("a new code cancels the old one before either is used", async () => {
  const state = store();
  const fetch = mockFetch(state);
  const oldCode = await linkMakeCode(fetch, ENV, USER_A);
  const newCode = await linkMakeCode(fetch, ENV, USER_A);
  const oldResult = await handleBotLink(
    request({ action: "exchange", code: oldCode.payload.code, discordId: "discord-a", discordName: "Ada" }),
    { env: ENV, fetch },
  );
  assert.deepEqual(await oldResult.json(), { ok: false, reason: "code" });
  const fresh = await handleBotLink(
    request({ action: "exchange", code: newCode.payload.code, discordId: "discord-a", discordName: "Ada" }),
    { env: ENV, fetch },
  );
  assert.equal(fresh.status, 200);
  assert.equal((await fresh.json()).account.name, "Ada");
  assert.equal(state.links.length, 1);
});

test("the bot key is header-only, and a missing secret is a plain 503", async () => {
  const state = store();
  const missing = await handleBotLink(request({ action: "me", discordId: "d1" }), {
    env: { ...ENV, UPL_BOT_KEY: "" },
    fetch: mockFetch(state),
  });
  assert.equal(missing.status, 503);
  const missingBody = await missing.text();
  assert.match(missingBody, /not set up/);
  assert.doesNotMatch(missingBody, /stack|Error:/);

  const wrong = await handleBotLink(request({ action: "me", discordId: "d1" }, { "x-upl-bot-key": "wrong" }), {
    env: ENV,
    fetch: mockFetch(state),
  });
  assert.equal(wrong.status, 403);

  const query = await handleBotLink(request({ action: "me", discordId: "d1", key: "bot-secret" }, {}), {
    env: ENV,
    fetch: mockFetch(state),
  });
  assert.equal(query.status, 403);
});

test("expired codes fail, and five wrong tries pause codes for an hour", async () => {
  const state = store();
  const fetch = mockFetch(state);
  const made = await linkMakeCode(fetch, ENV, USER_A);
  state.links[0].code_expires_at = new Date(Date.now() - 1000).toISOString();
  const expired = await handleBotLink(
    request({ action: "exchange", code: made.payload.code, discordId: "discord-a", discordName: "Ada" }),
    { env: ENV, fetch },
  );
  assert.deepEqual(await expired.json(), { ok: false, reason: "code" });

  state.logs.length = 0;
  const fresh = await linkMakeCode(fetch, ENV, USER_A);
  const linked = await handleBotLink(
    request({ action: "exchange", code: fresh.payload.code, discordId: "discord-a", discordName: "Ada" }),
    { env: ENV, fetch },
  );
  assert.equal(linked.status, 200);
  for (let i = 0; i < 5; i += 1) {
    const wrong = await handleBotLink(
      request({ action: "exchange", code: "000000", discordId: "discord-a", discordName: "Ada" }),
      { env: ENV, fetch },
    );
    assert.deepEqual(await wrong.json(), { ok: false, reason: "code" });
  }
  assert.ok(Date.parse(state.links[0].locked_until) > Date.now() + 59 * 60 * 1000);
  const locked = await linkMakeCode(fetch, ENV, USER_A);
  assert.equal(locked.status, 429);
  assert.match(locked.payload.message, /hour/);
});

test("me and unlink use only the Discord id", async () => {
  const state = store();
  const fetch = mockFetch(state);
  const made = await linkMakeCode(fetch, ENV, USER_A);
  await handleBotLink(
    request({ action: "exchange", code: made.payload.code, discordId: "discord-a", discordName: "Ada" }),
    { env: ENV, fetch },
  );

  const me = await handleBotLink(request({ action: "me", discordId: "discord-a" }), { env: ENV, fetch });
  const payload = await me.json();
  assert.equal(payload.account.name, "Ada");
  assert.deepEqual(payload.sites.map((site) => site.slug), ["ada-shop"]);
  assert.doesNotMatch(JSON.stringify(payload), /email|owner_id|hashed_ip/i);

  const none = await handleBotLink(request({ action: "me", discordId: "nobody" }), { env: ENV, fetch });
  assert.deepEqual(await none.json(), { ok: false, reason: "none" });

  const unlink = await handleBotLink(request({ action: "unlink", discordId: "discord-a" }), { env: ENV, fetch });
  assert.deepEqual(await unlink.json(), { ok: true });
  assert.equal(state.links.length, 0);
  const gone = await handleBotLink(request({ action: "me", discordId: "discord-a" }), { env: ENV, fetch });
  assert.deepEqual(await gone.json(), { ok: false, reason: "none" });
});

test("a second link replaces the first and says so", async () => {
  const state = store();
  const fetch = mockFetch(state);
  const first = await linkMakeCode(fetch, ENV, USER_A);
  await handleBotLink(
    request({ action: "exchange", code: first.payload.code, discordId: "discord-a", discordName: "Ada" }),
    { env: ENV, fetch },
  );
  const second = await linkMakeCode(fetch, ENV, USER_B);
  const replaced = await handleBotLink(
    request({ action: "exchange", code: second.payload.code, discordId: "discord-a", discordName: "Ada" }),
    { env: ENV, fetch },
  );
  const payload = await replaced.json();
  assert.equal(payload.replaced, true);
  assert.equal(payload.account.name, "Ben");
  assert.deepEqual(payload.sites.map((site) => site.slug), ["ben-shop"]);
  assert.equal(state.links.length, 1);
  assert.equal(state.links[0].user_id, USER_B);
});

test("the link API rate-limits one Discord id and the whole function", async () => {
  const state = store();
  const fetch = mockFetch(state);
  const made = await linkMakeCode(fetch, ENV, USER_A);
  await handleBotLink(
    request({ action: "exchange", code: made.payload.code, discordId: "discord-a", discordName: "Ada" }),
    { env: ENV, fetch },
  );
  for (let i = 0; i < 19; i += 1) {
    const response = await handleBotLink(request({ action: "me", discordId: "discord-a" }), { env: ENV, fetch });
    assert.equal(response.status, 200);
  }
  const limited = await handleBotLink(request({ action: "me", discordId: "discord-a" }), { env: ENV, fetch });
  assert.equal(limited.status, 429);
  assert.equal((await limited.json()).reason, "rate");

  const globalState = store();
  const globalFetch = mockFetch(globalState);
  for (let i = 0; i < 200; i += 1) {
    const response = await handleBotLink(request({ action: "me", discordId: `person-${i}` }), {
      env: ENV,
      fetch: globalFetch,
    });
    assert.equal(response.status, 200);
  }
  const all = await handleBotLink(request({ action: "me", discordId: "person-over" }), { env: ENV, fetch: globalFetch });
  assert.equal(all.status, 429);
});

test("browser link status and disconnect use the account id, never a Discord id", async () => {
  const state = store();
  const fetch = mockFetch(state);
  const made = await linkMakeCode(fetch, ENV, USER_A);
  await handleBotLink(
    request({ action: "exchange", code: made.payload.code, discordId: "discord-a", discordName: "Ada", discordAvatar: "https://cdn.example/a.png" }),
    { env: ENV, fetch },
  );
  const status = await linkStatus(fetch, ENV, USER_A);
  assert.equal(status.status, 200);
  assert.equal(status.payload.linked, true);
  assert.equal(status.payload.discordName, "Ada");
  assert.equal(status.payload.discordAvatar, "https://cdn.example/a.png");
  assert.equal(JSON.stringify(status.payload).includes("discord-a"), false);

  const removed = await linkDisconnect(fetch, ENV, USER_A);
  assert.deepEqual(removed.payload, { ok: true });
  const after = await linkStatus(fetch, ENV, USER_A);
  assert.equal(after.payload.linked, false);
});

test("the tables are service-role only, and the new surfaces and cache are present", async () => {
  const migration = await readFile(path.join(ROOT, "supabase/migrations/0011_upl_links.sql"), "utf8");
  assert.match(migration, /create table if not exists public\.upl_links/);
  assert.match(migration, /discord_id text unique/);
  assert.match(migration, /create table if not exists public\.upl_link_log/);
  assert.match(migration, /enable row level security/g);
  assert.match(migration, /revoke all on public\.upl_links from anon, authenticated/);
  assert.match(migration, /revoke all on public\.upl_link_log from anon, authenticated/);
  assert.match(migration, /grant all on public\.upl_links to service_role/);

  const account = await readFile(path.join(ROOT, "docs/account.html"), "utf8");
  assert.match(account, /data-discord-card/);
  assert.match(account, /In Discord, type \/link and the code\./);
  assert.match(account, /data-linked-dot/);
  const owner = await readFile(path.join(ROOT, "docs/owner.html"), "utf8");
  assert.match(owner, /data-tab="links"/);
  assert.match(owner, /data-links-list/);
  const sw = await readFile(path.join(ROOT, "docs/sw.js"), "utf8");
  assert.match(sw, /uplift-\$\{VERSION\}-\d+/);
  assert.match(sw, /const VERSION = "1\.41\.0"/);
  assert.match(sw, /url\.pathname === "\/publish\/api" \|\| url\.pathname === "\/owner\/api"/);
});
