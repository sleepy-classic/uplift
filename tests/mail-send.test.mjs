// Uplift — the mail function. The link comes from Auth, the design comes from
// mail/, Resend sends it, and the address is limited to 3 mails in 10 minutes.
// The key comes from the environment first, then from the locked table. The
// site tries this function first and keeps the Supabase call as a fallback.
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

/** A fetch that records every call and answers the four services. */
function fakeServices(overrides = {}) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const target = String(url);
    calls.push({ url: target, init });
    if (target.includes("/rest/v1/upl_secrets?")) {
      return overrides.secret ? overrides.secret() : jsonResponse([]);
    }
    if (target.endsWith("/rest/v1/rpc/upl_mail_reserve")) {
      return overrides.reserve ? overrides.reserve() : jsonResponse({ ok: true, used: 1, id: 1 });
    }
    if (target.endsWith("/auth/v1/admin/users")) {
      return overrides.users ? overrides.users() : jsonResponse({ id: "user-1" });
    }
    if (target.endsWith("/auth/v1/admin/generate_link")) {
      if (overrides.generate) return overrides.generate(calls);
      return jsonResponse({ action_link: LINK, email_otp: "123456", verification_type: "magiclink" });
    }
    if (target === "https://api.resend.com/emails") {
      return overrides.resend ? overrides.resend(calls) : jsonResponse({ id: "mail-1" });
    }
    throw new Error(`unexpected call ${target}`);
  };
  return { calls, fetchImpl };
}

function countCalls(calls, match) {
  return calls.filter((call) => call.url.includes(match)).length;
}

