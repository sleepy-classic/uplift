// GENERATED FILE — do not edit by hand.
// Source: shared/mail-templates.js + shared/mail.js + supabase/functions/upl-mail/handler.ts
// Rebuild with: npm run bundle

// ---- shared/mail-templates.js ----
// GENERATED FILE — do not edit by hand.
// Source: mail/magic-link.html, mail/password-recovery.html, mail/invite.html, mail/waitlist.html
// Rebuild with: npm run bundle:mail

const MAIL_TEMPLATES = {
  magiclink: "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<meta name=\"color-scheme\" content=\"light only\">\n<meta name=\"supported-color-schemes\" content=\"light only\">\n<title>Your sign-in code</title>\n</head>\n<body style=\"margin:0;padding:0;background:#f6f1e4;\">\n<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" bgcolor=\"#f6f1e4\" style=\"background:#f6f1e4;\">\n<tr><td align=\"center\" bgcolor=\"#f6f1e4\" style=\"padding:28px 12px;background:#f6f1e4;\">\n<table role=\"presentation\" width=\"600\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"width:100%;max-width:600px;\">\n<tr><td style=\"padding:0 6px 16px;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.2;font-weight:bold;color:#14100a;letter-spacing:0.04em;\">Uplift</td></tr>\n<tr><td bgcolor=\"#f6f1e4\" style=\"background:#f6f1e4;border:1px solid #c9a75e;border-radius:16px;padding:30px 26px;\">\n<p style=\"margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.4;font-weight:bold;color:#8a6c25;letter-spacing:0.14em;text-transform:uppercase;\">Sign-in code</p>\n<h1 style=\"margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;font-weight:bold;color:#14100a;\">Your sign-in code</h1>\n<p style=\"margin:0 0 14px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#3a3428;\">Use this code or the button to sign in to Uplift.</p>\n<p style=\"margin:0 0 14px;font-family:Arial,Helvetica,sans-serif;font-size:30px;line-height:1.2;font-weight:bold;color:#14100a;letter-spacing:0.14em;\">{{ .Token }}</p>\n<p style=\"margin:0 0 22px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#6f6759;\">This code expires in 1 hour.</p>\n<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr>\n<td style=\"background:#c9a75e;border-radius:999px;\"><a href=\"{{ .ConfirmationURL }}\" style=\"display:inline-block;padding:14px 30px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1;font-weight:bold;color:#14100a;text-decoration:none;border-radius:999px;\">Sign in to Uplift</a></td>\n</tr></table>\n<p style=\"margin:20px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#6f6759;\">If you did not ask to sign in, ignore this mail.</p>\n</td></tr>\n<tr><td style=\"padding:16px 6px 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.6;color:#6f6759;\">Uplift · {{ .SiteURL }} · You got this mail because someone asked to sign in to Uplift with {{ .Email }}.</td></tr>\n</table>\n</td></tr>\n</table>\n</body>\n</html>\n",
  recovery: "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<meta name=\"color-scheme\" content=\"light only\">\n<meta name=\"supported-color-schemes\" content=\"light only\">\n<title>Set a new Uplift password</title>\n</head>\n<body style=\"margin:0;padding:0;background:#f6f1e4;\">\n<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" bgcolor=\"#f6f1e4\" style=\"background:#f6f1e4;\">\n<tr><td align=\"center\" bgcolor=\"#f6f1e4\" style=\"padding:28px 12px;background:#f6f1e4;\">\n<table role=\"presentation\" width=\"600\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"width:100%;max-width:600px;\">\n<tr><td style=\"padding:0 6px 16px;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.2;font-weight:bold;color:#14100a;letter-spacing:0.04em;\">Uplift</td></tr>\n<tr><td bgcolor=\"#f6f1e4\" style=\"background:#f6f1e4;border:1px solid #c9a75e;border-radius:16px;padding:30px 26px;\">\n<p style=\"margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.4;font-weight:bold;color:#8a6c25;letter-spacing:0.14em;text-transform:uppercase;\">Password recovery</p>\n<h1 style=\"margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;font-weight:bold;color:#14100a;\">Set a new password</h1>\n<p style=\"margin:0 0 6px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#3a3428;\">Use the button or this code to choose a new password for Uplift.</p>\n<p style=\"margin:0 0 22px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#3a3428;\">Neues Passwort für Uplift wählen.</p>\n<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr>\n<td style=\"background:#c9a75e;border-radius:999px;\"><a href=\"{{ .ConfirmationURL }}\" style=\"display:inline-block;padding:14px 30px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1;font-weight:bold;color:#14100a;text-decoration:none;border-radius:999px;\">Choose a new password</a></td>\n</tr></table>\n<p style=\"margin:20px 0 12px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#6f6759;\">Or type this code in Uplift: <strong style=\"color:#8a6c25;letter-spacing:0.12em;\">{{ .Token }}</strong></p>\n<p style=\"margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#6f6759;\">This code and link expire in 1 hour. If you did not ask for it, ignore this mail.</p>\n<p style=\"margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#6f6759;\">Ihre gespeicherten Seiten bleiben unverändert.</p>\n</td></tr>\n<tr><td style=\"padding:16px 6px 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.6;color:#6f6759;\">\n<p style=\"margin:0 0 4px;\">Uplift · {{ .SiteURL }} · You got this mail because someone asked to reset the password for {{ .Email }}.</p>\n<p style=\"margin:0;\">To stop these mails, <a href=\"mailto:signtouplift@gmail.com?subject=Unsubscribe%20Uplift\" style=\"color:#8a6c25;text-decoration:underline;\">email us with the subject Unsubscribe</a>.</p>\n</td></tr>\n</table>\n</td></tr>\n</table>\n</body>\n</html>\n",
  invite: "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<meta name=\"color-scheme\" content=\"light only\">\n<meta name=\"supported-color-schemes\" content=\"light only\">\n<title>You are invited to Uplift</title>\n</head>\n<body style=\"margin:0;padding:0;background:#f6f1e4;\">\n<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" bgcolor=\"#f6f1e4\" style=\"background:#f6f1e4;\">\n<tr><td align=\"center\" bgcolor=\"#f6f1e4\" style=\"padding:28px 12px;background:#f6f1e4;\">\n<table role=\"presentation\" width=\"600\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"width:100%;max-width:600px;\">\n<tr><td style=\"padding:0 6px 16px;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.2;font-weight:bold;color:#14100a;letter-spacing:0.04em;\">Uplift</td></tr>\n<tr><td bgcolor=\"#f6f1e4\" style=\"background:#f6f1e4;border:1px solid #c9a75e;border-radius:16px;padding:30px 26px;\">\n<p style=\"margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.4;font-weight:bold;color:#8a6c25;letter-spacing:0.14em;text-transform:uppercase;\">Invitation</p>\n<h1 style=\"margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;font-weight:bold;color:#14100a;\">You are invited to Uplift</h1>\n<p style=\"margin:0 0 6px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#3a3428;\">Accept the invitation to open your Uplift account.</p>\n<p style=\"margin:0 0 22px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#3a3428;\">Einladung annehmen und das Uplift-Konto öffnen.</p>\n<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr>\n<td style=\"background:#c9a75e;border-radius:999px;\"><a href=\"{{ .ConfirmationURL }}\" style=\"display:inline-block;padding:14px 30px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1;font-weight:bold;color:#14100a;text-decoration:none;border-radius:999px;\">Accept invitation</a></td>\n</tr></table>\n<p style=\"margin:20px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#6f6759;\">This invitation is for {{ .Email }} and expires soon. If you did not expect it, ignore this mail.</p>\n</td></tr>\n<tr><td style=\"padding:16px 6px 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.6;color:#6f6759;\">\n<p style=\"margin:0 0 4px;\">Uplift · {{ .SiteURL }} · You got this mail because you were invited to Uplift with {{ .Email }}.</p>\n<p style=\"margin:0;\">To stop these mails, <a href=\"mailto:signtouplift@gmail.com?subject=Unsubscribe%20Uplift\" style=\"color:#8a6c25;text-decoration:underline;\">email us with the subject Unsubscribe</a>.</p>\n</td></tr>\n</table>\n</td></tr>\n</table>\n</body>\n</html>\n",
  waitlist: "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<meta name=\"color-scheme\" content=\"light only\">\n<meta name=\"supported-color-schemes\" content=\"light only\">\n<title>You are on the Uplift waitlist</title>\n</head>\n<body style=\"margin:0;padding:0;background:#f6f1e4;\">\n<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" bgcolor=\"#f6f1e4\" style=\"background:#f6f1e4;\">\n<tr><td align=\"center\" bgcolor=\"#f6f1e4\" style=\"padding:28px 12px;background:#f6f1e4;\">\n<table role=\"presentation\" width=\"600\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"width:100%;max-width:600px;\">\n<tr><td style=\"padding:0 6px 16px;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.2;font-weight:bold;color:#14100a;letter-spacing:0.04em;\">Uplift</td></tr>\n<tr><td bgcolor=\"#f6f1e4\" style=\"background:#f6f1e4;border:1px solid #c9a75e;border-radius:16px;padding:30px 26px;\">\n<p style=\"margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.4;font-weight:bold;color:#8a6c25;letter-spacing:0.14em;text-transform:uppercase;\">Waitlist</p>\n<h1 style=\"margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;font-weight:bold;color:#14100a;\">You are on the Uplift waitlist</h1>\n<p style=\"margin:0 0 6px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#3a3428;\">Your email address is on the list. We will write once when the next piece is ready.</p>\n<p style=\"margin:0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#3a3428;\">Sie stehen auf der Uplift-Warteliste. Wir schreiben einmal, wenn das nächste Stück fertig ist.</p>\n<p style=\"margin:14px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#3a3428;\">Text and layout were generated with AI. Read and edit it before you publish.</p>\n<p style=\"margin:4px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#3a3428;\">Text und Gestaltung wurden mit KI erstellt. Lesen und bearbeiten Sie sie, bevor Sie veröffentlichen.</p>\n</td></tr>\n<tr><td style=\"padding:16px 6px 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.6;color:#6f6759;\">\n<p style=\"margin:0 0 4px;\">Uplift · {{ .SiteURL }} · You got this mail because you joined the Uplift waitlist with {{ .Email }}.</p>\n<p style=\"margin:0;\">To stop these mails, <a href=\"mailto:signtouplift@gmail.com?subject=Unsubscribe%20Uplift\" style=\"color:#8a6c25;text-decoration:underline;\">email us with the subject Unsubscribe</a>.</p>\n</td></tr>\n</table>\n</td></tr>\n</table>\n</body>\n</html>\n",
};

