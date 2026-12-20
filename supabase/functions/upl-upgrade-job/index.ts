// Uplift — upl-upgrade-job. One self-contained edge function.
//
// Deploy alone:
//   npx supabase functions deploy upl-upgrade-job --project-ref lwxtgbleoysggleccprd --no-verify-jwt
//
// It runs the upgrade as short steps, one step per call, and saves each step
// in the database before it answers. A cut step keeps the steps before it.
// The heavy page writing stays in the existing upl-upgrade function; this
// function only reads the page, calls that function, and keeps the state.
//
// No local imports: this file must deploy on its own.

const VERSION = "1.51.0";
const TABLE = "upl_upgrade_jobs";
const STEP_ORDER = ["read", "write"];
// The page writer gets 130 s. The read step has its own 12 s, so the two
// steps never add up inside one call.
export const WRITE_BUDGET_MS = 130_000;
const STEP_LIMIT_MS = WRITE_BUDGET_MS;
// The model needs the structure and the words, not the scripts or the blobs.
export const TRIM_LIMIT = 60_000;
const JOB_CAP_MS = 15 * 60 * 1000;
const LEASE_MS = 120_000;
const FETCH_TIMEOUT_MS = 12_000;
const MAX_HTML_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const STYLES = [
  "brand", "aurora", "neon", "space", "solar", "chrome", "hologram",
  "liquidaurora", "prism", "neonliquid", "obsidian", "velvet", "linen",
];

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization, apikey, x-client-info",
  "access-control-max-age": "86400",
};

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...CORS,
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function failure(status, code, message) {
  return json({ ok: false, error: { code, message } }, status);
}

function env(name) {
  try {
    return Deno.env.get(name) || "";
  } catch {
    return "";
  }
}

function supabaseUrl() {
  return env("SUPABASE_URL").replace(/\/+$/, "");
}

function serviceKey() {
  return env("SUPABASE_SERVICE_ROLE_KEY") || env("SUPABASE_ANON_KEY");
}

/* ------------------------------------------------------------------ rules */

/** The first step that is not done, or "done". */
export function nextStep(steps) {
  for (const step of STEP_ORDER) {
    if (!steps || steps[step] !== "done") return step;
  }
  return "done";
}

/** One honest cap: fifteen minutes of steps. */
export function capReached(createdAt, now = Date.now()) {
  const started = new Date(createdAt).getTime();
  if (!Number.isFinite(started)) return false;
  return now - started >= JOB_CAP_MS;
}

/** A step that fails keeps the steps before it. */
export function applyStepResult(steps, step, ok) {
  const next = { ...(steps || {}) };
  next[step] = ok ? "done" : "failed";
  return next;
}

/** A small, honest progress number the page can show while it polls. */
export function jobProgress(steps, status) {
  if (status === "done") return 100;
  if (status === "too_large") return 92;
  if (steps?.read !== "done") return 12;
  if (steps?.write === "done") return 100;
  return 45;
}

/** The shape the site reads. Never includes the page HTML. */
export function jobView(row, now = Date.now()) {
  const steps = row?.steps || {};
  const created = row?.created_at ? new Date(row.created_at).getTime() : now;
  const capped = row?.status === "too_large" || (row?.status === "running" && capReached(row?.created_at, now));
  const status = capped && row?.status === "running" ? "too_large" : row?.status || "running";
  const stage = row?.error?.step || nextStep(steps);
  return {
    id: row?.id || "",
    status,
    step: stage,
    nextStep: nextStep(steps),
    steps,
    progress: { percent: jobProgress(steps, status), stage, done: status === "done" },
    elapsedMs: Math.max(0, now - created),
    capped: Boolean(capped),
    result: row?.result || null,
    error: row?.error || null,
    version: VERSION,
  };
}

