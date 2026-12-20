// Uplift — piece 87: every customer failure keeps the typed work, says what
// happened with one next step in all five languages, and leaves a working button.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ALL_KEYS, addStrings, loadAllLanguages, tFor } from "../docs/assets/js/i18n.js";
import { BUILD_EXTRA } from "../docs/assets/js/i18n-build-extra.js";
import { handleBuild } from "../shared/build.js";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => readFile(path.join(root, file), "utf8");
const LANGS = ["en", "de", "es", "fr", "tr"];

await loadAllLanguages();
addStrings(BUILD_EXTRA);

function extractObject(source, marker, endMarker) {
  const start = source.indexOf(marker);
  assert.ok(start > -1, `missing ${marker}`);
  const open = source.indexOf("{", start);
  const end = source.indexOf(endMarker, open);
  assert.ok(open > -1 && end > open, `missing end for ${marker}`);
  return new Function(`return (${source.slice(open, end + 2)});`)();
}

const publishSource = await read("docs/assets/js/publish.js");
const signinSource = await read("docs/assets/js/signin.js");
const buildSource = await read("docs/assets/js/build.js");
const authSource = await read("docs/assets/js/auth.js");
const accountSource = await read("docs/assets/js/account.js");
const uiSource = await read("docs/assets/js/ui.js");
const appSource = await read("docs/assets/js/app.js");
const PUBLISH_WORDS = extractObject(publishSource, "const PUBLISH_WORDS =", "\n};\n\nfunction words");
const SIGNIN_STRINGS = Object.fromEntries(
  LANGS.map((lang) => [
    lang,
    Object.fromEntries(
      ALL_KEYS.filter((key) => key.startsWith("signin.")).map((key) => [key.slice("signin.".length), tFor(key, lang)]),
    ),
  ]),
);

function englishLeak(text, lang, label) {
  assert.ok(typeof text === "string" && text.trim().length > 20, `${lang}:${label} must be a full sentence`);
  if (lang !== "en") {
    assert.notEqual(text, PUBLISH_WORDS.en[label] || SIGNIN_STRINGS.en[label] || "", `${lang}:${label} must be translated`);
    assert.doesNotMatch(text, /Try again|Your |your |Press |Check |The |Your session|the site|email did not/i, `${lang}:${label} has leftover English: ${text}`);
  }
  assert.doesNotMatch(text, /\b[A-Z_]{4,}\b/, `${lang}:${label} carries no error code: ${text}`);
  assert.ok(!text.includes("!"), `${lang}:${label} has no exclamation mark`);
}

function assertBuildCopy(key, nextWord) {
  for (const lang of LANGS) {
    const text = tFor(key, lang);
    assert.ok(text.length > 20, `${lang}:${key} is present`);
    if (lang !== "en") assert.notEqual(text, tFor(key, "en"), `${lang}:${key} is translated`);
    assert.match(text, nextWord, `${lang}:${key} gives the next step`);
    assert.doesNotMatch(text, /\b[A-Z_]{4,}\b/, `${lang}:${key} carries no code`);
    assert.ok(!text.includes("!"), `${lang}:${key} has no exclamation mark`);
    if (lang !== "en") assert.doesNotMatch(text, /Try again|Your brief|Press |Your email/i, `${lang}:${key} has leftover English`);
  }
}

/* 1 — the chosen address is already taken */

