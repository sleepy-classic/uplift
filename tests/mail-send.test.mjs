// Uplift — the mail function. The link comes from Auth, the design comes from
// mail/, Brevo sends it (Resend only when there is no Brevo key), and the
// address is limited to 3 mails in 10 minutes. Keys come from the environment
// first, then from the locked table. The site tries this function first and
// keeps the Supabase call as a fallback.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { fillTemplate, handleMail, normalizeKind, resetMailKeyCache, subjectFor } from "../shared/mail.js";
import { MAIL_TEMPLATES } from "../shared/mail-templates.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

const LINK = "https://lwxtgbleoysggleccprd.supabase.co/auth/v1/verify?token=abc123&type=magiclink&redirect_to=https%3A%2F%2Fuplift-nro00c.freebuff.site%2Faccount";
const ENV = {
  SUPABASE_URL: "https://project.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-test",
};
const HASH = "a".repeat(64);
const BREVO_URL = "https://api.brevo.com/v3/smtp/email";
const RESEND_URL = "https://api.resend.com/emails";
const SENDER = { name: "Uplift", email: "mamoses788@gmail.com" };

function env(values) {
  return { get: (name) => values[name] ?? "" };
}

function post(body) {
  return new Request("https://fn.test/functions/v1/upl-mail", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** A fetch that records every call and answers the five services. */
function fakeServices(overrides = {}) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const target = String(url);
    calls.push({ url: target, init });
    if (target.includes("/rest/v1/upl_secrets?")) {
      return overrides.secret ? overrides.secret(target) : jsonResponse([]);
    }
    if (target.endsWith("/rest/v1/rpc/upl_mail_reserve")) {
      return overrides.reserve ? overrides.reserve() : jsonResponse({ ok: true, used: 1, id: 7 });
    }
    if (target.endsWith("/rest/v1/rpc/upl_mail_day_take")) {
      return overrides.day ? overrides.day() : jsonResponse({ ok: true, sent: 1, limit: 250 });
    }
    if (target.includes("/rest/v1/upl_mail_log?")) {
      return overrides.stamp ? overrides.stamp() : new Response(null, { status: 204 });
    }
    if (target.endsWith("/auth/v1/admin/users")) {
      return overrides.users ? overrides.users() : jsonResponse({ id: "user-1" });
    }
    if (target.endsWith("/auth/v1/admin/generate_link")) {
      if (overrides.generate) return overrides.generate(calls);
      return jsonResponse({ action_link: LINK, email_otp: "123456", verification_type: "magiclink" });
    }
    if (target === BREVO_URL) {
      return overrides.brevo ? overrides.brevo(calls) : jsonResponse({ messageId: "<mail-1@brevo>" }, 201);
    }
    if (target === RESEND_URL) {
      return overrides.resend ? overrides.resend(calls) : jsonResponse({ id: "mail-1" });
    }
    throw new Error(`unexpected call ${target}`);
  };
  return { calls, fetchImpl };
}

function countCalls(calls, match) {
  return calls.filter((call) => call.url.includes(match)).length;
}

