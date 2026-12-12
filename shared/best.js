// Uplift — the week in upgrades. Pure functions: the static build script and
// the tests use the same ranking, wording and markup. Nothing is invented: a
// row without a real gain, a real host and a real published slug is dropped.

import { BUILD_STYLES } from "./build.js";

export const WEEK_DAYS = 7;
export const HOME_STRIP = 6;
export const BEST_PAGE_SIZE = 24;

const STYLE_NAMES = new Map(BUILD_STYLES.map((style) => [style.key, style.en]));

export function styleName(key) {
  const name = STYLE_NAMES.get(String(key || ""));
  return name || String(key || "Brand");
}

export function gainOf(row) {
  if (Number.isFinite(Number(row?.gain))) return Math.max(0, Number(row.gain));
  return Math.max(0, (Number(row?.score_after) || 0) - (Number(row?.score_before) || 0));
}

export function cleanBestRow(row) {
  const host = String(row?.host || "").trim().toLowerCase();
  const slug = String(row?.slug || "").trim();
  const before = Number(row?.before ?? row?.score_before);
  const after = Number(row?.after ?? row?.score_after);
  if (!host || !slug) return null;
  if (!Number.isFinite(before) || !Number.isFinite(after)) return null;
  if (before < 0 || before > 100 || after < 0 || after > 100) return null;
  return {
    host,
    slug,
    before,
    after,
    gain: Math.max(0, after - before),
    style: String(row?.style || "brand"),
    visits: Math.max(0, Number(row?.visits) || 0),
    when: String(row?.when ?? row?.created_at ?? ""),
  };
}

// Gain first, then visits, then the newer row. Ties stay stable.
export function rankBest(rows) {
  const sorted = (Array.isArray(rows) ? rows : [])
    .map(cleanBestRow)
    .filter(Boolean)
    .sort((a, b) => {
      if (b.gain !== a.gain) return b.gain - a.gain;
      if (b.visits !== a.visits) return b.visits - a.visits;
      return Date.parse(b.when) - Date.parse(a.when);
    });
  // One entry per published copy: the best row for that address wins.
  const seen = new Set();
  return sorted.filter((row) => {
    if (seen.has(row.slug)) return false;
    seen.add(row.slug);
    return true;
  });
}

