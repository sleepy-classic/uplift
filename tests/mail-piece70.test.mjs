// Uplift — piece 70: every mail send path uses one shared sender, carries
// the Uplift display name and the real reply-to, and the sign-in code mail
// states the code once and its real validity in minutes.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  MAIL_CODE_TTL_MINUTES,
  MAIL_CODE_TTL_SECONDS,
  MAIL_HELP_EMAIL,
  MAIL_IDENTITY,
  MAIL_KINDS,
  MAIL_REPLY_TO,
  MAIL_SENDER,
  MAIL_SENDER_NAME,
  MAIL_SUBJECTS,
  composeMail,
  handleMail,
  mailPayload,
  normalizeKind,
  resetMailKeyCache,
  subjectFor,
} from "../shared/mail.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");
const BREVO_URL = "https://api.brevo.com/v3/smtp/email";
const RESEND_URL = "https://api.resend.com/emails";
const ENV = {
  SUPABASE_URL: "https://project.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-test",
};
const HASH = "b".repeat(64);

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
    if (target.includes("/rest/v1/upl_secrets?")) return overrides.secret ? overrides.secret(target) : jsonResponse([]);
    if (target.endsWith("/rest/v1/rpc/upl_mail_reserve")) return overrides.reserve ? overrides.reserve() : jsonResponse({ ok: true, used: 1, id: 9 });
    if (target.includes("/rest/v1/upl_mail_log?")) return new Response(null, { status: 204 });
    if (target.endsWith("/auth/v1/admin/users")) return jsonResponse({ id: "user-1" });
    if (target.endsWith("/auth/v1/admin/generate_link")) {
      return jsonResponse({ action_link: "https://project.test/auth/v1/verify?token=link-token&type=magiclink", email_otp: "123456" });
    }
    if (target === BREVO_URL) return overrides.brevo ? overrides.brevo(calls) : jsonResponse({ messageId: "mail-1" }, 201);
    if (target === RESEND_URL) return overrides.resend ? overrides.resend(calls) : jsonResponse({ id: "mail-1" });
    throw new Error(`unexpected call ${target}`);
  };
  return { calls, fetchImpl };
}

async function sendBody(kind, provider, lang = "en") {
  resetMailKeyCache();
  const { calls, fetchImpl } = fakeServices({
    secret: provider === "resend"
      ? (url) => (url.includes("BREVO_API_KEY")
        ? jsonResponse([])
        : jsonResponse([{ name: "RESEND_API_KEY", value: "re_fallback" }]))
      : undefined,
  });
  const values = provider === "brevo"
    ? { ...ENV, BREVO_API_KEY: "xkeysib-test" }
    : ENV;
  const response = await handleMail(
    post({ email: "owner@shop.de", kind, lang, url: "https://uplift-nro00c.freebuff.site/s/demo" }),
    { env: env(values), fetch: fetchImpl, hashEmail: async () => HASH },
  );
  assert.equal(response.status, 200);
  const mailCall = calls.find((call) => call.url === (provider === "brevo" ? BREVO_URL : RESEND_URL));
  assert.ok(mailCall, `${kind} uses ${provider}`);
  return { raw: mailCall, payload: JSON.parse(mailCall.init.body), calls };
}

function noDecorativeSubject(subject) {
  assert.equal(typeof subject, "string");
  assert.ok(subject.trim().length > 0);
  assert.doesNotMatch(subject, /[!！]/);
  assert.doesNotMatch(subject, /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}]/u, "no emoji or symbol");
  assert.doesNotMatch(subject, /[\u{2500}-\u{257F}\u{2580}-\u{259F}]/u, "no box characters");
  assert.doesNotMatch(subject, /[\u{2500}-\u{257F}]/u);
}