// ---- shared/mail.js ----
// Uplift — our own auth mail. One POST builds the link with the service role
// key, fills the design in mail/ and sends it with Brevo. Resend is only a
// fallback for when there is no Brevo key. The key is read on the server, never
// in the browser, and neither the key nor the link is logged.

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-max-age": "86400",
};

const MAIL_SITE_URL = "https://uplift-nro00c.freebuff.site";
const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
const RESEND_ENDPOINT = "https://api.resend.com/emails";
const MAIL_SENDER_NAME = "Uplift";
// The sender must be a verified sender in Brevo.
const MAIL_SENDER_EMAIL = "mamoses788@gmail.com";
const MAIL_REPLY_TO = "signtouplift@gmail.com";
const MAIL_FROM = "Uplift <onboarding@resend.dev>";
const RATE_MAX = 3;
const RATE_WINDOW_SECONDS = 600;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i;
const MAIL_KINDS = ["magiclink", "recovery", "invite", "waitlist"];
const KINDS = MAIL_KINDS;

const SUBJECTS = {
  magiclink: { en: "Your sign-in code", de: "Dein Anmeldecode" },
  recovery: { en: "Set a new Uplift password", de: "Neues Uplift-Passwort" },
  invite: { en: "You are invited to Uplift", de: "Einladung zu Uplift" },
  waitlist: { en: "You are on the Uplift waitlist", de: "Sie stehen auf der Uplift-Warteliste" },
};
const MAIL_SUBJECTS = SUBJECTS;

