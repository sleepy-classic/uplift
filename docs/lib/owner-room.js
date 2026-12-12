// Uplift — owner room rules. Pure helpers, shared by the page and the tests.

/** The change line under one big number. No last-week data shows "-". */
export function weekChange(current, previous) {
  const now = Number(current) || 0;
  const then = Number(previous);
  if (previous === null || previous === undefined || previous === "" || !Number.isFinite(then)) {
    return { delta: null, text: "-", dir: "none" };
  }
  const delta = now - then;
  if (delta === 0) return { delta: 0, text: "0", dir: "flat" };
  return {
    delta,
    text: delta > 0 ? `+${delta}` : `-${Math.abs(delta)}`,
    dir: delta > 0 ? "up" : "down",
  };
}

/** A quiet day keeps a bar element with height 0, never a gap. */
export function barHeight(count, max, height) {
  const value = Math.max(0, Number(count) || 0);
  const top = Math.max(0, Number(max) || 0);
  const size = Math.max(0, Number(height) || 0);
  if (!top || !value) return 0;
  return Math.round((value / top) * size * 100) / 100;
}

export function emptyRoom() {
  const days = [];
  const today = new Date();
  for (let i = 6; i >= 0; i -= 1) {
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
    days.push({ date: date.toISOString().slice(0, 10), upgrades: 0, publishes: 0 });
  }
  return {
    publishedAll: 0,
    publishedWeek: 0,
    publishedPrev: null,
    upgradesWeek: 0,
    upgradesPrev: null,
    signupsWeek: 0,
    signupsPrev: null,
    freeUsed: 0,
    freeWeek: 0,
    freePrev: null,
    daily: days,
    recent: [],
  };
}

/** The four top numbers, in reading order. */
export function kpiList(room) {
  const source = room || {};
  return [
    { key: "published", label: "Sites published", value: source.publishedAll, previous: source.publishedPrev, period: source.publishedWeek },
    { key: "upgrades", label: "Upgrades this week", value: source.upgradesWeek, previous: source.upgradesPrev, period: source.upgradesWeek },
    { key: "signups", label: "Sign-ups this week", value: source.signupsWeek, previous: source.signupsPrev, period: source.signupsWeek },
    { key: "free", label: "Free sites used", value: source.freeUsed, previous: source.freePrev, period: source.freeWeek },
  ];
}

/** Short day label for the chart, e.g. "Thu 10". */
export function dayLabel(date, locale = "en-GB") {
  const parsed = new Date(`${String(date).slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return String(date || "");
  return parsed.toLocaleDateString(locale, { weekday: "short", day: "numeric", timeZone: "UTC" });
}