test("taken address: plain words in five languages, name kept, check again works", () => {
  for (const lang of LANGS) {
    const w = PUBLISH_WORDS[lang];
    assert.ok(w, `${lang} publish words exist`);
    for (const key of ["taken", "errorTaken"]) {
      assert.ok(w[key].length > 20, `${lang}:${key} is present`);
      assert.match(w[key], /taken|belegt|ocup|prise|alınm|alındı/i, `${lang}:${key} says the address is taken`);
      assert.match(w[key], /another name|anderen Namen|otro nombre|autre nom|başka bir ad/i, `${lang}:${key} gives one next step`);
      englishLeak(w[key], lang, key);
    }
  }
  // The field is never cleared, field errors link with aria-invalid, and a
  // failed check shows a working Check this name again button.
  assert.match(publishSource, /setCheck\(checkFailure\(payload\), "error", true, checkFieldIssue\(payload\)\)/);
  assert.match(publishSource, /els\.input\.setAttribute\("aria-invalid", "true"\)/);
  assert.match(publishSource, /data-publish-retry hidden/);
  assert.match(publishSource, /els\.retry\?\.addEventListener\("click", \(\) => \{[\s\S]*?void checkSlug\(\);/);
  assert.doesNotMatch(publishSource.slice(publishSource.indexOf("async function checkSlug"), publishSource.indexOf("async function publish")), /els\.input\.value\s*=/);
  assert.match(publishSource, /els\.retry\.hidden = !\(state === "error" && !fieldError\)/);
});

/* 2 — the free plan limit is reached for the month */

test("monthly free plan limit: one month sentence in five languages, brief kept, build again usable", () => {
  assertBuildCopy("build.statusPlanLimit", /month|Monat|mes|mois|ay/i);
  for (const lang of LANGS) {
    const text = tFor("build.statusPlanLimit", lang);
    assert.match(text, /brief|Briefing|descripción|brief|kısa açıklama/i, `${lang} says the brief stays`);
    assert.match(text, /still|noch|sigue|toujours|duruyor/i, `${lang} says the brief is still there`);
  }
  assert.match(buildSource, /PLAN_LIMIT: "build\.statusPlanLimit"/);
  const onBuild = buildSource.slice(buildSource.indexOf("async function onBuild"), buildSource.indexOf('document.addEventListener("uplift:leave"'));
  assert.match(onBuild, /if \(els\.brief && !els\.brief\.value\) els\.brief\.value = briefInput;/);
  assert.match(onBuild, /if \(els\.submit\) els\.submit\.disabled = false;/);
});

/* 3 — the keep email does not send (mail API down or daily limit) */

function makeBackend(mailHandler) {
  const store = { rows: [], waitlist: [], mail: [] };
  let sequence = 0;
  const response = (payload, status = 200, headers = {}) => new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
  const fetchImpl = async (url, init = {}) => {
    const target = new URL(url);
    const method = (init.method || "GET").toUpperCase();
    const body = init.body ? JSON.parse(init.body) : null;
    if (target.pathname.endsWith("/rest/v1/upl_builds")) {
      if (method === "POST") {
        sequence += 1;
        const row = { id: `build-${sequence}`, created_at: new Date().toISOString(), ...body };
        store.rows.push(row);
        return response([row], 201);
      }
      if (method === "DELETE") return new Response("", { status: 200 });
      let rows = [...store.rows];
      const key = target.searchParams.get("build_key")?.replace("eq.", "");
      if (key) rows = rows.filter((row) => row.build_key === key);
      rows.sort((a, b) => Number(b.version) - Number(a.version));
      return response(rows);
    }
    if (target.pathname.endsWith("/rest/v1/upl_waitlist")) {
      if (method === "POST") store.waitlist.push(body);
      return new Response("", { status: 200 });
    }
    if (target.pathname.endsWith("/functions/v1/upl-mail")) {
      store.mail.push(body);
      return mailHandler(body);
    }
    return new Response("not found", { status: 404 });
  };
  return { store, fetchImpl };
}

const ENV = { SUPABASE_URL: "https://project.test", SUPABASE_SERVICE_ROLE_KEY: "service", SUPABASE_ANON_KEY: "anon" };
const BRIEF = "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders";

function buildRequest(action, { method = "GET", body, key = "" } = {}) {
  const headers = { origin: "https://uplift-nro00c.freebuff.site", "x-forwarded-for": "203.0.113.7" };
  if (key) headers["x-uplift-build"] = key;
  if (body) headers["content-type"] = "application/json";
  return new Request(`https://project.test/functions/v1/upl-build?action=${action}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function freshKey(db) {
  const created = await handleBuild(buildRequest("build", { method: "POST", body: { brief: BRIEF, style: "brand", language: "en" } }), { env: ENV, fetch: db.fetchImpl });
  assert.equal(created.status, 200);
  return (await created.json()).buildKey;
}

test("keep email failures return our codes, keep the email, and offer the button again", async () => {
  const cases = [
    { name: "mail service down", status: 502, answer: { ok: false, error: "send_failed", message: "provider down" }, http: 502, code: "KEEP_SENT" },
    { name: "rate limited", status: 429, answer: { ok: false, error: "rate_limited", message: "slow down" }, http: 429, code: "KEEP_RATE" },
    { name: "daily limit", status: 503, answer: { ok: false, error: "daily_limit_near", message: "day full" }, http: 503, code: "KEEP_DAILY" },
  ];
  for (const item of cases) {
    const db = makeBackend(() => new Response(JSON.stringify(item.answer), { status: item.status, headers: { "content-type": "application/json" } }));
    const key = await freshKey(db);
    const response = await handleBuild(buildRequest("keep", { method: "POST", key, body: { email: "mail@shop.de", lang: "de", url: "https://uplift.test/build" } }), { env: ENV, fetch: db.fetchImpl });
    assert.equal(response.status, item.http, item.name);
    const payload = await response.json();
    assert.equal(payload.error.code, item.code, item.name);
    assert.equal(db.store.waitlist.at(-1).email, "mail@shop.de");
    assert.equal(db.store.mail.at(-1).kind, "build");
    assert.equal(db.store.mail.at(-1).lang, "de");
    assert.equal(db.store.mail.at(-1).url, "https://uplift.test/build");
  }

  const db = makeBackend(() => new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } }));
  const key = await freshKey(db);
  const sent = await handleBuild(buildRequest("keep", { method: "POST", key, body: { email: "mail@shop.de", lang: "fr", url: "https://uplift.test/build" } }), { env: ENV, fetch: db.fetchImpl });
  assert.equal(sent.status, 200);
  assert.equal((await sent.json()).sent, true);
  assert.equal(db.store.mail.at(-1).lang, "en", "only EN and DE exist in mail, other languages use EN");

  assertBuildCopy("build.statusKeepFail", /try again|erneut|otra vez|réessayer|tekrar/i);
  assertBuildCopy("build.statusKeepSentFail", /try again|erneut|otra vez|réessayer|tekrar/i);
  assertBuildCopy("build.statusKeepRate", /wait|Warten|Espera|Attendez|bekleyip/i);
  assertBuildCopy("build.statusKeepDaily", /tomorrow|morgen|mañana|demain|Yarın/i);
  assertBuildCopy("build.statusKept", /link|enlace|lien|bağlantı/i);

  const keep = buildSource.slice(buildSource.indexOf("async function onKeepSubmit"));
  assert.match(keep, /failureText\(error, "build\.statusKeepFail", BUILD_ERROR_KEYS\)/);
  assert.doesNotMatch(keep, /els\.keepEmail\.value\s*=/);
  assert.match(keep, /els\.keepEmail\.focus\(\)/);
  assert.match(keep, /finally \{\s*if \(button\) button\.disabled = false;/);
});

/* 4 — publishing fails at the worker */

test("publish failures: timeout, 429 and server error say what happened, keep the address and retry", () => {
  const keys = ["errorRate", "errorTimeout", "errorServer", "errorNetwork", "errorSession", "errorFreeUsed", "errorPublish"];
  for (const lang of LANGS) {
    for (const key of keys) {
      const text = PUBLISH_WORDS[lang][key];
      assert.ok(text.length > 30, `${lang}:${key} present`);
      englishLeak(text, lang, key);
      assert.match(text, /address|Adresse|dirección|adresse|adres/i, `${lang}:${key} says the address is kept`);
      assert.match(text, /field|Feld|campo|champ|alanda/i, `${lang}:${key} says the address is still in the field`);
      assert.match(text, /try again|versuchen|intentarlo|réessayer|deneyin|tomorrow|morgen|mañana|demain|Yarın|account|Konto|cuenta|compte|hesap|sign in|anmelden|inicia|connectez|giriş|Put it online|Online stellen|Publicar|Mettre en ligne|Yayınla/i, `${lang}:${key} gives a next step`);
    }
    for (const key of ["checkRate", "checkServer", "checkTimeout", "checkNetwork", "checkSession"]) {
      englishLeak(PUBLISH_WORDS[lang][key], lang, key);
    }
    assert.match(PUBLISH_WORDS[lang].errorRate, /minute|Minute|minuto|minute|dakika/i, `${lang} rate limit says when to try again`);
    assert.match(PUBLISH_WORDS[lang].checkRate, /minute|Minute|minuto|minute|dakika/i, `${lang} check rate limit says when to try again`);
  }
  assert.match(publishSource, /FREE_USED: w\.errorFreeUsed/);
  assert.match(publishSource, /RATE_LIMIT: w\.errorRate/);
  assert.match(publishSource, /SERVER: w\.errorServer/);
  assert.match(publishSource, /TIMEOUT: w\.errorTimeout/);
  assert.match(publishSource, /NETWORK: w\.errorNetwork/);
  assert.match(publishSource, /response\.status === 429 \? "RATE_LIMIT" : response\.status === 401 \? "SESSION" : response\.status >= 500 \? "SERVER"/);
  assert.match(publishSource, /error\?\.name === "AbortError"\) message = w\.errorTimeout/);
  assert.match(publishSource, /error instanceof TypeError\) message = w\.errorNetwork/);
  assert.match(publishSource, /return byCode\[String\(error\?\.code \|\| ""\)\] \|\| w\.errorPublish;/);
  const publish = publishSource.slice(publishSource.indexOf("async function publish"), publishSource.indexOf("function close()"));
  assert.doesNotMatch(publish, /els\.input\.value\s*=/);
  assert.match(publish, /if \(els\.submit\) els\.submit\.disabled = false;/);
  assert.match(publish, /setTimeout\(\(\) => controller\.abort\("timeout"\), 45000\)/);
  assert.match(publishSource, /setTimeout\(\(\) => controller\.abort\("timeout"\), 15000\)/);
});

/* 5 — sign-in fails, expires, or is rate limited */

test("sign-in failures: localized sentence, fields kept and linked, buttons usable again", () => {
  const keys = ["errorRate", "errorExpired", "errorNetwork", "errorGeneric", "errorNotConfirmed", "errorMailDaily", "errorMailBusy", "errorMailDown", "errorMailSetup", "errorWrongPassword", "errorExisting"];
  for (const lang of LANGS) {
    for (const key of keys) {
      const text = SIGNIN_STRINGS[lang][key];
      assert.ok(text && text.length > 20, `${lang}:${key} present`);
      if (lang !== "en") assert.notEqual(text, SIGNIN_STRINGS.en[key], `${lang}:${key} is translated`);
      assert.doesNotMatch(text, /\b[A-Z_]{4,}\b/, `${lang}:${key} has no code`);
      assert.ok(!text.includes("!"), `${lang}:${key} has no exclamation mark`);
      if (lang !== "en") assert.doesNotMatch(text, /Try again|Your |your |Wait |Today's/i, `${lang}:${key} has leftover English`);
    }
    assert.ok(SIGNIN_STRINGS[lang].passwordPlaceholder, `${lang} password placeholder is localized`);
    if (lang !== "en") assert.notEqual(SIGNIN_STRINGS[lang].passwordPlaceholder, SIGNIN_STRINGS.en.passwordPlaceholder);
  }
  assert.match(signinSource, /id="signin-error" data-signin-error role="alert" hidden/);
  assert.match(signinSource, /id="signin-email"[^>]*aria-describedby="signin-error"/);
  assert.match(signinSource, /id="signin-password"[^>]*aria-describedby="signin-error"/);
  assert.match(signinSource, /if \(message && target\) target\.setAttribute\("aria-invalid", "true"\)/);
  assert.match(signinSource, /if \(code === "network"\) return t\("errorNetwork"\)/);
  assert.match(signinSource, /code === "rate_limit"[^\n]*return t\("errorRate"\)/);
  assert.match(signinSource, /code === "session"[^\n]*return t\("errorExpired"\)/);
  assert.match(signinSource, /if \(mailText\) return mailText;/);
  assert.match(signinSource, /if \(lang\(\) === "en"\) \{\s*if \(mailText\) return mailText;\s*\}/);
  assert.match(authSource, /new AuthError\("We cannot reach the account service\. Check your connection\.", 0, "network"\)/);
  assert.match(authSource, /response\.status === 429 \? "rate_limit" : response\.status === 401 \? "session"/);
  // The failure path keeps the email and password; the password clears only on success.
  const submit = signinSource.slice(signinSource.indexOf("async function onSubmit"), signinSource.indexOf("async function onResetRequest"));
  assert.match(submit, /await signInPassword\(\{ email, password \}\);\s*if \(els\.password\) els\.password\.value = "";\s*await afterSignIn\(\);/);
  const catchBlock = submit.slice(submit.indexOf("} catch (error) {"));
  assert.doesNotMatch(catchBlock, /\.value\s*=/);
  assert.match(submit, /finally \{\s*setBusy\(false\);/);
  assert.match(signinSource.slice(signinSource.indexOf("async function onResetRequest"), signinSource.indexOf("async function onMagic")), /finally \{\s*setBusy\(false\);/);
  assert.match(signinSource.slice(signinSource.indexOf("async function onMagic")), /finally \{\s*setBusy\(false\);/);
});

/* 6 — the model call fails, or the build time runs out */

test("model failure and build timeout return plain errors before saving, and the brief stays in the box", async () => {
  for (const lang of LANGS) {
    for (const key of ["build.statusWrite", "build.statusTimeout"]) {
      const text = tFor(key, lang);
      assert.ok(text.length > 20);
      if (lang !== "en") assert.notEqual(text, tFor(key, "en"));
      assert.match(text, /brief|Briefing|descripción|brief|kısa açıklama/i, `${lang}:${key} names the brief`);
      assert.match(text, /still|noch|sigue|toujours|duruyor/i, `${lang}:${key} says it stays`);
      assert.match(text, /try again|erneut|otra vez|réessayer|tekrar/i, `${lang}:${key} gives the retry step`);
      assert.doesNotMatch(text, /\b[A-Z_]{4,}\b/);
    }
  }

  const envKey = { ...ENV, GEMINI_API_KEY: "test-key" };
  const db = makeBackend(() => new Response(JSON.stringify({ ok: true }), { status: 200 }));
  const fetchImpl = async (url, init = {}) => {
    if (String(url).includes("generativelanguage.googleapis.com")) return new Response("upstream down", { status: 500 });
    return db.fetchImpl(url, init);
  };
  const failed = await handleBuild(buildRequest("build", { method: "POST", body: { brief: BRIEF, style: "brand", language: "en" } }), { env: envKey, fetch: fetchImpl });
  assert.equal(failed.status, 502);
  const failedBody = await failed.json();
  assert.equal(failedBody.error.code, "WRITE");
  assert.match(failedBody.error.message, /brief is still here/i);
  assert.equal(db.store.rows.length, 0, "a failed model call saves nothing");

  const thrownDb = makeBackend(() => new Response(JSON.stringify({ ok: true }), { status: 200 }));
  const thrownFetch = async (url, init = {}) => {
    if (String(url).includes("generativelanguage.googleapis.com")) throw new TypeError("network down");
    return thrownDb.fetchImpl(url, init);
  };
  const dropped = await handleBuild(buildRequest("build", { method: "POST", body: { brief: BRIEF, style: "brand", language: "en" } }), { env: envKey, fetch: thrownFetch });
  assert.equal(dropped.status, 502);
  assert.equal((await dropped.json()).error.code, "WRITE");

  const slowDb = makeBackend(() => new Response(JSON.stringify({ ok: true }), { status: 200 }));
  let ticks = 0;
  const slow = await handleBuild(buildRequest("build", { method: "POST", body: { brief: BRIEF, style: "brand", language: "en" } }), {
    env: ENV,
    fetch: slowDb.fetchImpl,
    now: () => (ticks++ === 0 ? 0 : 200000),
  });
  assert.equal(slow.status, 504);
  const slowBody = await slow.json();
  assert.equal(slowBody.error.code, "TIMEOUT");
  assert.match(slowBody.error.message, /ran out of time/i);
  assert.equal(slowDb.store.rows.length, 0);

  assert.match(buildSource, /WRITE: "build\.statusWrite"/);
  assert.match(buildSource, /TIMEOUT: "build\.statusTimeout"/);
  const onBuild = buildSource.slice(buildSource.indexOf("async function onBuild"), buildSource.indexOf('document.addEventListener("uplift:leave"'));
  assert.match(onBuild, /setTimeout\(\(\) => \{\s*if \(!controller\.signal\.aborted\) controller\.abort\("timeout"\);\s*\}, 155000\)/);
  assert.match(onBuild, /if \(els\.brief && !els\.brief\.value\) els\.brief\.value = briefInput;/);
  assert.match(onBuild, /setStatus\(t\(timedOut \? "build\.statusTimeout" : "build\.statusFailed"\), "error"\)/);
  assert.doesNotMatch(onBuild, /els\.brief\.value\s*=\s*["'`]/);
});