const REDIRECT = {
  magiclink: `${MAIL_SITE_URL}/account`,
  recovery: `${MAIL_SITE_URL}/reset`,
  invite: `${MAIL_SITE_URL}/account`,
};

// Waitlist mail is plain text and has no Auth link or token.
const LINKLESS_KINDS = new Set(["waitlist"]);

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function readEnv(env, name) {
  try {
    return env?.get?.(name) || "";
  } catch {
    return "";
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Unknown kinds are refused: a typo must not send the wrong mail. */
function normalizeKind(value) {
  const kind = String(value ?? "").trim().toLowerCase() || "magiclink";
  return KINDS.includes(kind) ? kind : "";
}

/** Only English and German, like the design in mail/. */
function normalizeLang(value) {
  return String(value ?? "").trim().toLowerCase().slice(0, 2) === "de" ? "de" : "en";
}

function subjectFor(kind, lang) {
  const line = SUBJECTS[kind] || SUBJECTS.magiclink;
  return line[normalizeLang(lang)];
}

/**
 * Put the action link, the address and the site URL into the template.
 * The design stays byte for byte the same; only the variables change.
 */
function fillTemplate(template, { link = "", email = "", token = "", siteUrl = MAIL_SITE_URL } = {}) {
  let html = String(template ?? "");
  if (!token) {
    // The recovery mail offers a six-digit code. Without a code the line goes.
    html = html.replace(/<p\b[^>]*>(?:(?!<\/p>)[\s\S])*\{\{ \.Token \}\}(?:(?!<\/p>)[\s\S])*<\/p>\s*/g, "");
  }
  return html
    .split("{{ .ConfirmationURL }}").join(String(link))
    .split("{{ .Email }}").join(escapeHtml(email))
    .split("{{ .SiteURL }}").join(escapeHtml(siteUrl))
    .split("{{ .Token }}").join(escapeHtml(token));
}

async function defaultHashEmail(email) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function serviceHeaders(key) {
  return {
    apikey: key,
    authorization: `Bearer ${key}`,
    "content-type": "application/json",
  };
}

async function readResponse(response) {
  const text = await response.text().catch(() => "");
  let payload = null;
  try {
    payload = JSON.parse(text);
  } catch {
    payload = null;
  }
  return { ok: response.ok, status: response.status, payload, text };
}

async function reserve({ base, service, hash, kind, fetchImpl }) {
  let response;
  try {
    response = await fetchImpl(`${base}/rest/v1/rpc/upl_mail_reserve`, {
      method: "POST",
      headers: serviceHeaders(service),
      body: JSON.stringify({
        p_email_hash: hash,
        p_kind: kind,
        p_window_seconds: RATE_WINDOW_SECONDS,
        p_max: RATE_MAX,
      }),
    });
  } catch {
    return { ok: false, reason: "unavailable" };
  }
  const payload = await response.json().catch(() => null);
  const row = Array.isArray(payload) ? payload[0] : payload;
  if (!response.ok) return { ok: false, reason: "unavailable" };
  if (row?.ok === true) return { ok: true, id: row?.id };
  return {
    ok: false,
    reason: row?.reason === "rate" ? "rate" : "unavailable",
    retryAfter: Number(row?.retryAfter) || RATE_WINDOW_SECONDS,
  };
}

/**
 * Ask Auth for the action link. A missing account is made first, the way the
 * site does today, then the same call runs again. The link never leaves here
 * except into the mail body.
 */
async function buildLink({ base, service, email, kind, fetchImpl }) {
  const make = () => fetchImpl(`${base}/auth/v1/admin/generate_link`, {
    method: "POST",
    headers: serviceHeaders(service),
    body: JSON.stringify({ type: kind, email, redirect_to: REDIRECT[kind] }),
  });

  let result = await readResponse(await make());
  if (!result.ok && (result.status === 404 || /not found|no user|does not exist/i.test(result.text))) {
    await fetchImpl(`${base}/auth/v1/admin/users`, {
      method: "POST",
      headers: serviceHeaders(service),
      body: JSON.stringify({ email, email_confirm: true }),
    }).catch(() => null);
    result = await readResponse(await make());
  }
  if (!result.ok) throw new Error("generate_link");

  const link = String(
    result.payload?.action_link ||
    result.payload?.properties?.action_link ||
    result.payload?.data?.action_link ||
    "",
  ).trim();
  const token = String(
    result.payload?.email_otp ||
    result.payload?.properties?.email_otp ||
    result.payload?.data?.email_otp ||
    "",
  ).trim();
  if (!link) throw new Error("no_link");
  return { link, token };
}

async function refusal(response) {
  const text = await response.text().catch(() => "");
  let payload = null;
  try {
    payload = JSON.parse(text);
  } catch {
    payload = null;
  }
  return {
    ok: false,
    status: response.status,
    detail: String(payload?.message || payload?.code || payload?.name || payload?.error || "").slice(0, 300),
  };
}

/** Brevo v3: sender and reply-to are the same verified address, key in a header. */
async function sendBrevo({ key, email, subject, html, fetchImpl }) {
  const response = await fetchImpl(BREVO_ENDPOINT, {
    method: "POST",
    headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { name: MAIL_SENDER_NAME, email: MAIL_SENDER_EMAIL },
      to: [{ email }],
      replyTo: { email: MAIL_REPLY_TO },
      subject,
      htmlContent: html,
    }),
  });
  if (response.ok) return { ok: true, status: response.status, provider: "brevo" };
  return { ...(await refusal(response)), provider: "brevo" };
}