test("one POST sends the mail/ design with Brevo and the action link from Auth", async () => {
  resetMailKeyCache();
  const { calls, fetchImpl } = fakeServices();
  const logged = [];
  const log = console.error;
  console.error = (...args) => logged.push(args.map(String).join(" "));
  try {
    const response = await handleMail(
      post({ email: "Owner@Shop.de", kind: "magiclink", lang: "de" }),
      { env: env({ ...ENV, BREVO_API_KEY: "xkeysib-test" }), fetch: fetchImpl, hashEmail: async () => HASH },
    );
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, kind: "magiclink", provider: "brevo" });
  } finally {
    console.error = log;
  }

  const rpc = calls.find((call) => call.url.endsWith("/rest/v1/rpc/upl_mail_reserve"));
  const reserved = JSON.parse(rpc.init.body);
  assert.equal(reserved.p_email_hash, HASH, "the address is hashed, not stored raw");
  assert.equal(reserved.p_max, 3);
  assert.equal(reserved.p_window_seconds, 600);

  const generate = calls.find((call) => call.url.endsWith("/auth/v1/admin/generate_link"));
  const asked = JSON.parse(generate.init.body);
  assert.equal(asked.type, "magiclink");
  assert.equal(asked.email, "owner@shop.de", "the address is lowercased");
  assert.equal(generate.init.headers.authorization, "Bearer service-test", "the service role key is used");

  const mailCall = calls.find((call) => call.url === BREVO_URL);
  assert.ok(mailCall, "Brevo is the provider when its key exists");
  assert.equal(mailCall.init.headers["api-key"], "xkeysib-test", "the key travels in the api-key header");
  assert.doesNotMatch(JSON.stringify(mailCall.init.headers), /Bearer/, "no bearer key is sent to Brevo");
  const mail = JSON.parse(mailCall.init.body);
  assert.deepEqual(mail.sender, SENDER);
  assert.deepEqual(mail.to, [{ email: "owner@shop.de" }]);
  assert.deepEqual(mail.replyTo, { email: "signtouplift@gmail.com" });
  assert.equal(mail.subject, "Dein Uplift-Anmeldecode");
  assert.equal(
    mail.htmlContent,
    fillTemplate(MAIL_TEMPLATES.magiclink, { link: LINK, email: "owner@shop.de", token: "123456" }),
    "the body is the mail/ file with the link and the address in place",
  );
  assert.match(mail.htmlContent, /Your Uplift sign-in code/);
  assert.match(mail.htmlContent, /123456/, "the sign-in code is in the body");
  assert.equal((mail.htmlContent.match(/123456/g) || []).length, 1, "the code appears once");
  assert.match(mail.htmlContent, /valid for 60 minutes/i);
  assert.match(mail.htmlContent, /Der Code ist 60 Minuten gültig\./);
  assert.match(mail.htmlContent, /Uplift builds and improves websites\. You got this because someone used this address at uplift-nro00c\.freebuff\.site\./);
  assert.match(mail.htmlContent, /ignore this mail/i);
  assert.match(mail.htmlContent, /#c9a75e/, "the gold design is untouched");
  assert.ok(mail.htmlContent.includes(`href="${LINK}"`), "the button points at the action link");
  assert.doesNotMatch(mail.htmlContent, /\{\{ \./, "no template variable is left");

  assert.equal(countCalls(calls, RESEND_URL), 0, "Resend is not used while Brevo has a key");
  assert.equal(countCalls(calls, "/rest/v1/upl_secrets?"), 0, "the environment wins, so the table is not read");
  assert.deepEqual(logged, [], "nothing is logged, so the link and the key stay out of the logs");
});

test("the provider is stamped on the log row after the send", async () => {
  resetMailKeyCache();
  const { calls, fetchImpl } = fakeServices();
  const response = await handleMail(
    post({ email: "a@shop.de" }),
    { env: env({ ...ENV, BREVO_API_KEY: "xkeysib-test" }), fetch: fetchImpl, hashEmail: async () => HASH },
  );
  assert.equal(response.status, 200);
  const stamp = calls.find((call) => call.url.includes("/rest/v1/upl_mail_log?"));
  assert.ok(stamp, "the reserved row is marked with the provider");
  assert.match(stamp.url, /id=eq\.7/);
  assert.equal(stamp.init.method, "PATCH");
  assert.equal(stamp.init.headers.authorization, "Bearer service-test");
  assert.deepEqual(JSON.parse(stamp.init.body), { provider: "brevo" });
});

test("the Brevo environment secret wins and the locked table is never read", async () => {
  resetMailKeyCache();
  const { calls, fetchImpl } = fakeServices({
    secret: () => jsonResponse([{ name: "BREVO_API_KEY", value: "xkeysib_from_table" }]),
  });
  const response = await handleMail(
    post({ email: "a@shop.de" }),
    { env: env({ ...ENV, BREVO_API_KEY: "xkeysib_from_env", RESEND_API_KEY: "re_from_env" }), fetch: fetchImpl, hashEmail: async () => HASH },
  );
  assert.equal(response.status, 200);
  assert.equal(countCalls(calls, "/rest/v1/upl_secrets?"), 0);
  const mailCall = calls.find((call) => call.url === BREVO_URL);
  assert.equal(mailCall.init.headers["api-key"], "xkeysib_from_env");
  assert.equal(countCalls(calls, RESEND_URL), 0);
});

test("with no environment secret the Brevo table key is used, and read only once", async () => {
  resetMailKeyCache();
  const { calls, fetchImpl } = fakeServices({
    secret: () => jsonResponse([{ name: "BREVO_API_KEY", value: "xkeysib_from_table" }]),
  });
  const deps = { env: env(ENV), fetch: fetchImpl, hashEmail: async () => HASH };

  const first = await handleMail(post({ email: "a@shop.de" }), deps);
  assert.equal(first.status, 200);

  const second = await handleMail(post({ email: "a@shop.de" }), deps);
  assert.equal(second.status, 200);

  const lookups = calls.filter((call) => call.url.includes("/rest/v1/upl_secrets?"));
  assert.equal(lookups.length, 1, "the Brevo key is cached, and Resend is never looked for");
  assert.match(lookups[0].url, /name=eq\.BREVO_API_KEY/);
  assert.equal(lookups[0].init.headers.authorization, "Bearer service-test", "the table is read with the service role");

  const sends = calls.filter((call) => call.url === BREVO_URL);
  assert.equal(sends.length, 2);
  for (const send of sends) assert.equal(send.init.headers["api-key"], "xkeysib_from_table");
});

test("with no Brevo key the old Resend path answers, with the old sender", async () => {
  resetMailKeyCache();
  const { calls, fetchImpl } = fakeServices({
    secret: (url) => (url.includes("BREVO_API_KEY")
      ? jsonResponse([])
      : jsonResponse([{ name: "RESEND_API_KEY", value: "re_fallback" }])),
  });
  const response = await handleMail(
    post({ email: "a@shop.de" }),
    { env: env(ENV), fetch: fetchImpl, hashEmail: async () => HASH },
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, kind: "magiclink", provider: "resend" });

  const lookups = calls.filter((call) => call.url.includes("/rest/v1/upl_secrets?"));
  assert.deepEqual(lookups.map((call) => (call.url.includes("BREVO_API_KEY") ? "brevo" : "resend")), ["brevo", "resend"]);

  const mailCall = calls.find((call) => call.url === RESEND_URL);
  assert.ok(mailCall, "Resend answers when Brevo has no key");
  assert.equal(mailCall.init.headers.authorization, "Bearer re_fallback");
  const mail = JSON.parse(mailCall.init.body);
  assert.equal(mail.from, "Uplift <onboarding@resend.dev>", "the old sender is unchanged");
  assert.deepEqual(mail.to, ["a@shop.de"]);
  assert.ok(mail.html.includes(`href="${LINK}"`));

  const stamp = calls.find((call) => call.url.includes("/rest/v1/upl_mail_log?"));
  assert.deepEqual(JSON.parse(stamp.init.body), { provider: "resend" });
  assert.equal(countCalls(calls, BREVO_URL), 0);
});