test("the shared sender configuration is one source and the old copies are gone", async () => {
  assert.equal(MAIL_SENDER_NAME, "Uplift");
  assert.equal(MAIL_SENDER.name, "Uplift");
  assert.equal(MAIL_SENDER.replyTo, "signtouplift@gmail.com");
  assert.equal(MAIL_REPLY_TO, "signtouplift@gmail.com");
  assert.equal(MAIL_HELP_EMAIL, "signtouplift@gmail.com");
  assert.ok(MAIL_KINDS.includes("magiclink"));
  assert.ok(MAIL_KINDS.includes("build"));
  assert.equal(normalizeKind("build"), "build");

  const shared = await read("shared/mail.js");
  assert.match(shared, /export const MAIL_SENDER = Object\.freeze\(/);
  assert.match(shared, /export function mailPayload\(/);
  assert.match(shared, /sender:\s*\{\s*name:\s*MAIL_SENDER_NAME/);
  assert.match(shared, /replyTo:\s*\{\s*email:\s*MAIL_REPLY_TO/);
  assert.match(shared, /reply_to:\s*MAIL_REPLY_TO/);

  const generated = await read("supabase/functions/upl-mail/index.ts");
  assert.match(generated, /MAIL_SENDER_NAME\s*=\s*"Uplift"/);
  assert.match(generated, /MAIL_REPLY_TO\s*=\s*"signtouplift@gmail\.com"/);
  assert.match(generated, /function mailPayload\(/);
  assert.match(generated, /sender:\s*\{\s*name:\s*MAIL_SENDER_NAME/);

  for (const name of ["upl-upgrade", "upl-build", "upl-publish", "upl-card", "upl-assistant"]) {
    const source = await read(`supabase/functions/${name}/index.ts`);
    assert.doesNotMatch(source, /api\.brevo\.com\/v3\/smtp\/email/, `${name} has no private Brevo sender copy`);
    assert.doesNotMatch(source, /sender:\s*\{\s*name:\s*"Uplift"/, `${name} has no private sender copy`);
  }
});

test("every magiclink send path builds the right payload with the code once and real expiry", async () => {
  assert.equal(MAIL_CODE_TTL_SECONDS, 3600);
  assert.equal(MAIL_CODE_TTL_MINUTES, 60);
  for (const provider of ["brevo", "resend"]) {
    for (const lang of ["en", "de"]) {
      const { payload } = await sendBody("magiclink", provider, lang);
      const subject = payload.subject;
      noDecorativeSubject(subject);
      assert.ok(subject.includes("Uplift"), "subject names Uplift");
      const expectedSubject = lang === "de" ? "Dein Uplift-Anmeldecode" : "Your Uplift sign-in code";
      assert.equal(subject, expectedSubject);
      assert.equal(subjectFor("magiclink", lang), expectedSubject);
      assert.ok(MAIL_SUBJECTS.magiclink[lang] === expectedSubject);

      const html = provider === "brevo" ? payload.htmlContent : payload.html;
      assert.equal((html.match(/123456/g) || []).length, 1, "the sign-in code appears exactly once");
      assert.match(html, /font-family:'Courier New',Courier,monospace/);
      assert.match(html, /letter-spacing:0\.18em/);
      assert.match(html, new RegExp(`valid for ${MAIL_CODE_TTL_MINUTES} minutes`));
      assert.match(html, new RegExp(`Der Code ist ${MAIL_CODE_TTL_MINUTES} Minuten gültig\\.`));
      assert.match(html, /ignore this mail/i);
      assert.ok(html.includes(MAIL_IDENTITY), "the exact identity line is in the body");

      if (provider === "brevo") {
        assert.equal(payload.sender.name, "Uplift");
        assert.deepEqual(payload.replyTo, { email: "signtouplift@gmail.com" });
        assert.equal(payload.to[0].email, "owner@shop.de");
      } else {
        assert.equal(payload.from, "Uplift <onboarding@resend.dev>");
        assert.equal(payload.reply_to, "signtouplift@gmail.com");
      }
    }
  }
});

test("each build-complete send path has the identity line, help line and reply-to", async () => {
  for (const provider of ["brevo", "resend"]) {
    const { payload } = await sendBody("build", provider, "en");
    noDecorativeSubject(payload.subject);
    assert.equal(payload.subject, "Your Uplift page is ready");
    const html = provider === "brevo" ? payload.htmlContent : payload.html;
    assert.ok(html.includes(MAIL_IDENTITY), "the build mail has the exact identity line");
    assert.match(html, /For help, write to/);
    assert.ok(html.includes("signtouplift@gmail.com"), "the help line names the real inbox");
    assert.ok(html.includes("Open your page"));
    assert.ok(html.includes("https://uplift-nro00c.freebuff.site/s/demo"));
    if (provider === "brevo") {
      assert.equal(payload.sender.name, "Uplift");
      assert.deepEqual(payload.replyTo, { email: "signtouplift@gmail.com" });
    } else {
      assert.equal(payload.from, "Uplift <onboarding@resend.dev>");
      assert.equal(payload.reply_to, "signtouplift@gmail.com");
    }
  }
});

test("the shared payload builder and plain text copy hold the same standards", () => {
  const composed = composeMail({
    kind: "magiclink",
    lang: "en",
    email: "owner@shop.de",
    link: "https://example.test/sign-in",
    token: "654321",
  });
  noDecorativeSubject(composed.subject);
  assert.equal(composed.subject, "Your Uplift sign-in code");
  assert.equal((composed.html.match(/654321/g) || []).length, 1);
  assert.equal((composed.plainText.match(/654321/g) || []).length, 1);
  assert.match(composed.plainText, /valid for 60 minutes/);
  assert.ok(composed.plainText.includes(MAIL_IDENTITY));

  const build = composeMail({
    kind: "build",
    lang: "en",
    email: "owner@shop.de",
    buildUrl: "https://uplift-nro00c.freebuff.site/s/demo",
  });
  noDecorativeSubject(build.subject);
  assert.ok(build.plainText.includes(MAIL_IDENTITY));
  assert.ok(build.plainText.includes("For help, write to signtouplift@gmail.com."));

  for (const provider of ["brevo", "resend"]) {
    const payload = mailPayload({ provider, email: "owner@shop.de", subject: build.subject, html: build.html });
    if (provider === "brevo") {
      assert.equal(payload.sender.name, "Uplift");
      assert.equal(payload.replyTo.email, "signtouplift@gmail.com");
    } else {
      assert.equal(payload.from, "Uplift <onboarding@resend.dev>");
      assert.equal(payload.reply_to, "signtouplift@gmail.com");
    }
  }
});