export function weekStats(rows) {
  const list = Array.isArray(rows) ? rows : [];
  if (list.length === 0) {
    return { count: 0, avgGain: null, bestGain: null, topStyle: null };
  }
  const gains = list.map(gainOf);
  const total = gains.reduce((sum, gain) => sum + gain, 0);
  const counts = new Map();
  for (const row of list) {
    const key = String(row?.style || "brand");
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  let topStyle = null;
  let topCount = -1;
  for (const [key, count] of counts) {
    if (count > topCount || (count === topCount && styleName(key) < styleName(topStyle))) {
      topStyle = key;
      topCount = count;
    }
  }
  return {
    count: list.length,
    avgGain: Math.round((total / list.length) * 10) / 10,
    bestGain: Math.max(...gains),
    topStyle,
  };
}

export function emptyLine(count) {
  if (count <= 0) return "No upgrades this week yet.";
  if (count === 1) return "Only one upgrade this week. Here it is.";
  if (count === 2) return "Only two upgrades this week. Here they are.";
  return "";
}

export function formatGain(gain) {
  const value = Number(gain) || 0;
  return `+${Number.isInteger(value) ? value : value.toFixed(1)}`;
}

export function formatDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function entryHtml(row, index) {
  const host = escapeHtml(row.host);
  const slug = escapeHtml(row.slug);
  const name = escapeHtml(styleName(row.style));
  const date = escapeHtml(formatDate(row.when));
  const visits = row.visits === 1 ? "1 visit" : `${row.visits} visits`;
  return `<li class="best-item glass reveal" style="--best-i:${index}">
  <div class="best-item__top">
    <p class="best-item__host">${host}</p>
    <p class="best-item__date"><time datetime="${escapeHtml(row.when)}" data-date="${escapeHtml(row.when)}">${date}</time></p>
  </div>
  <p class="best-item__scores">
    <span class="best-item__before">${row.before}</span>
    <span class="best-item__arrow" aria-hidden="true">→</span>
    <span class="best-item__after">${row.after}</span>
    <span class="best-item__gain">${formatGain(row.gain)}</span>
  </p>
  <p class="best-item__meta"><span data-i18n="style.${escapeHtml(row.style)}">${name}</span><span class="best-item__dot" aria-hidden="true">·</span><span data-i18n="${row.visits === 1 ? "best.visit" : "best.visits"}" data-i18n-count="${row.visits}">${visits}</span></p>
  <div class="best-item__links">
    <a class="btn btn--quiet best-item__link" href="https://${host}" rel="noopener" data-i18n="best.openLive">Open the live page</a>
    <a class="btn btn--quiet best-item__link" href="/s/${slug}" data-i18n="best.openCopy">Open the copy</a>
    <a class="best-item__card" href="/card?host=${encodeURIComponent(row.host)}&amp;v=1" target="_blank" rel="noopener" data-i18n="best.card">Card</a>
  </div>
</li>`;
}

export function renderEmpty() {
  return `<div class="best-empty glass" data-best-empty>
  <p class="best-empty__line" data-i18n="best.empty">${emptyLine(0)}</p>
  <a class="btn best-empty__cta" href="/build" data-i18n="best.build">Build a site</a>
</div>`;
}

export function renderBestList(rows, { limit = BEST_PAGE_SIZE } = {}) {
  const list = rankBest(rows).slice(0, limit);
  if (list.length === 0) return renderEmpty();
  const line = emptyLine(list.length);
  const note = line ? `<p class="best-note">${line}</p>` : "";
  return `${note}<ol class="best-list">${list.map(entryHtml).join("\n")}</ol>`;
}

// The full page: 24 entries at a time, the rest wait behind one button.
export function renderBestPage(rows) {
  const list = rankBest(rows);
  if (list.length === 0) return { count: 0, list: renderEmpty(), more: "" };
  const line = emptyLine(list.length);
  const note = line ? `<p class="best-note">${line}</p>` : "";
  const items = list.map((row, index) => {
    const html = entryHtml(row, index);
    return index < BEST_PAGE_SIZE ? html : html.replace('class="best-item glass reveal"', 'class="best-item glass reveal" hidden');
  });
  const more = list.length > BEST_PAGE_SIZE
    ? `<div class="best-more"><button class="btn btn--quiet" type="button" data-best-more data-i18n="best.showMore">Show more</button><p class="small muted" data-best-more-note data-i18n="best.moreWeek" data-i18n-count="${list.length - BEST_PAGE_SIZE}">${list.length - BEST_PAGE_SIZE} more this week</p></div>`
    : "";
  return {
    count: list.length,
    list: `${note}<ol class="best-list" data-best-all>${items.join("\n")}</ol>`,
    more,
  };
}

export function renderHomeStrip(rows) {
  const list = rankBest(rows).slice(0, HOME_STRIP);
  if (list.length === 0) return renderEmpty();
  const line = emptyLine(list.length);
  const note = line ? `<p class="best-note">${line}</p>` : "";
  return `${note}<ol class="best-list best-list--home">${list.map(entryHtml).join("\n")}</ol>`;
}

export function renderWeekStats(stats) {
  const count = stats?.count || 0;
  const avg = stats?.avgGain;
  const best = stats?.bestGain;
  const top = stats?.topStyle ? styleName(stats.topStyle) : null;
  const value = (text) => (text === null || text === undefined ? "-" : text);
  return `<dl class="week-stats" data-week-stats>
  <div class="week-stat"><dt>Upgrades this week</dt><dd>${value(count || null)}</dd></div>
  <div class="week-stat"><dt>Average gain</dt><dd>${avg === null || avg === undefined ? "-" : formatGain(avg)}</dd></div>
  <div class="week-stat"><dt>Best gain</dt><dd>${best === null || best === undefined ? "-" : formatGain(best)}</dd></div>
  <div class="week-stat"><dt>Top style</dt><dd>${value(top)}</dd></div>
</dl>`;
}