test("no key in the environment and none in the table answers only the clear error", async () => {
  resetMailKeyCache();
  const { calls, fetchImpl } = fakeServices({ secret: () => jsonResponse([]) });
  const response = await handleMail(
    post({ email: "a@shop.de" }),
    { env: env(ENV), fetch: fetchImpl, hashEmail: async () => HASH },
  );
  assert.equal(response.status, 503);
  assert.equal(await response.text(), '{"error":"no_resend_key"}');
  assert.equal(countCalls(calls, "/rest/v1/upl_secrets?"), 2, "both key names are asked once");
  assert.equal(countCalls(calls, "/generate_link"), 0, "no link is built without a key");
  assert.equal(countCalls(calls, BREVO_URL), 0, "no mail is sent without a key");
  assert.equal(countCalls(calls, RESEND_URL), 0, "no mail is sent without a key");
});

test("no key and no link ever come back in a response or an error message", async () => {
  const secrets = { BREVO_API_KEY: "xkeysib-sentinel-never-print", RESEND_API_KEY: "re_sentinel-never-print" };
  const cases = [
    { name: "success", deps: {}, body: { email: "a@shop.de" } },
    { name: "bad address", deps: {}, body: { email: "nope" } },
    { name: "bad kind", deps: {}, body: { email: "a@shop.de", kind: "other" } },
    { name: "rate", deps: { reserve: () => jsonResponse({ ok: false, reason: "rate", retryAfter: 30 }) }, body: { email: "a@shop.de" } },
    { name: "refused", deps: { brevo: () => jsonResponse({ code: "unauthorized", message: "Key not found" }, 401) }, body: { email: "a@shop.de" } },
    { name: "no key", deps: { emptySecret: true }, body: { email: "a@shop.de" }, noKey: true },
  ];

  for (const item of cases) {
    resetMailKeyCache();
    const { fetchImpl } = fakeServices({
      ...item.deps,
      secret: item.noKey ? () => jsonResponse([]) : undefined,
    });
    const values = item.noKey ? ENV : { ...ENV, ...secrets };
    const logged = [];
    const log = console.error;
    console.error = (...args) => logged.push(args.map(String).join(" "));
    let response;
    try {
      response = await handleMail(post(item.body), { env: env(values), fetch: fetchImpl, hashEmail: async () => HASH });
    } finally {
      console.error = log;
    }
    const text = await response.text();
    for (const value of Object.values(secrets)) {
      assert.equal(text.includes(value), false, `${item.name}: the key never reaches the response`);
    }
    assert.equal(logged.join("\n").includes(secrets.BREVO_API_KEY), false, `${item.name}: the key never reaches the log`);
    assert.equal(logged.join("\n").includes(secrets.RESEND_API_KEY), false, `${item.name}: the key never reaches the log`);
    assert.equal(text.includes(LINK.slice(0, 60)), false, `${item.name}: the link never reaches the response`);
  }
});

