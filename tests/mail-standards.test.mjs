// Uplift — mail standards. Every template and subject stays plain: no
// shorteners, no all-caps subjects, no exclamation marks, no decorative sender
// names and no mail made only of images. Non-reply mails explain why they were
// sent and how to stop them; the sign-in code mail stays minimal.
import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import {
  MAIL_CODE_TTL_MINUTES,
  MAIL_FROM,
  MAIL_IDENTITY,
  MAIL_KINDS,
  MAIL_REPLY_TO,
  MAIL_SENDER_NAME,
  MAIL_SUBJECTS,
  fillTemplate,
  subjectFor,
} from "../shared/mail.js";
import { MAIL_TEMPLATES } from "../shared/mail-templates.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

const SHORTENERS = /(?:bit\.ly|t\.co|tinyurl\.com|goo\.gl|ow\.ly|is\.gd|buff\.ly|cutt\.ly|rb\.gy|shorturl\.at|rebrand\.ly|s\.id|lnkd\.in|tiny\.cc|urlz\.fr)/i;
const ALLOWED_LINK_HOSTS = new Set(["uplift-nro00c.freebuff.site", "lwxtgbleoysggleccprd.supabase.co"]);
const PLACEHOLDER = "{{ .ConfirmationURL }}";
const BUILD_PLACEHOLDER = "{{ .BuildURL }}";

function visibleText(html) {
  return String(html)
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function linkProblems(html) {
  const problems = [];
  const raw = String(html);
  if (SHORTENERS.test(raw)) problems.push("shortener domain");
  const hrefs = [...raw.matchAll(/\bhref\s*=\s*"([^"]*)"/gi)].map((match) => match[1]);
  for (const href of hrefs) {
    if (href === PLACEHOLDER || href === BUILD_PLACEHOLDER || href.startsWith("mailto:")) continue;
    if (!/^https?:\/\//i.test(href)) {
      problems.push(`non-http link ${href}`);
      continue;
    }
    const host = new URL(href).hostname;
    if (SHORTENERS.test(host)) problems.push(`shortener ${href}`);
    if (!ALLOWED_LINK_HOSTS.has(host)) problems.push(`link outside Uplift: ${href}`);
  }
  return problems;
}

function subjectProblems(line) {
  const problems = [];
  if (!line || !line.trim()) problems.push("empty");
  if (line.includes("!")) problems.push("exclamation mark");
  if (/\b[A-Z]{2,}\b/.test(line)) problems.push("all-caps word");
  if (/\b(?:FREE|act now|urgent|hurry|last chance|exclusive|limited time|offer ends)\b/i.test(line)) problems.push("marketing urgency");
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(line)) problems.push("emoji");
  if (/[\u{2500}-\u{257F}\u{2580}-\u{259F}]/u.test(line)) problems.push("box character");
  return problems;
}

test("sender display name is exactly Uplift in every provider path", async () => {
  assert.equal(MAIL_SENDER_NAME, "Uplift");
  const parsed = /^(.*?)\s*<([^>]+)>$/.exec(MAIL_FROM);
  assert.ok(parsed, "the Resend from value has a display name and an address");
  assert.equal(parsed[1], "Uplift");
  assert.doesNotMatch(parsed[1], /[^\x20-\x7e]/, "no decorative character or lookalike letter");
  assert.equal(parsed[1].normalize("NFKD").replace(/[^A-Za-z]/g, ""), "Uplift");

  for (const file of ["shared/mail.js", "supabase/functions/upl-mail/index.ts"]) {
    const source = await read(file);
    const names = [...source.matchAll(/sender:\s*\{\s*name:\s*([^,}]+)/g)].map((match) => match[1].trim());
    assert.ok(names.length >= 1, `${file} sets a Brevo sender`);
    for (const name of names) {
      assert.ok(name === "MAIL_SENDER_NAME" || name === '"Uplift"', `${file} uses the exact sender name`);
    }
    const froms = [...source.matchAll(/\bfrom:\s*([^,\n}]+)/g)].map((match) => match[1].trim());
    assert.ok(froms.length >= 1, `${file} sets a Resend from`);
    for (const from of froms) {
      assert.ok(from === "MAIL_FROM" || from === '"Uplift <onboarding@resend.dev>"', `${file} uses the exact from`);
    }
    assert.match(source, /MAIL_SENDER_NAME\s*=\s*"Uplift"/);
    assert.match(source, /MAIL_FROM\s*=\s*"Uplift <onboarding@resend\.dev>"/);
  }
  assert.equal(MAIL_REPLY_TO, "signtouplift@gmail.com");
  assert.ok(MAIL_IDENTITY.includes("uplift-nro00c.freebuff.site"));
});

