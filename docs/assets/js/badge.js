// Uplift — the embed line for the badge. It points at the public result page,
// never at the owner room, and carries no email address and no key.

export const BADGE_WIDTH = 220;
export const BADGE_HEIGHT = 64;

function scoreOf(value) {
  if (value === null || value === undefined || value === "") return null;
  const score = Number(value);
  if (!Number.isFinite(score)) return null;
  return Math.max(0, Math.min(100, Math.round(score)));
}

function attr(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** The alt text names the score, so the picture is useful without sight. */
export function badgeAlt(value) {
  const score = scoreOf(value);
  if (score === null) return "";
  return `Checked by Uplift — score ${score} out of 100`;
}

/**
 * The exact line a customer pastes into their page.
 * `resultUrl` is the address that was checked, not the Uplift page.
 */
export function badgeLine({ origin, resultUrl = "", host = "", score } = {}) {
  const value = scoreOf(score);
  if (!origin || !host || value === null) return "";
  const base = String(origin).replace(/\/+$/, "");
  const badge = `${base}/badge?host=${encodeURIComponent(host)}&v=1`;
  const page = `${base}/result#u=${encodeURIComponent(resultUrl || host)}`;
  return `<a href="${attr(page)}" target="_blank" rel="noopener"><img src="${attr(badge)}" width="${BADGE_WIDTH}" height="${BADGE_HEIGHT}" alt="${attr(badgeAlt(value))}"></a>`;
}