/* 7 — a network drop while the page is building, plus landing and waitlist */

test("network drop while building: stream and offline errors are plain, retry works, brief stays", () => {
  assertBuildCopy("build.statusNetwork", /try again|erneut|otra vez|réessayer|tekrar/i);
  assertBuildCopy("build.statusStream", /try again|erneut|otra vez|réessayer|tekrar/i);
  for (const lang of LANGS) {
    assert.match(tFor("build.statusStream", lang), /connection|Verbindung|conexión|connexion|bağlantı/i, `${lang} names the dropped connection`);
    assert.match(tFor("build.statusNetwork", lang), /brief|Briefing|descripción|brief|kısa açıklama/i, `${lang} says the brief stays`);
  }
  const api = buildSource.slice(buildSource.indexOf("async function api("), buildSource.indexOf("function startBuildWait"));
  assert.match(api, /failure\.code = error\.code \|\| "STREAM"/);
  assert.match(api, /offline\.code = "NETWORK"/);
  assert.match(api, /offline\.status = response\.status/);
  assert.match(buildSource, /NETWORK: "build\.statusNetwork"/);
  assert.match(buildSource, /STREAM: "build\.statusStream"/);
  const onBuild = buildSource.slice(buildSource.indexOf("async function onBuild"), buildSource.indexOf('document.addEventListener("uplift:leave"'));
  assert.match(onBuild, /setStatus\(failureText\(error, "build\.statusFailed", BUILD_ERROR_KEYS\), "error"\)/);
  assert.match(onBuild, /if \(els\.submit\) els\.submit\.disabled = false;/);
  assert.match(onBuild, /if \(els\.submitLabel\) els\.submitLabel\.textContent = t\("build\.buildIt"\);/);
});