test("one POST sends the mail/ design with the action link from Auth", async () => {
  resetMailKeyCache();
  const { calls, fetchImpl } = fakeServices();
  const logged = [];
  const log = console.error;
  console.error = (...args) => logged.push(args.map(String).join(" "));
  try {
    const response = await handleMail(
      post({ email: "Owner@Shop.de", kind: "magiclink", lang: "de" }),
      { env: env({ ...ENV, RESEND_API_KEY: "re_test_key" }), fetch: fetchImpl, hashEmail: async () => HASH },
    );
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, kind: "magiclink" });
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

  const mailCall = calls.find((call) => call.url === "https://api.resend.com/emails");
  assert.equal(mailCall.init.headers.authorization, "Bearer re_test_key");
  const mail = JSON.parse(mailCall.init.body);
  assert.equal(mail.from, "Uplift <onboarding@resend.dev>");
  assert.deepEqual(mail.to, ["owner@shop.de"]);
  assert.equal(mail.subject, "Dein Uplift-Anmeldelink");
  assert.equal(
    mail.html,
    fillTemplate(MAIL_TEMPLATES.magiclink, { link: LINK, email: "owner@shop.de", token: "123456" }),
    "the body is the mail/ file with the link and the address in place",
  );
  assert.match(mail.html, /Come back to Uplift/);
  assert.match(mail.html, /#e8c766/, "the gold design is untouched");
  assert.ok(mail.html.includes(`href="${LINK}"`), "the button points at the action link");
  assert.doesNotMatch(mail.html, /\{\{ \./, "no template variable is left");

  assert.equal(countCalls(calls, "/rest/v1/upl_secrets?"), 0, "the environment wins, so the table is not read");
  assert.deepEqual(logged, [], "nothing is logged, so the link and the key stay out of the logs");
});

test("the environment secret wins and the locked table is never read", async () => {
  resetMailKeyCache();
  const { calls, fetchImpl } = fakeServices({
    secret: () => jsonResponse([{ value: "re_from_table" }]),
  });
  const response = await handleMail(
    post({ email: "a@shop.de" }),
    { env: env({ ...ENV, RESEND_API_KEY: "re_from_env" }), fetch: fetchImpl, hashEmail: async () => HASH },
  );
  assert.equal(response.status, 200);
  assert.equal(countCalls(calls, "/rest/v1/upl_secrets?"), 0);
  const mailCall = calls.find((call) => call.url === "https://api.resend.com/emails");
  assert.equal(mailCall.init.headers.authorization, "Bearer re_from_env");
});

test("with no environment secret the table key is used, and read only once", async () => {
  resetMailKeyCache();
  const { calls, fetchImpl } = fakeServices({
    secret: () => jsonResponse([{ name: "RESEND_API_KEY", value: "re_from_table" }]),
  });
  const deps = { env: env(ENV), fetch: fetchImpl, hashEmail: async () => HASH };

  const first = await handleMail(post({ email: "a@shop.de" }), deps);
  assert.equal(first.status, 200);

  const second = await handleMail(post({ email: "a@shop.de" }), deps);
  assert.equal(second.status, 200);

  const lookups = calls.filter((call) => call.url.includes("/rest/v1/upl_secrets?"));
  assert.equal(lookups.length, 1, "the key is cached for the next request");
  assert.match(lookups[0].url, /name=eq\.RESEND_API_KEY/);
  assert.equal(lookups[0].init.headers.authorization, "Bearer service-test", "the table is read with the service role");

  const sends = calls.filter((call) => call.url === "https://api.resend.com/emails");
  assert.equal(sends.length, 2);
  for (const send of sends) assert.equal(send.init.headers.authorization, "Bearer re_from_table");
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
  assert.equal(countCalls(calls, "/rest/v1/upl_secrets?"), 1, "the table is asked once");
  assert.equal(countCalls(calls, "/generate_link"), 0, "no link is built without the key");
  assert.equal(countCalls(calls, "api.resend.com"), 0, "no mail is sent without the key");
});

test("English is the default subject and the default kind is magiclink", async () => {
  resetMailKeyCache();
  assert.equal(normalizeKind(""), "magiclink");
  assert.equal(normalizeKind(undefined), "magiclink");
  assert.equal(normalizeKind("Invite"), "invite");
  assert.equal(normalizeKind("other"), "");
  assert.equal(subjectFor("magiclink", "en"), "Your Uplift sign-in link");
  assert.equal(subjectFor("magiclink", "de"), "Dein Uplift-Anmeldelink");
  assert.equal(subjectFor("recovery", "de"), "Neues Uplift-Passwort");
  assert.equal(subjectFor("invite", "de"), "Einladung zu Uplift");
  assert.equal(subjectFor("recovery", "fr"), "Set a new Uplift password");

  const { calls, fetchImpl } = fakeServices();
  const response = await handleMail(
    post({ email: "a@shop.de" }),
    { env: env({ ...ENV, RESEND_API_KEY: "re_test" }), fetch: fetchImpl, hashEmail: async () => HASH },
  );
  assert.equal(response.status, 200);
  const mail = JSON.parse(calls.find((call) => call.url === "https://api.resend.com/emails").init.body);
  assert.equal(mail.subject, "Your Uplift sign-in link");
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
    { env: env({ ...ENV, RESEND_API_KEY: "re_test" }), fetch: fetchImpl, hashEmail: async () => HASH },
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
    { env: env({ ...ENV, RESEND_API_KEY: "re_test" }), fetch: fetchImpl, hashEmail: async () => HASH },
  );
  assert.equal(response.status, 429);
  const body = await response.json();
  assert.equal(body.error, "rate_limited");
  assert.equal(body.retryAfter, 420);
  assert.equal(calls.some((call) => call.url.endsWith("/generate_link")), false);
  assert.equal(calls.some((call) => call.url === "https://api.resend.com/emails"), false);
});

test("a Resend refusal is a 502 and its words reach the log, not the key", async () => {
  resetMailKeyCache();
  const { fetchImpl } = fakeServices({
    resend: () => jsonResponse({
      statusCode: 403,
      name: "validation_error",
      message: "You can only send testing emails to your own email address.",
    }, 403),
  });
  const logged = [];
  const log = console.error;
  console.error = (...args) => logged.push(args.map(String).join(" "));
  let response;
  try {
    response = await handleMail(
      post({ email: "a@shop.de" }),
      { env: env({ ...ENV, RESEND_API_KEY: "re_secret_test" }), fetch: fetchImpl, hashEmail: async () => HASH },
    );
  } finally {
    console.error = log;
  }
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { error: "send_failed" });
  const line = logged.join("\n");
  assert.match(line, /resend refused 403/);
  assert.match(line, /testing emails/);
  assert.doesNotMatch(line, /re_secret_test/, "the key never reaches the log");
  assert.equal(line.includes(LINK.slice(0, 60)), false, "the link never reaches the log");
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

test("the mail module ships the three files in mail/ unchanged", async () => {
  const files = {
    magiclink: "mail/magic-link.html",
    recovery: "mail/password-recovery.html",
    invite: "mail/invite.html",
  };
  for (const [kind, file] of Object.entries(files)) {
    assert.equal(MAIL_TEMPLATES[kind], await read(file), `${file} is the source of the ${kind} mail`);
    assert.ok(MAIL_TEMPLATES[kind].includes("{{ .ConfirmationURL }}"), `${file} keeps the link slot`);
  }

  const generated = await read("supabase/functions/upl-mail/index.ts");
  assert.match(generated, /GENERATED FILE/);
  assert.match(generated, /Come back to Uplift/);
  assert.match(generated, /Set a new password/);
  assert.match(generated, /You are invited to Uplift/);
  assert.match(generated, /Deno\.serve/);
  assert.match(generated, /upl_secrets/, "the bundled function reads the locked table");
  assert.doesNotMatch(generated, /^import /m, "the edge file is one file");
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
