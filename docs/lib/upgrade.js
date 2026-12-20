// Uplift — the browser side of the upgrade. The model key lives only in the
// Supabase function. This file sends a page address and a style seed, and gets
// back a real page written by the model, with its proof of kept facts.
import { UPGRADE_ENDPOINT, UPGRADE_JOB_ENDPOINT, VERSION } from "../assets/js/config.js?v=1.51.0";
import { readNdjson } from "./ndjson.js?v=1.51.0";

export class UpgradeError extends Error {}

/** The job function is not deployed yet, or it does not know this call. */
export class JobUnavailable extends Error {}

export function jobUnavailable(error) {
  return error instanceof JobUnavailable;
}

async function jobCall(body, signal) {
  let response;
  try {
    response = await fetch(UPGRADE_JOB_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal,
      credentials: "omit",
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new JobUnavailable("The job service is not reachable.");
  }
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (response.status === 404 || response.status === 405 || response.status === 501) {
    throw new JobUnavailable("The job service is not here yet.");
  }
  if (payload?.error?.code === "UNKNOWN_ACTION") {
    throw new JobUnavailable("The job service does not know this call yet.");
  }
  if (!response.ok || !payload?.ok || !payload?.job) {
    throw new UpgradeError(payload?.error?.message || "The upgrade job did not answer.");
  }
  return payload.job;
}

/** Start a job. The read step runs before this answers. */
export function startUpgradeJob({ url = "", style = "brand", answers = null, signal } = {}) {
  return jobCall({ action: "start", url, style, answers: answers || undefined }, signal);
}

/** Run the next step of a job and get its status back. */
export function stepUpgradeJob(jobId, { signal } = {}) {
  return jobCall({ action: "step", jobId }, signal);
}

/** Read a job without running a step. */
export function getUpgradeJob(jobId, { signal } = {}) {
  return jobCall({ action: "status", jobId }, signal);
}

/**
 * Build a better version of a page.
 * @param {{url?: string, html?: string|null, style?: string, answers?: object|null, signal?: AbortSignal}} input
 * @returns {Promise<object>} the page, the changes, the scores and the kept facts.
 */
function normaliseUpgrade(payload, style) {
  return {
    html: payload.html,
    beforeHtml: typeof payload.beforeHtml === "string" ? payload.beforeHtml : "",
    changes: Array.isArray(payload.changes) ? payload.changes : [],
    scoreBefore: Number(payload.scoreBefore) || 0,
    scoreAfter: Number(payload.scoreAfter) || 0,
    brand: payload.brand && typeof payload.brand === "object" ? payload.brand : null,
    identity: payload.identity && typeof payload.identity === "object" ? payload.identity : null,
    answers: payload.answers && typeof payload.answers === "object" ? payload.answers : null,
    features: payload.features && typeof payload.features === "object" ? payload.features : null,
    sections: Array.isArray(payload.sections) ? payload.sections : [],
    summary: payload.summary && typeof payload.summary === "object" ? payload.summary : null,
    widgets: Array.isArray(payload.widgets) ? payload.widgets : [],
    engine: payload.engine === "model" ? "model" : "rules",
    engineDetail: payload.engineDetail || payload.engine || "rules",
    mode: payload.mode === "ai" ? "ai" : "rules",
    kept: payload.kept && typeof payload.kept === "object" ? payload.kept : null,
    keptText: typeof payload.keptText === "string" ? payload.keptText : "",
    imagesKept: Number(payload.imagesKept) || 0,
    imagesTotal: Number(payload.imagesTotal) || 0,
    note: typeof payload.note === "string" ? payload.note : "",
    caps: payload.caps && typeof payload.caps === "object" ? payload.caps : null,
    quality: payload.quality && typeof payload.quality === "object" ? payload.quality : null,
    accessibility: payload.accessibility && typeof payload.accessibility === "object" ? payload.accessibility : null,
    repairs: Number(payload.repairs) || 0,
    modelCalls: Number(payload.modelCalls) || 0,
    takesMs: Number(payload.takesMs) || 0,
    style: payload.style || style,
    version: payload.version || VERSION,
  };
}

export async function generateUpgrade({ url = "", html = "", style = "brand", answers = null, signal, onProgress = null } = {}) {
  if (!url && !html) {
    throw new UpgradeError("We need the address of a page first.");
  }

  let response;
  try {
    response = await fetch(UPGRADE_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/x-ndjson, application/json" },
      body: JSON.stringify({ url, html: html || undefined, style, answers: answers || undefined, stream: true }),
      signal,
      credentials: "omit",
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new UpgradeError("We could not reach the upgrade service. Check your connection and try again.");
  }

  let payload = null;
  try {
    // Newer deployments stream progress lines then one final payload; older
    // ones answer with a single JSON body and the same shape.
    payload = await readNdjson(response, onProgress);
    if (payload === null) payload = await response.json();
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    if (error?.stream) {
      const failure = new UpgradeError(error.message || "The upgrade did not finish. Try again in a minute.");
      failure.status = error.status || response.status;
      failure.code = error.code || "";
      throw failure;
    }
    payload = null;
  }

  if (!response.ok || !payload?.ok || typeof payload.html !== "string" || !payload.html) {
    const failure = new UpgradeError(
      payload?.error?.message || "The upgrade did not finish. Try again in a minute.",
    );
    // The page needs the real status to tell a too-large page from a failure.
    failure.status = response.status;
    throw failure;
  }

  return normaliseUpgrade(payload, style);
}