test("English is the default subject and the default kind is magiclink", async () => {
  resetMailKeyCache();
  assert.equal(normalizeKind(""), "magiclink");
  assert.equal(normalizeKind(undefined), "magiclink");
  assert.equal(normalizeKind("Invite"), "invite");
  assert.equal(normalizeKind("Waitlist"), "waitlist");
  assert.equal(normalizeKind("other"), "");
  assert.equal(subjectFor("magiclink", "en"), "Your Uplift sign-in code");
  assert.equal(subjectFor("magiclink", "de"), "Dein Uplift-Anmeldecode");
  assert.equal(subjectFor("recovery", "de"), "Neues Uplift-Passwort");
  assert.equal(subjectFor("invite", "de"), "Einladung zu Uplift");
  assert.equal(subjectFor("waitlist", "en"), "You are on the Uplift waitlist");
  assert.equal(subjectFor("waitlist", "de"), "Sie stehen auf der Uplift-Warteliste");
  assert.equal(subjectFor("recovery", "fr"), "Set a new Uplift password");

  const { calls, fetchImpl } = fakeServices();
  const response = await handleMail(
    post({ email: "a@shop.de" }),
    { env: env({ ...ENV, BREVO_API_KEY: "xkeysib-test" }), fetch: fetchImpl, hashEmail: async () => HASH },
  );
  assert.equal(response.status, 200);
  const mail = JSON.parse(calls.find((call) => call.url === BREVO_URL).init.body);
  assert.equal(mail.subject, "Your Uplift sign-in code");
});

