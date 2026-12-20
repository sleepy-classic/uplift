// Uplift — piece 72: a failed sign-in mail gives the page one plain sentence.
// The provider's words stay in the provider, the log has both codes once, and
// the day counter stops sign-in mail at 251.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  MAIL_DAY_GUARD,
  MAIL_ERROR_CODES,
  MAIL_ERROR_MESSAGES,
  handleMail,
  mailErrorMessage,
  mapMailError,
  resetMailKeyCache,
} from "../shared/mail.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

const LINK = "https://project.test/auth/v1/verify?token=abc123&type=magiclink&redirect_to=https%3A%2F%2Fuplift.test%2Faccount";
const BREVO_URL = "https://api.brevo.com/v3/smtp/email";
const RESEND_URL = "https://api.resend.com/emails";
const API_KEY = "xkeysib-sentinel-never-print";
const RESEND_KEY = "re_sentinel-never-print";
const HASH = "b".repeat(64);
const ENV = {
  SUPABASE_URL: "https://project.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-test",
};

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

function fakeServices(overrides = {}) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const target = String(url);
    calls.push({ url: target, init });
    if (target.includes("/rest/v1/upl_secrets?")) {
      if (overrides.secret) return overrides.secret(target);
      return jsonResponse([]);
    }
    if (target.endsWith("/rest/v1/rpc/upl_mail_reserve")) {
      return overrides.reserve ? overrides.reserve() : jsonResponse({ ok: true, used: 1, id: 7 });
    }
    if (target.endsWith("/rest/v1/rpc/upl_mail_day_take")) {
      return overrides.day ? overrides.day() : jsonResponse({ ok: true, sent: 1, limit: MAIL_DAY_GUARD });
    }
    if (target.includes("/rest/v1/upl_mail_log?")) {
      return new Response(null, { status: 204 });
    }
    if (target.endsWith("/auth/v1/admin/users")) {
      return jsonResponse({ id: "user-1" });
    }
    if (target.endsWith("/auth/v1/admin/generate_link")) {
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

async function sendWith({ provider = "brevo", ...overrides }) {
  resetMailKeyCache();
  const { calls, fetchImpl } = fakeServices(overrides);
  const logged = [];
  const log = console.error;
  console.error = (...args) => logged.push(args.map(String).join(" "));
  let response;
  try {
    const values = provider === "brevo"
      ? { ...ENV, BREVO_API_KEY: API_KEY }
      : { ...ENV, RESEND_API_KEY: RESEND_KEY };
    response = await handleMail(
      post({ email: "owner@shop.de", kind: "magiclink" }),
      { env: env(values), fetch: fetchImpl, hashEmail: async () => HASH },
    );
    const text = await response.text();
    return { response, text, parsed: JSON.parse(text), calls, logged };
  } finally {
    console.error = log;
  }
}

test("every provider answer maps to the right code and plain sentence", () => {
  const rows = [
    ["account_under_validation", 400, "account_under_validation"],
    ["not_enough_credits", 402, "not_enough_credits"],
    ["daily_limit_near", 400, "daily_limit_near"],
    ["daily_limit_reached", 400, "daily_limit_near"],
    ["too_many_requests", 429, "rate_limited"],
    ["whatever_code", 429, "rate_limited"],
    ["unauthorized", 401, "send_failed"],
    ["validation_error", 403, "send_failed"],
    ["", 500, "send_failed"],
  ];
  for (const [providerCode, status, expected] of rows) {
    assert.equal(mapMailError(providerCode, status), expected, `${providerCode}/${status}`);
  }
  assert.deepEqual([...MAIL_ERROR_CODES].sort(), [
    "account_under_validation",
    "daily_limit_near",
    "not_enough_credits",
    "rate_limited",
    "send_failed",
  ]);
  assert.equal(
    mailErrorMessage("account_under_validation"),
    "Mail is not switched on yet. Write to signtouplift@gmail.com and I will send your code.",
  );
  assert.equal(
    mailErrorMessage("not_enough_credits"),
    "Today's mail is used up. Try again tomorrow, or write to signtouplift@gmail.com.",
  );
  assert.equal(
    mailErrorMessage("rate_limited"),
    "Too many tries just now. Wait a minute, then ask for a new code.",
  );
  assert.equal(mailErrorMessage("daily_limit_near"), mailErrorMessage("not_enough_credits"));
  for (const code of MAIL_ERROR_CODES) {
    const sentence = MAIL_ERROR_MESSAGES[code];
    assert.ok(sentence.length > 20, `${code} has a sentence`);
    assert.doesNotMatch(sentence, /invalid|please/i, `${code} follows the copy rules`);
    assert.doesNotMatch(sentence, /\b\d+\b/, `${code} has no number the customer cannot use`);
  }
});

test("provider refusals return our code and sentence, never the provider text or key", async () => {
  const cases = [
    {
      name: "under validation",
      provider: "brevo",
      status: 400,
      answer: { code: "account_under_validation", message: "Your account is under validation." },
      providerCode: "account_under_validation",
      code: "account_under_validation",
      http: 503,
    },
    {
      name: "no credits",
      provider: "brevo",
      status: 402,
      answer: { code: "not_enough_credits", message: "Insufficient credits on this account." },
      providerCode: "not_enough_credits",
      code: "not_enough_credits",
      http: 503,
    },
    {
      name: "daily limit near",
      provider: "brevo",
      status: 400,
      answer: { code: "daily_limit_near", message: "The daily limit is near." },
      providerCode: "daily_limit_near",
      code: "daily_limit_near",
      http: 503,
    },
    {
      name: "rate limited",
      provider: "brevo",
      status: 429,
      answer: { code: "too_many_requests", message: "API call rate limit exceeded" },
      providerCode: "too_many_requests",
      code: "rate_limited",
      http: 429,
    },
    {
      name: "unknown provider failure",
      provider: "brevo",
      status: 401,
      answer: { code: "unauthorized", message: "The sender email you're using is not valid." },
      providerCode: "unauthorized",
      code: "send_failed",
      http: 502,
    },
    {
      name: "Resend fallback failure",
      provider: "resend",
      status: 403,
      answer: { name: "validation_error", message: "You can only send testing emails." },
      providerCode: "validation_error",
      code: "send_failed",
      http: 502,
    },
  ];

  for (const item of cases) {
    const overrides = {};
    if (item.provider === "brevo") overrides.brevo = () => jsonResponse(item.answer, item.status);
    else {
      overrides.secret = (url) => (url.includes("BREVO_API_KEY")
        ? jsonResponse([])
        : jsonResponse([{ name: "RESEND_API_KEY", value: RESEND_KEY }]));
      overrides.resend = () => jsonResponse(item.answer, item.status);
    }
    const { response, text, parsed, logged } = await sendWith({ provider: item.provider, ...overrides });
    assert.equal(response.status, item.http, item.name);
    assert.equal(parsed.error, item.code, item.name);
    assert.equal(parsed.message, MAIL_ERROR_MESSAGES[item.code], item.name);
    assert.equal(text.includes(item.answer.message), false, `${item.name}: provider text never reaches the page`);
    assert.equal(logged.length, 1, `${item.name}: one log line`);
    const line = logged[0];
    assert.match(line, new RegExp(`provider=${item.providerCode}`), `${item.name}: provider code is logged`);
    assert.match(line, new RegExp(`mapped=${item.code}`), `${item.name}: mapped code is logged`);
    assert.equal((line.match(new RegExp(`mapped=${item.code}`, "g")) || []).length, 1, `${item.name}: mapped once`);
    assert.equal(line.includes(API_KEY), false, `${item.name}: no key in the log`);
    assert.equal(line.includes(RESEND_KEY), false, `${item.name}: no fallback key in the log`);
    assert.equal(line.includes("owner@shop.de"), false, `${item.name}: no address in the log`);
  }
});

test("the day counter blocks a sign-in mail at 251 before Auth or the provider", async () => {
  assert.equal(MAIL_DAY_GUARD, 250);
  const { response, parsed, calls, logged } = await sendWith({
    day: () => jsonResponse({ ok: true, sent: 251, limit: MAIL_DAY_GUARD }),
  });
  assert.equal(response.status, 503);
  assert.equal(parsed.error, "daily_limit_near");
  assert.equal(
    parsed.message,
    "Today's mail is used up. Try again tomorrow, or write to signtouplift@gmail.com.",
  );
  assert.equal(calls.some((call) => call.url.endsWith("/auth/v1/admin/generate_link")), false, "no link is built");
  assert.equal(calls.some((call) => call.url === BREVO_URL), false, "nothing goes to the provider");
  assert.equal(logged.length, 1);
  assert.match(logged[0], /mapped=daily_limit_near/);
  assert.equal(logged[0].includes(API_KEY), false, "no key in the log");
  assert.equal(logged[0].includes("owner@shop.de"), false, "no address in the log");

  const dayCall = calls.find((call) => call.url.endsWith("/rest/v1/rpc/upl_mail_day_take"));
  assert.ok(dayCall, "the day counter is used");
  assert.equal(JSON.parse(dayCall.init.body).p_limit, 250);

  const sql = await read("supabase/migrations/0026_upl_mail_day.sql");
  assert.match(sql, /create table if not exists public\.upl_mail_day/);
  assert.match(sql, /create or replace function public\.upl_mail_day_take/);
  assert.match(sql, /if v_count > v_limit then/);
  assert.match(sql, /'daily_limit_near'/);
});

test("the day counter allows a send on a count of 250", async () => {
  const { response, parsed, calls } = await sendWith({
    day: () => jsonResponse({ ok: true, sent: 250, limit: MAIL_DAY_GUARD }),
  });
  assert.equal(response.status, 200);
  assert.deepEqual(parsed, { ok: true, kind: "magiclink", provider: "brevo" });
  assert.equal(calls.some((call) => call.url === BREVO_URL), true);
});

test("the sign-in client shows the sentence and does not fall back to Supabase", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify({
      error: "rate_limited",
      message: MAIL_ERROR_MESSAGES.rate_limited,
      retryAfter: 60,
    }), { status: 429, headers: { "content-type": "application/json" } });
  };
  try {
    const auth = await import("../docs/assets/js/auth.js");
    await assert.rejects(
      () => auth.sendMagicLink({ email: "owner@shop.de" }),
      (error) => {
        assert.equal(error.name, "AuthError");
        assert.equal(error.code, "rate_limited");
        assert.equal(error.message, MAIL_ERROR_MESSAGES.rate_limited);
        return true;
      },
    );
    assert.equal(calls.length, 1, "no Supabase fallback after a named mail failure");
    assert.match(calls[0].url, /\/functions\/v1\/upl-mail$/);
    assert.equal(calls.some((call) => call.url.includes("/otp?")), false);

    const authSource = await read("docs/assets/js/auth.js");
    const signin = await read("docs/assets/js/signin.js");
    const account = await read("docs/assets/js/account.js");
    for (const code of ["account_under_validation", "not_enough_credits", "rate_limited", "daily_limit_near", "send_failed"]) {
      assert.ok(authSource.includes(code), `${code} is listed on the page`);
    }
    assert.match(authSource, /if \(code && payload\?\.message\)/);
    assert.match(authSource, /export function mailErrorText\(error\)/);
    assert.match(authSource, /error\?\.mail/);
    assert.match(authSource, /\(error\?\.message \|\| ""\)\.trim\(\)/);
    assert.match(signin, /if \(mailText\) return mailText;/);
    assert.match(signin, /mailErrorText\(error\)/);
    assert.match(account, /if \(mailText\) return mailText;/);
    assert.match(account, /mailErrorText\(error\)/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