/** Only a normal public web address. No local hosts, no private ranges. */
export function safeTarget(raw) {
  const text = String(raw || "").trim();
  if (!text) return { ok: false, code: "NO_URL", message: "Send the address of a page." };
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`;
  let url;
  try {
    url = new URL(withScheme);
  } catch {
    return { ok: false, code: "BAD_URL", message: "That address is not a web address." };
  }
  if (!/^https?:$/.test(url.protocol)) {
    return { ok: false, code: "BAD_URL", message: "Only http and https pages can be read." };
  }
  if (url.username || url.password) {
    return { ok: false, code: "BAD_URL", message: "That address has a login in it. Send the plain address." };
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (isPrivateHost(host)) {
    return { ok: false, code: "PRIVATE", message: "That address is inside a private network, so Uplift cannot read it." };
  }
  return { ok: true, url: url.toString() };
}

export function isPrivateHost(host) {
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".home.arpa")) return true;
  if (host === "metadata.google.internal") return true;
  const ip = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ip) {
    const [a, b] = [Number(ip[1]), Number(ip[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (host.includes(":")) {
    if (host === "::1" || host === "::") return true;
    if (/^f[cd][0-9a-f]{2}:/.test(host)) return true;
    if (/^fe[89ab][0-9a-f]:/.test(host)) return true;
  }
  return false;
}

/* ------------------------------------------------------------------ trim */

/** Keep the head, the text, the class names and the order. Drop the weight. */
export function trimHtml(html, limit = TRIM_LIMIT) {
  let out = String(html || "");
  out = out.replace(/<!--[\s\S]*?-->/g, " ");
  out = out.replace(/<script\b[\s\S]*?<\/script>/gi, " ");
  out = out.replace(/<style\b[\s\S]*?<\/style>/gi, " ");
  out = out.replace(/<svg\b[\s\S]*?<\/svg>/gi, " ");
  out = out.replace(/<noscript\b[\s\S]*?<\/noscript>/gi, " ");
  out = out.replace(/<template\b[\s\S]*?<\/template>/gi, " ");
  out = out.replace(/<link\b[^>]*>/gi, " ");
  out = out.replace(/<meta\b[^>]*>/gi, " ");
  out = out.replace(/data:[\w/+.-]+;base64,[A-Za-z0-9+/=]+/g, " ");
  out = out.replace(/\s[\w:.-]+=("[^"]{300,}"|'[^']{300,}')/g, " ");
  out = out.replace(/\s+/g, " ");
  out = out.replace(/>\s+</g, "><");
  if (out.length > limit) out = cutHtml(out, limit);
  return out;
}

/** A hard cut keeps the head and stops at a tag end, so the HTML still parses. */
export function cutHtml(html, limit) {
  const headEnd = html.search(/<\/head>/i);
  const head = headEnd > 0 && headEnd + 7 < limit ? html.slice(0, headEnd + 7) : "";
  const rest = head ? html.slice(head.length) : html;
  const room = limit - head.length;
  if (room <= 0) return head.slice(0, limit);
  let body = rest.slice(0, room);
  const last = body.lastIndexOf(">");
  if (last > room * 0.8) body = body.slice(0, last + 1);
  return head + body;
}

/** The write step uses the saved copy. A retry never trims the page again. */
export function prepareWriteHtml(row, limit = TRIM_LIMIT) {
  const saved = String(row?.html || "");
  if (!saved) return { html: "", trimmed: false };
  if (saved.length <= limit) return { html: saved, trimmed: false };
  return { html: trimHtml(saved, limit), trimmed: true };
}

/* --------------------------------------------------------------- database */

function dbHeaders(extra = {}) {
  const key = serviceKey();
  return {
    apikey: key,
    authorization: `Bearer ${key}`,
    "content-type": "application/json",
    ...extra,
  };
}

async function db(path, init = {}) {
  const base = supabaseUrl();
  const key = serviceKey();
  if (!base || !key) throw new Error("The job store is not configured.");
  const response = await fetch(`${base}/rest/v1/${TABLE}${path}`, {
    ...init,
    headers: dbHeaders(init.headers),
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 200).replace(/\s+/g, " ");
    throw new Error(`The job store answered ${response.status}. ${detail}`);
  }
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

async function createJob({ url, style, answers }) {
  const now = new Date().toISOString();
  const rows = await db("?select=*", {
    method: "POST",
    headers: { prefer: "return=representation" },
    body: JSON.stringify({
      url,
      style,
      answers: answers || null,
      steps: { read: "pending", write: "pending" },
      status: "running",
      // A new row has no other runner, so it is already claimed. This saves a
      // second database round trip before the read step starts.
      locked_at: now,
      updated_at: now,
    }),
  });
  return Array.isArray(rows) ? rows[0] : rows;
}

async function loadJob(id) {
  const rows = await db(`?id=eq.${encodeURIComponent(id)}&select=*`);
  return Array.isArray(rows) ? rows[0] || null : null;
}

/** One runner per job. A stale lease can be taken again after two minutes. */
async function claimJob(id, now = Date.now()) {
  const stale = new Date(now - LEASE_MS).toISOString();
  const rows = await db(
    `?id=eq.${encodeURIComponent(id)}&or=(locked_at.is.null,locked_at.lt.${encodeURIComponent(stale)})&select=*`,
    {
      method: "PATCH",
      headers: { prefer: "return=representation" },
      body: JSON.stringify({ locked_at: new Date(now).toISOString() }),
    },
  );
  return Array.isArray(rows) ? rows[0] || null : null;
}

async function saveJob(id, patch) {
  const rows = await db(`?id=eq.${encodeURIComponent(id)}&select=*`, {
    method: "PATCH",
    headers: { prefer: "return=representation" },
    body: JSON.stringify({ ...patch, locked_at: null, updated_at: new Date().toISOString() }),
  });
  return Array.isArray(rows) ? rows[0] || null : null;
}

/* ------------------------------------------------------------------ steps */

async function fetchPage(target) {
  let current = target;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const checked = safeTarget(current);
    if (!checked.ok) throw new Error(checked.message);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    let response;
    try {
      response = await fetch(checked.url, {
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; Uplift/1.47)",
          accept: "text/html,application/xhtml+xml",
        },
      });
    } finally {
      clearTimeout(timer);
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("That page sent a redirect with no address.");
      current = new URL(location, checked.url).toString();
      continue;
    }
    if (!response.ok) throw new Error(`That page answered ${response.status}.`);
    const type = (response.headers.get("content-type") || "").toLowerCase();
    if (type && !type.includes("text/html") && !type.includes("application/xhtml")) {
      throw new Error("That address is not a web page.");
    }
    const html = await response.text();
    if (!html.trim()) throw new Error("That page came back empty.");
    if (html.length > MAX_HTML_BYTES) {
      throw new Error("That page is larger than 2 MB of HTML, so Uplift stops before it gets slow.");
    }
    return { html, finalUrl: checked.url };
  }
  throw new Error("That page redirects too many times.");
}

async function runRead(row) {
  const page = await fetchPage(row.url);
  // Save the trimmed copy once. The write step and every retry use it.
  return { patch: { html: trimHtml(page.html) }, steps: applyStepResult(row.steps, "read", true) };
}

async function runWrite(row) {
  const base = supabaseUrl();
  if (!base) throw new Error("The upgrade service is not configured.");
  const prepared = prepareWriteHtml(row);
  if (!prepared.html) throw new Error("The page was not saved, so there is nothing to write.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), STEP_LIMIT_MS);
  let response;
  try {
    response = await fetch(`${base}/functions/v1/upl-upgrade`, {
      method: "POST",
      signal: controller.signal,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        html: prepared.html,
        url: row.url,
        style: row.style,
        answers: row.answers || undefined,
      }),
    });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("The page writer needed more than 130 seconds. The read page is kept, so the next try starts at the writing step.");
    }
    throw new Error("The page writer is not reachable just now.");
  } finally {
    clearTimeout(timer);
  }
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok || !payload?.ok || typeof payload.html !== "string" || !payload.html) {
    throw new Error(payload?.error?.message || `The page writer answered ${response.status}.`);
  }
  return {
    patch: prepared.trimmed ? { result: payload, html: prepared.html } : { result: payload },
    steps: applyStepResult(row.steps, "write", true),
  };
}

const RUNNERS = { read: runRead, write: runWrite };

async function runStep(row, step) {
  const runner = RUNNERS[step];
  if (!runner) throw new Error(`There is no step called ${step}.`);
  return runner(row);
}

/* ---------------------------------------------------------------- handler */

async function handle(request) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method === "GET") {
    const action = new URL(request.url).searchParams.get("action");
    if (action === "health") return json({ ok: true, version: VERSION, steps: STEP_ORDER });
    return failure(405, "METHOD", "Use POST with { \"action\": \"start\" }.");
  }
  if (request.method !== "POST") return failure(405, "METHOD", "Use POST.");

  let body = {};
  try {
    body = await request.json();
  } catch {
    return failure(400, "BAD_BODY", "Send a JSON body.");
  }
  const action = typeof body?.action === "string" ? body.action : "";
  if (!["start", "step", "status"].includes(action)) {
    // The old one-shot call has no action. Say so plainly, so the site can
    // fall back to the old function without a broken screen.
    return failure(400, "UNKNOWN_ACTION", "Use action start, step or status.");
  }

  if (action === "start") {
    const checked = safeTarget(body?.url);
    if (!checked.ok) return failure(400, checked.code, checked.message);
    const styleRaw = typeof body?.style === "string" ? body.style.trim().toLowerCase() : "brand";
    const style = STYLES.includes(styleRaw) ? styleRaw : "brand";
    const answers = body?.answers && typeof body.answers === "object" ? body.answers : null;

    // The page read and the job row insert do not depend on each other.
    const pageTask = fetchPage(checked.url);
    pageTask.catch(() => {});
    let row;
    try {
      row = await createJob({ url: checked.url, style, answers });
    } catch (error) {
      return failure(503, "STORE", String(error?.message || "The job store is not reachable."));
    }
    if (!row?.id) return failure(503, "STORE", "The job was not saved.");

    try {
      const page = await pageTask;
      const patch = { html: trimHtml(page.html) };
      const steps = applyStepResult(row.steps, "read", true);
      const saved = await saveJob(row.id, { ...patch, steps, status: "running", error: null });
      return json({ ok: true, job: jobView(saved || { ...row, ...patch, steps }) });
    } catch (error) {
      const steps = applyStepResult(row.steps, "read", false);
      const saved = await saveJob(row.id, {
        steps,
        status: "failed",
        error: { step: "read", message: String(error?.message || "The page could not be read.") },
      }).catch(() => null);
      return json({ ok: true, job: jobView(saved || { ...row, steps, status: "failed" }) });
    }
  }

  const id = typeof body?.jobId === "string" ? body.jobId.trim() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return failure(400, "BAD_JOB", "That job id is not valid.");
  }

  let row;
  try {
    row = await loadJob(id);
  } catch (error) {
    return failure(503, "STORE", String(error?.message || "The job store is not reachable."));
  }
  if (!row) return failure(404, "NO_JOB", "That job is not here any more.");

  if (action === "status") return json({ ok: true, job: jobView(row) });
  if (row.status === "done" || row.status === "too_large") {
    return json({ ok: true, job: jobView(row) });
  }
  if (row.status === "failed") {
    // "Try again from here": the failed step runs again, the done steps stay.
    const failed = row.error?.step && STEP_ORDER.includes(row.error.step) ? row.error.step : nextStep(row.steps);
    const steps = { ...row.steps, [failed]: "pending" };
    await saveJob(id, { status: "running", steps, error: null }).catch(() => null);
    row = { ...row, status: "running", steps, error: null };
  }
  if (capReached(row.created_at)) {
    const saved = await saveJob(id, {
      status: "too_large",
      error: { step: nextStep(row.steps), message: "This page is too big for now. The steps that finished are kept." },
    }).catch(() => null);
    return json({ ok: true, job: jobView(saved || { ...row, status: "too_large" }) });
  }

  const claimed = await claimJob(id).catch(() => null);
  if (!claimed) {
    // Another call is running this step. The site polls again in two seconds.
    return json({ ok: true, job: jobView(row) });
  }

  const step = nextStep(claimed.steps);
  if (step === "done") {
    const saved = await saveJob(id, { status: "done", error: null }).catch(() => null);
    return json({ ok: true, job: jobView(saved || { ...claimed, status: "done" }) });
  }

  try {
    const { patch, steps } = await runStep(claimed, step);
    const done = nextStep(steps) === "done";
    const saved = await saveJob(id, {
      ...patch,
      steps,
      status: done ? "done" : "running",
      error: null,
      attempts: Number(claimed.attempts || 0) + 1,
    });
    return json({ ok: true, job: jobView(saved || { ...claimed, ...patch, steps }) });
  } catch (error) {
    const steps = applyStepResult(claimed.steps, step, false);
    const saved = await saveJob(id, {
      steps,
      status: "failed",
      error: { step, message: String(error?.message || "That step stopped.") },
      attempts: Number(claimed.attempts || 0) + 1,
    }).catch(() => null);
    return json({ ok: true, job: jobView(saved || { ...claimed, steps, status: "failed" }) });
  }
}

if (typeof Deno !== "undefined" && typeof Deno.serve === "function") {
  Deno.serve((request) => {
    return handle(request).catch((error) => {
      console.error("upl-upgrade-job failed", error);
      return failure(500, "INTERNAL", "Something broke on our side. Try again in a minute.");
    });
  });
}