test("the waitlist mail skips Auth, says why it was sent and has a stop link", async () => {
  resetMailKeyCache();
  const { calls, fetchImpl } = fakeServices();
  const response = await handleMail(
    post({ email: "wait@shop.de", kind: "waitlist", lang: "de" }),
    { env: env({ ...ENV, BREVO_API_KEY: "xkeysib-test" }), fetch: fetchImpl, hashEmail: async () => HASH },
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, kind: "waitlist", provider: "brevo" });
  assert.equal(calls.some((call) => call.url.endsWith("/auth/v1/admin/generate_link")), false);

  const mail = JSON.parse(calls.find((call) => call.url === BREVO_URL).init.body);
  assert.equal(mail.subject, "Sie stehen auf der Uplift-Warteliste");
  assert.match(mail.htmlContent, /You are on the Uplift waitlist/);
  assert.match(mail.htmlContent, /You got this mail because you joined the Uplift waitlist/);
  assert.match(mail.htmlContent, /To stop these mails/);
  assert.ok(mail.htmlContent.includes("href=\"mailto:signtouplift@gmail.com?subject=Unsubscribe%20Uplift\""));
  assert.doesNotMatch(mail.htmlContent, /\{\{ \./);
});

test("a missing account is made first, then the same link call runs again", async () => {
  resetMailKeyCache();
  let generateCount = 0;
  const order = [];
  const { fetchImpl } = fakeServices({
    generate: () => {
      generateCount += 1;
      order.push(`generate-${generateCount}`);
      if (generateCount === 1) return jsonResponse({ msg: "User not found" }, 404);
      return jsonResponse({ action_link: LINK, email_otp: "999999" });
    },
    users: () => {
      order.push("create-user");
      return jsonResponse({ id: "user-1" });
    },
  });

  const response = await handleMail(
    post({ email: "new@shop.de", kind: "magiclink" }),
    { env: env({ ...ENV, BREVO_API_KEY: "xkeysib-test" }), fetch: fetchImpl, hashEmail: async () => HASH },
  );
  assert.equal(response.status, 200);
  assert.deepEqual(order, ["generate-1", "create-user", "generate-2"]);
});

test("the fourth mail to one address in ten minutes is refused", async () => {
  resetMailKeyCache();
  const { calls, fetchImpl } = fakeServices({
    reserve: () => jsonResponse({ ok: false, reason: "rate", used: 3, retryAfter: 420 }),
  });
  const response = await handleMail(
    post({ email: "a@shop.de", kind: "recovery" }),
    { env: env({ ...ENV, BREVO_API_KEY: "xkeysib-test" }), fetch: fetchImpl, hashEmail: async () => HASH },
  );
  assert.equal(response.status, 429);
  const body = await response.json();
  assert.equal(body.error, "rate_limited");
  assert.equal(body.retryAfter, 420);
  assert.equal(calls.some((call) => call.url.endsWith("/generate_link")), false);
  assert.equal(calls.some((call) => call.url === BREVO_URL), false);
});

test("a Brevo refusal is a 502 with a plain sentence, and logs provider and mapped codes", async () => {
  resetMailKeyCache();
  const { fetchImpl } = fakeServices({
    brevo: () => jsonResponse({
      code: "unauthorized",
      message: "The sender email you're using is not valid.",
    }, 401),
  });
  const logged = [];
  const log = console.error;
  console.error = (...args) => logged.push(args.map(String).join(" "));
  let response;
  try {
    response = await handleMail(
      post({ email: "a@shop.de" }),
      { env: env({ ...ENV, BREVO_API_KEY: "xkeysib_secret_test" }), fetch: fetchImpl, hashEmail: async () => HASH },
    );
  } finally {
    console.error = log;
  }
  const text = await response.text();
  assert.equal(response.status, 502);
  assert.deepEqual(JSON.parse(text), {
    error: "send_failed",
    message: "Mail stopped on our side. Try again later, or write to signtouplift@gmail.com.",
  });
  assert.equal(text.includes("sender email"), false, "provider words never reach the page");
  assert.equal(logged.length, 1, "one log line for one failure");
  const line = logged.join("\n");
  assert.match(line, /brevo refused 401/);
  assert.match(line, /provider=unauthorized/);
  assert.match(line, /mapped=send_failed/);
  assert.doesNotMatch(line, /sender email/i, "no provider message in the log");
  assert.doesNotMatch(line, /xkeysib_secret_test/, "the key never reaches the log");
  assert.equal(line.includes("a@shop.de"), false, "the address never reaches the log");
  assert.equal(line.includes(LINK.slice(0, 60)), false, "the link never reaches the log");
});

test("a Resend refusal in the fallback path is logged with its own name", async () => {
  resetMailKeyCache();
  const { fetchImpl } = fakeServices({
    secret: (url) => (url.includes("BREVO_API_KEY")
      ? jsonResponse([])
      : jsonResponse([{ name: "RESEND_API_KEY", value: "re_fallback" }])),
    resend: () => jsonResponse({ name: "validation_error", message: "You can only send testing emails." }, 403),
  });
  const logged = [];
  const log = console.error;
  console.error = (...args) => logged.push(args.map(String).join(" "));
  let response;
  try {
    response = await handleMail(
      post({ email: "a@shop.de" }),
      { env: env(ENV), fetch: fetchImpl, hashEmail: async () => HASH },
    );
  } finally {
    console.error = log;
  }
  assert.equal(response.status, 502);
  assert.match(logged.join("\n"), /resend refused 403/);
});

test("the limit lives in 0022: a hashed log, 3 in 600 seconds, service role only", async () => {
  const sql = await read("supabase/migrations/0022_upl_mail_log.sql");
  assert.match(sql, /create table if not exists public\.upl_mail_log/);
  assert.match(sql, /email_hash text not null/);
  assert.match(sql, /created_at timestamptz not null default now\(\)/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on public\.upl_mail_log from anon, authenticated/);
  assert.match(sql, /p_window_seconds int default 600/);
  assert.match(sql, /p_max int default 3/);
  assert.match(sql, /if used >= p_max then/);
  assert.match(sql, /grant execute on function public\.upl_mail_reserve\(text, text, int, int\) to service_role/);
});

test("0023 adds the provider column to the same log, and stamps only Brevo or Resend", async () => {
  const sql = await read("supabase/migrations/0023_upl_mail_provider.sql");
  assert.match(sql, /alter table public\.upl_mail_log/);
  assert.match(sql, /add column if not exists provider text not null default 'resend'/);
  assert.match(sql, /check \(provider in \('brevo', 'resend'\)\)/);
  assert.match(sql, /grant select, update on public\.upl_mail_log to service_role/);
});

test("the mail module ships the four files in mail/ unchanged", async () => {
  const files = {
    magiclink: "mail/magic-link.html",
    recovery: "mail/password-recovery.html",
    invite: "mail/invite.html",
    waitlist: "mail/waitlist.html",
    build: "mail/build-complete.html",
  };
  for (const [kind, file] of Object.entries(files)) {
    assert.equal(MAIL_TEMPLATES[kind], await read(file), `${file} is the source of the ${kind} mail`);
    if (kind === "magiclink" || kind === "recovery" || kind === "invite") {
      assert.ok(MAIL_TEMPLATES[kind].includes("{{ .ConfirmationURL }}"), `${file} keeps the link slot`);
    }
    if (kind === "build") assert.ok(MAIL_TEMPLATES[kind].includes("{{ .BuildURL }}"), `${file} keeps the page link slot`);
  }
  assert.match(MAIL_TEMPLATES.waitlist, /You are on the Uplift waitlist/);

  const generated = await read("supabase/functions/upl-mail/index.ts");
  assert.match(generated, /GENERATED FILE/);
  assert.match(generated, /Your Uplift sign-in code/);
  assert.match(generated, /Your Uplift page is ready/);
  assert.match(generated, /Set a new password/);
  assert.match(generated, /You are invited to Uplift/);
  assert.match(generated, /You are on the Uplift waitlist/);
  assert.match(generated, /Deno\.serve/);
  assert.match(generated, /upl_secrets/, "the bundled function reads the locked table");
  assert.match(generated, /BREVO_API_KEY/, "the bundled function reads the Brevo key first");
  assert.match(generated, /api\.brevo\.com\/v3\/smtp\/email/, "the bundled function sends with Brevo");
  assert.doesNotMatch(generated, /^import /m, "the edge file is one file");
});

test("the mail is a light cream sheet with a gold line, on purpose", async () => {
  for (const file of ["mail/magic-link.html", "mail/password-recovery.html", "mail/invite.html", "mail/waitlist.html", "mail/confirm-signup.html"]) {
    const html = await read(file);
    assert.doesNotMatch(html, /#000000|#14110f|dark only/i, `${file} is light, not black`);
    // One cream sheet: the page, the wrapping table and the outer cell.
    assert.match(html, /<body style="margin:0;padding:0;background:#f6f1e4;">/, `${file} paints the body cream`);
    assert.match(
      html,
      /<table role="presentation" width="100%"[^>]*bgcolor="#f6f1e4" style="background:#f6f1e4;">/,
      `${file} carries the attribute and the style on the wrapping table`,
    );
    assert.match(
      html,
      /<td align="center" bgcolor="#f6f1e4" style="padding:28px 12px;background:#f6f1e4;">/,
      `${file} carries the attribute and the style on the outer cell`,
    );
    // The card carries its own cream and its own gold line.
    assert.match(
      html,
      /<td bgcolor="#f6f1e4" style="background:#f6f1e4;border:1px solid #c9a75e;border-radius:16px;/,
      `${file} paints the card cell cream with a gold border`,
    );
    // Phone mail apps must not invert it to dark.
    assert.match(html, /<meta name="color-scheme" content="light only">/, `${file} asks for light only`);
    assert.match(html, /<meta name="supported-color-schemes" content="light only">/, `${file} declares light only`);
    // Flat solid colours only: mail apps drop the rest.
    assert.doesNotMatch(html, /rgba\(|linear-gradient|radial-gradient|backdrop-filter|opacity:/i, `${file} uses flat solid colours`);
    // Deep ink heading, gold eyebrow, body ink, small print, gold links.
    assert.match(html, /color:#14100a;letter-spacing:0.04em;">Uplift/, `${file} keeps the wordmark in deep ink`);
    assert.match(html, /font-weight:bold;color:#8a6c25;letter-spacing:0.14em;/, `${file} keeps the gold eyebrow`);
    assert.match(html, /font-size:26px;line-height:1.25;font-weight:bold;color:#14100a;">/, `${file} keeps the heading in deep ink`);
    assert.match(html, /font-size:15px;line-height:1.6;color:#3a3428;">/, `${file} keeps the body ink`);
    assert.match(html, /font-size:11px;line-height:1.6;color:#6f6759;/, `${file} keeps the footer ink`);
    if (file !== "mail/magic-link.html") {
      assert.match(html, /style="color:#8a6c25;text-decoration:underline;">/, `${file} keeps gold underlined links`);
    }
    if (file !== "mail/waitlist.html") {
      // Solid gold pill with the deep ink label.
      assert.match(html, /<td style="background:#c9a75e;border-radius:999px;">/, `${file} keeps the gold pill`);
      assert.match(html, /font-weight:bold;color:#14100a;text-decoration:none;border-radius:999px;">/, `${file} keeps the dark button label`);
    }
  }
});

test("the recovery mail fills the code, or drops that line without one", () => {
  const withCode = fillTemplate(MAIL_TEMPLATES.recovery, { link: LINK, email: "a@shop.de", token: "654321" });
  assert.ok(withCode.includes("654321"));
  assert.doesNotMatch(withCode, /\{\{ \./);
  assert.ok(withCode.includes(`href="${LINK}"`));

  const withoutCode = fillTemplate(MAIL_TEMPLATES.recovery, { link: LINK, email: "a@shop.de" });
  assert.doesNotMatch(withoutCode, /\{\{ \./);
  assert.doesNotMatch(withoutCode, /Or type this code/);
  assert.ok(withoutCode.includes("Set a new password"), "the rest of the design stays");
});

test("the site calls upl-mail first and keeps the Supabase call as the fallback", async () => {
  const auth = await read("docs/assets/js/auth.js");
  const config = await read("docs/assets/js/config.js");

  assert.match(config, /export const MAIL_ENDPOINT = `\$\{SUPABASE_URL\}\/functions\/v1\/upl-mail`;/);
  assert.match(auth, /export async function requestMail\(\{ email, kind = "magiclink" \}\)/);
  assert.match(auth, /payload\?\.ok === true/);

  const slice = (start, end) => auth.slice(auth.indexOf(start), auth.indexOf(end));

  const magic = slice("export async function sendMagicLink", "export async function inviteByEmail");
  assert.match(magic, /if \(await requestMail\(\{ email, kind: "magiclink" \}\)\) return \{ ok: true, mail: true \};/);
  assert.ok(
    magic.indexOf('kind: "magiclink"') < magic.indexOf("/otp?redirect_to="),
    "the function is tried before Supabase",
  );

  const reset = slice("export async function resetPasswordForEmail", "export async function updatePassword");
  assert.match(reset, /if \(await requestMail\(\{ email, kind: "recovery" \}\)\) return \{ ok: true, mail: true \};/);
  assert.ok(reset.indexOf('kind: "recovery"') < reset.indexOf("/recover?redirect_to="));

  const invite = slice("export async function inviteByEmail", "export async function signInGithub");
  assert.match(invite, /if \(await requestMail\(\{ email, kind: "invite" \}\)\) return \{ ok: true, mail: true \};/);
  assert.match(invite, /return sendMagicLink\(\{ email \}\);/);
});

test("the three forms hand their copy on: sign-in, reset and invite", async () => {
  const signin = await read("docs/assets/js/signin.js");
  const account = await read("docs/assets/js/account.js");
  const reset = await read("docs/assets/js/reset.js");

  assert.match(signin, /await sendMagicLink\(\{ email \}\);\s*setStatus\(t\("magicSent"\)\);/);
  assert.match(signin, /await resetPasswordForEmail\(\{ email \}\);\s*clearActions\(\);\s*setStatus\(t\("resetSent"\)\);/);
  assert.match(account, /await sendMagicLink\(\{ email, referredBy: storedReferral\(\) \}\);/);
  assert.match(account, /await resetPasswordForEmail\(\{ email \}\);/);
  assert.match(reset, /await resetPasswordForEmail\(\{ email \}\);\s*setStatus\(el\.requestStatus, t\.sent\);/);
});
