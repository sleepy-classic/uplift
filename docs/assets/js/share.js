// Uplift — sharing helpers. The public result link is the same one the badge
// uses, so a share never points at an owner room or a private page.

export const COPIED_MS = 2000;

const timers = new WeakMap();

/** The public result page for one checked address. */
export function publicResultUrl({ origin, url, lang = "" } = {}) {
  const base = String(origin || "").replace(/\/+$/, "");
  const target = String(url || "").trim();
  if (!base || !target) return "";
  const query = ["en", "de", "es", "fr", "tr"].includes(lang) ? `?lang=${lang}` : "";
  return `${base}/result${query}#u=${encodeURIComponent(target)}`;
}

/** The public invite page, with the host when there is one. */
export function inviteUrl({ origin, host = "", lang = "" } = {}) {
  const base = String(origin || "").replace(/\/+$/, "");
  if (!base) return "";
  const clean = String(host || "").trim().replace(/^www\./i, "");
  const query = ["en", "de", "es", "fr", "tr"].includes(lang) ? `lang=${lang}` : "";
  if (!clean) return query ? `${base}/invite?${query}` : `${base}/invite`;
  return `${base}/invite?host=${encodeURIComponent(clean)}${query ? `&${query}` : ""}`;
}

export function whatsappUrl(text) {
  return `https://wa.me/?text=${encodeURIComponent(String(text || ""))}`;
}

export function mailtoUrl({ subject = "", body = "" } = {}) {
  return `mailto:?subject=${encodeURIComponent(String(subject || ""))}&body=${encodeURIComponent(String(body || ""))}`;
}

/** Copy text with the clipboard API, then the old selection fallback. */
export async function copyText(text, clipboard = globalThis.navigator?.clipboard) {
  const value = String(text ?? "");
  if (!value) return false;
  try {
    if (clipboard?.writeText) {
      await clipboard.writeText(value);
      return true;
    }
  } catch {
    /* The fallback below still has a chance. */
  }
  if (typeof document === "undefined") return false;
  const area = document.createElement("textarea");
  area.value = value;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.top = "-1000px";
  document.body.append(area);
  area.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }
  area.remove();
  return copied;
}

/**
 * Change one label to "Copied", then put the old word back after two seconds.
 * A second press restarts the clock instead of leaving two timers running.
 */
export function flashCopied(node, copiedLabel, resetLabel, options = {}) {
  if (!node) return null;
  const set = options.setTimeout || globalThis.setTimeout;
  const clear = options.clearTimeout || globalThis.clearTimeout;
  const previous = timers.get(node);
  if (previous) clear(previous);
  node.textContent = copiedLabel;
  const timer = set(() => {
    node.textContent = resetLabel;
    timers.delete(node);
  }, COPIED_MS);
  timers.set(node, timer);
  return timer;
}
