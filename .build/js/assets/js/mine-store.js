// Uplift — the checks kept on this device. Browser storage only: no account,
// no email, no key, and no request to a server.

export const MINE_KEY = "uplift:checks";
export const MAX_CHECKS = 20;

function defaultStorage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

function cleanHost(value) {
  return String(value ?? "").trim().replace(/^www\./i, "").slice(0, 80);
}

function cleanUrl(value, host) {
  const raw = String(value ?? "").trim().slice(0, 500);
  return raw || host;
}

function cleanStyle(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
}

function cleanScore(value) {
  if (value === null || value === undefined || value === "") return null;
  const score = Number(value);
  if (!Number.isFinite(score)) return null;
  return Math.max(0, Math.min(100, Math.round(score)));
}

function cleanDate(value) {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

/** One row from a finished check. Bad input is not a row. */
export function normalizeCheck(input = {}) {
  if (!input || typeof input !== "object") return null;
  const host = cleanHost(input.host);
  const score = cleanScore(input.score);
  if (!host || score === null) return null;
  return {
    host,
    url: cleanUrl(input.url, host),
    score,
    style: cleanStyle(input.style),
    checkedAt: cleanDate(input.checkedAt),
  };
}

/** Newest first, at most twenty. A blocked or broken store reads as empty. */
export function readChecks(storage = defaultStorage()) {
  if (!storage) return [];
  try {
    const parsed = JSON.parse(storage.getItem(MINE_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeCheck)
      .filter(Boolean)
      .sort((a, b) => Date.parse(b.checkedAt) - Date.parse(a.checkedAt))
      .slice(0, MAX_CHECKS);
  } catch {
    return [];
  }
}

/** Save one check. False means the device refused the write. */
export function saveCheck(input, storage = defaultStorage()) {
  const entry = normalizeCheck(input);
  if (!entry || !storage) return false;
  try {
    const next = [entry, ...readChecks(storage)].slice(0, MAX_CHECKS);
    storage.setItem(MINE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

/** Remove one row by its place in the newest-first list. */
export function forgetCheck(index, storage = defaultStorage()) {
  if (!storage || !Number.isInteger(index) || index < 0) return false;
  const list = readChecks(storage);
  if (index >= list.length) return false;
  list.splice(index, 1);
  try {
    storage.setItem(MINE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** Remove every row. False means the device refused the write. */
export function clearChecks(storage = defaultStorage()) {
  if (!storage) return false;
  try {
    storage.removeItem(MINE_KEY);
    return true;
  } catch {
    return false;
  }
}