/** The old provider, kept only for when there is no Brevo key yet. */
async function sendResend({ key, email, subject, html, fetchImpl }) {
  const response = await fetchImpl(RESEND_ENDPOINT, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from: MAIL_FROM, to: [email], reply_to: MAIL_REPLY_TO, subject, html }),
  });
  if (response.ok) return { ok: true, status: response.status, provider: "resend" };
  return { ...(await refusal(response)), provider: "resend" };
}

async function sendMail({ provider, key, email, subject, html, fetchImpl }) {
  if (provider === "brevo") return sendBrevo({ key, email, subject, html, fetchImpl });
  return sendResend({ key, email, subject, html, fetchImpl });
}

/** Stamp the provider on the row the reserve call already wrote. Best effort. */
async function markProvider({ base, service, id, provider, fetchImpl }) {
  if (!id || !base || !service) return;
  try {
    await fetchImpl(`${base}/rest/v1/upl_mail_log?id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { ...serviceHeaders(service), prefer: "return=minimal" },
      body: JSON.stringify({ provider }),
    });
  } catch {
    // The mail is already out. A log miss must not look like a send failure.
  }
}

// One table read per key name per warm isolate. The environment always wins,
// so a changed secret takes effect at once. A key that is not there is looked
// for again on the next request, so a row added later starts to work by itself.
const storedKeys = new Map();
const storedKeysRead = new Set();

function resetMailKeyCache() {
  storedKeys.clear();
  storedKeysRead.clear();
}

async function readStoredKey({ base, service, fetchImpl, name }) {
  if (!base || !service) return "";
  const query = new URLSearchParams({ name: `eq.${name}`, select: "value", limit: "1" });
  let response;
  try {
    response = await fetchImpl(`${base}/rest/v1/upl_secrets?${query.toString()}`, {
      headers: { ...serviceHeaders(service), accept: "application/json" },
    });
  } catch {
    return "";
  }
  if (!response.ok) return "";
  const rows = await response.json().catch(() => []);
  const row = Array.isArray(rows) ? rows[0] : null;
  return String(row?.value || "").trim();
}

/** The environment secret first, then the locked table. Nothing else. */
async function mailKey(name, { env, base, service, fetchImpl }) {
  const fromEnv = readEnv(env, name);
  if (fromEnv) return fromEnv;
  if (storedKeysRead.has(name)) return storedKeys.get(name) || "";
  const value = await readStoredKey({ base, service, fetchImpl, name });
  if (value) {
    storedKeys.set(name, value);
    storedKeysRead.add(name);
  }
  return value;
}

/**
 * Brevo first. Resend answers only when there is no Brevo key at all, so a
 * missing row never stops the mail. Null means neither key is there.
 */
async function pickProvider({ env, base, service, fetchImpl }) {
  const brevoKey = await mailKey("BREVO_API_KEY", { env, base, service, fetchImpl });
  if (brevoKey) return { provider: "brevo", key: brevoKey };
  const resendKey = await mailKey("RESEND_API_KEY", { env, base, service, fetchImpl });
  if (resendKey) return { provider: "resend", key: resendKey };
  return null;
}

/** One handler for tests and the edge runtime. */
async function handleMail(request, deps = {}) {
  const fetchImpl = typeof deps.fetch === "function" ? deps.fetch : fetch;
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "POST") return json({ error: "method" }, 405);

  let body = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad_body" }, 400);
  }

  const email = String(body?.email ?? "").trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) return json({ error: "bad_email" }, 400);

  const kind = normalizeKind(body?.kind);
  if (!kind) return json({ error: "bad_kind" }, 400);
  const lang = normalizeLang(body?.lang);

  const base = readEnv(deps.env, "SUPABASE_URL");
  const service = readEnv(deps.env, "SUPABASE_SERVICE_ROLE_KEY");

  // No key, no work: one clear answer and nothing else.
  const send = await pickProvider({ env: deps.env, base, service, fetchImpl });
  if (!send) return json({ error: "no_resend_key" }, 503);
  if (!base || !service) return json({ error: "not_configured" }, 503);

  const hashEmail = typeof deps.hashEmail === "function" ? deps.hashEmail : defaultHashEmail;
  const hash = await hashEmail(email);

  const limit = await reserve({ base, service, hash, kind, fetchImpl });
  if (!limit.ok) {
    if (limit.reason === "rate") {
      return json({ error: "rate_limited", retryAfter: limit.retryAfter }, 429);
    }
    return json({ error: "rate_unavailable" }, 503);
  }

  let built = { link: "", token: "" };
  if (!LINKLESS_KINDS.has(kind)) {
    try {
      built = await buildLink({ base, service, email, kind, fetchImpl });
    } catch {
      return json({ error: "link_failed" }, 502);
    }
  }

  const html = fillTemplate(MAIL_TEMPLATES[kind], {
    link: built.link,
    email,
    token: built.token,
  });

  let sent;
  try {
    sent = await sendMail({ ...send, email, subject: subjectFor(kind, lang), html, fetchImpl });
  } catch {
    return json({ error: "send_failed" }, 502);
  }
  await markProvider({ base, service, id: limit.id, provider: send.provider, fetchImpl });
  if (!sent.ok) {
    // The provider's own words: a status and a short message, never the key or the link.
    console.error(`upl-mail: ${send.provider} refused`, sent.status, sent.detail || "");
    return json({ error: "send_failed" }, 502);
  }

  return json({ ok: true, kind, provider: send.provider }, 200);
}

// ---- handler ----
// Uplift — upl-mail handler. Sends the sign-in code, recovery, invite and
// waitlist mail from our own code. BREVO_API_KEY (Resend is the fallback),
// SUPABASE_URL and the service role key are read on the server. Neither the
// key nor the link is ever logged.

Deno.serve(async (request: Request) => {
  try {
    return await handleMail(request, { env: Deno.env, fetch });
  } catch (error) {
    console.error("upl-mail failed", error instanceof Error ? error.message : "unknown");
    return new Response(
      JSON.stringify({ error: "failed" }),
      { status: 500, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } },
    );
  }
});