test("every subject is plain, descriptive and free of shouty or urgent wording", () => {
  for (const kind of MAIL_KINDS) {
    assert.ok(MAIL_SUBJECTS[kind], `${kind} has a subject map`);
    for (const [lang, line] of Object.entries(MAIL_SUBJECTS[kind])) {
      assert.deepEqual(subjectProblems(line), [], `${kind} ${lang}: ${line}`);
      assert.equal(subjectFor(kind, lang), line);
    }
  }
  assert.equal(subjectFor("magiclink", "en"), "Your Uplift sign-in code");
  assert.equal(subjectFor("magiclink", "de"), "Dein Uplift-Anmeldecode");
  assert.equal(subjectFor("build", "en"), "Your Uplift page is ready");
  assert.equal(subjectFor("waitlist", "en"), "You are on the Uplift waitlist");
});

test("every template uses normal links, stays text-first and has no image-only mail", async () => {
  assert.deepEqual(linkProblems('<a href="https://bit.ly/abc">x</a>'), [
    "shortener domain",
    "shortener https://bit.ly/abc",
    "link outside Uplift: https://bit.ly/abc",
  ]);
  const files = (await readdir(path.join(root, "mail"))).filter((name) => name.endsWith(".html"));
  assert.ok(files.length >= 5);

  for (const name of files) {
    const html = await read(`mail/${name}`);
    const filled = fillTemplate(html, {
      link: "https://lwxtgbleoysggleccprd.supabase.co/auth/v1/verify?token=abc&type=magiclink",
      email: "owner@shop.de",
      token: "123456",
      siteUrl: "https://uplift-nro00c.freebuff.site",
      buildUrl: "https://uplift-nro00c.freebuff.site/s/demo",
    });

    assert.deepEqual(linkProblems(html), [], `${name} has only normal Uplift links`);
    assert.deepEqual(linkProblems(filled), [], `${name} has only normal Uplift links after fill`);
    assert.ok((html.match(/<img\b/gi) || []).length <= 1, `${name} uses at most one image`);

    const text = visibleText(html);
    assert.ok(text.length >= 100, `${name} has readable text`);
    assert.ok((text.match(/[A-Za-zÀ-ÿ]/g) || []).length >= 80, `${name} is not image-only`);

    assert.doesNotMatch(html, /brevosend/i, `${name} never mentions brevosend`);
    assert.doesNotMatch(html, /custom domain/i, `${name} never promises a custom domain`);

    const actionLinks = [...html.matchAll(/\bhref\s*=\s*"\{\{ \.ConfirmationURL \}\}"/g)].length;
    assert.ok(actionLinks <= 1, `${name} has at most one main action`);

    if (name === "magic-link.html") {
      assert.ok(html.includes("{{ .Token }}"), "the sign-in code mail shows the code");
      assert.match(html, /font-family:'Courier New',Courier,monospace/);
      assert.match(html, /letter-spacing:0\.18em/);
      assert.match(html, new RegExp(`valid for \\{\\{ \\.ExpiryMinutes \\}\\} minutes`));
      assert.match(html, /Der Code ist \{\{ \.ExpiryMinutes \}\} Minuten gültig\./);
      assert.match(html, /Uplift builds and improves websites\. You got this because someone used this address at uplift-nro00c\.freebuff\.site\./);
      assert.match(html, /ignore this mail/i);
      assert.doesNotMatch(html, /unsubscribe|stop these mails/i, "the sign-in code mail has no unsubscribe");
    } else if (name === "build-complete.html") {
      assert.ok(html.includes(BUILD_PLACEHOLDER), "the build mail links to the finished page");
      assert.ok(html.includes(MAIL_IDENTITY), "the build mail has the identity line");
      assert.match(html, /For help, write to/);
      assert.match(html, /signtouplift@gmail\.com/);
    } else {
      assert.match(html, /You got this mail because/, `${name} says why it was sent`);
      assert.match(html, /To stop these mails/, `${name} has a stop line`);
      assert.match(
        html,
        /href="mailto:signtouplift@gmail\.com\?subject=Unsubscribe%20Uplift"/,
        `${name} has a working stop link`,
      );
    }
  }
});

test("all bundled mail kinds keep the standards", () => {
  for (const kind of MAIL_KINDS) {
    const html = MAIL_TEMPLATES[kind];
    assert.equal(typeof html, "string", `${kind} is bundled`);
    assert.deepEqual(linkProblems(html), [], `${kind} has only normal links`);
    assert.doesNotMatch(html, SHORTENERS, `${kind} has no shortener`);
    assert.ok(visibleText(html).length >= 100, `${kind} is text-first`);
  }
  assert.equal(MAIL_CODE_TTL_MINUTES, 60, "the mail states the real 60-minute code expiry");
});

test("a saved waitlist signup asks upl-mail for the confirmation", async () => {
  const source = await read("supabase/functions/upl-waitlist/index.ts");
  const save = source.indexOf("/rest/v1/upl_waitlist");
  const mail = source.indexOf("/functions/v1/upl-mail");
  assert.ok(save > 0 && mail > save, "the confirmation runs after the row is saved");
  assert.match(source, /kind:\s*"waitlist"/);
  assert.match(source, /catch\s*\{[\s\S]*?The address is saved/)
});