test("landing address check and waitlist keep typed text, announce errors, and stay usable in five languages", async () => {
  for (const lang of LANGS) {
    for (const key of ["wait.bad", "wait.failed", "wait.offline", "wait.rate", "wait.timeout"]) {
      const text = tFor(key, lang);
      assert.ok(text.length > 20, `${lang}:${key} present`);
      if (lang !== "en") assert.notEqual(text, tFor(key, "en"), `${lang}:${key} translated`);
      assert.doesNotMatch(text, /\b[A-Z_]{4,}\b/, `${lang}:${key} has no code`);
      assert.ok(!text.includes("!"));
    }
  }
  const waitForm = uiSource.slice(uiSource.indexOf("export function initWaitlist"), uiSource.indexOf("export function registerServiceWorker"));
  assert.match(waitForm, /input\.setAttribute\("aria-invalid", "true"\)/);
  assert.match(waitForm, /input\.removeAttribute\("aria-invalid"\)/);
  assert.match(waitForm, /setTimeout\(\(\) => controller\.abort\("timeout"\), 15000\)/);
  assert.match(waitForm, /t\(timedOut \? "wait\.timeout" : "wait\.offline"\)/);
  assert.match(waitForm, /response\.status === 429[\s\S]*?t\("wait\.rate"\)/);
  assert.match(waitForm, /finally \{\s*clearTimeout\(timer\);\s*button\.disabled = false;\s*labelNode\.textContent = label;/);
  assert.doesNotMatch(waitForm, /input\.value\s*=/);
  // The landing intake never clears the address; invalid text keeps the button usable.
  const intake = appSource.slice(appSource.indexOf("const form = document.querySelector(\"[data-intake]\")"), appSource.indexOf("document.querySelectorAll(\"[data-version]\")"));
  assert.match(intake, /input\?\.setAttribute\("aria-invalid", "true"\)/);
  assert.match(intake, /input\?\.removeAttribute\("aria-invalid"\)/);
  assert.match(intake, /message\.textContent = t\("hero\.empty"\)/);
  assert.doesNotMatch(intake, /input\.value\s*=/);
});

/* No failure path can leave the page without a working action */

test("no error path leaves the page without a working action", () => {
  const onBuild = buildSource.slice(buildSource.indexOf("async function onBuild"), buildSource.indexOf('document.addEventListener("uplift:leave"'));
  assert.match(onBuild, /finally \{[\s\S]*?if \(els\.submit\) els\.submit\.disabled = false;[\s\S]*?if \(els\.submitLabel\) els\.submitLabel\.textContent = t\("build\.buildIt"\);/);
  assert.match(onBuild, /catch \(error\) \{[\s\S]*?wait\.fail\(\);/);
  assert.match(buildSource, /const BUILD_ERROR_KEYS = \{[\s\S]*?NETWORK: "build\.statusNetwork"[\s\S]*?STREAM: "build\.statusStream"[\s\S]*?WRITE: "build\.statusWrite"[\s\S]*?TIMEOUT: "build\.statusTimeout"[\s\S]*?KEEP: "build\.statusKeepFail"/);
  const keep = buildSource.slice(buildSource.indexOf("async function onKeepSubmit"));
  assert.match(keep, /finally \{\s*if \(button\) button\.disabled = false;\s*\}/);
  const publish = publishSource.slice(publishSource.indexOf("async function publish"), publishSource.indexOf("function close()"));
  assert.match(publish, /catch \(error\) \{[\s\S]*?setError\(message, error\?\.code === "TAKEN"\);[\s\S]*?if \(els\.submit\) els\.submit\.disabled = false;[\s\S]*?\} finally \{[\s\S]*?if \(els\.submit\) els\.submit\.textContent = words\(\)\.submit;/);
  assert.match(publishSource, /els\.retry\?\.addEventListener\("click"[\s\S]*?void checkSlug\(\);/);
  assert.match(publishSource, /<p class="publish-error"[^>]*role="alert"/);
  assert.match(publishSource, /role="status" aria-live="polite"/);

  for (const [fn, next] of [["async function onSubmit", "async function onResetRequest"], ["async function onResetRequest", "async function onMagic"], ["async function onMagic", "function startResend"]]) {
    const slice = signinSource.slice(signinSource.indexOf(fn), signinSource.indexOf(next));
    assert.match(slice, /finally \{\s*setBusy\(false\);/);
  }
  assert.match(signinSource, /function setBusy\(busy\) \{\s*for \(const button of \[els\.submit, els\.magic, els\.resend, els\.actionReset\]\) \{\s*if \(button\) button\.disabled = busy;/);
  assert.match(signinSource, /els\.actionSignIn\.addEventListener\("click", \(\) => setMode\("signin"\)\)/);
  assert.match(signinSource, /els\.actionReset\.addEventListener\("click", onResetRequest\)/);

  for (const [fn, next] of [["async function onResetPassword", "async function onAuthSubmit"], ["async function onAuthSubmit", "async function onMagicLink"], ["async function onMagicLink", "async function onSignOut"]]) {
    const slice = accountSource.slice(accountSource.indexOf(fn), accountSource.indexOf(next));
    assert.match(slice, /finally \{\s*setAuthBusy\(false\);/);
  }
  assert.match(accountSource, /if \(mailText\) return mailText;/);
  assert.match(accountSource, /authCopy\("errorRate"\)/);
  assert.match(accountSource, /authCopy\("errorExpired"\)/);
  assert.match(accountSource, /authCopy\("errorNetwork"\)/);
  assert.match(accountSource, /errorMailDaily/);
  assert.match(accountSource, /if \(message && target\) target\.setAttribute\("aria-invalid", "true"\)/);
});
