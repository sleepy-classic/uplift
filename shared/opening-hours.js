// Uplift — opening hours parsed from a brief into a small, honest table.
// Only days named in the brief are rows. Closed days stay closed. A brief
// that gives only a time range gets one neutral row, never invented weekdays.

export const DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export const DAY_LABELS = {
  en: {
    mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday",
    fri: "Friday", sat: "Saturday", sun: "Sunday",
    hours: "Hours", daily: "Daily", day: "Day", time: "Hours", closed: "Closed",
  },
  de: {
    mon: "Montag", tue: "Dienstag", wed: "Mittwoch", thu: "Donnerstag",
    fri: "Freitag", sat: "Samstag", sun: "Sonntag",
    hours: "Zeiten", daily: "Täglich", day: "Tag", time: "Zeiten", closed: "Geschlossen",
  },
};

const DAY_ALIASES = {
  mon: ["mon", "monday", "mo", "montag"],
  tue: ["tue", "tues", "tuesday", "di", "dienstag"],
  wed: ["wed", "wednesday", "mi", "mittwoch"],
  thu: ["thu", "thur", "thurs", "thursday", "do", "donnerstag"],
  fri: ["fri", "friday", "fr", "freitag"],
  sat: ["sat", "saturday", "sa", "samstag"],
  sun: ["sun", "sunday", "so", "sonntag"],
};

const ALIAS_TO_KEY = new Map();
for (const [key, aliases] of Object.entries(DAY_ALIASES)) {
  for (const alias of aliases) ALIAS_TO_KEY.set(alias, key);
}

const DAY_TOKEN = "(?:Mon(?:day)?|Mo(?:ntag)?|Tue(?:s(?:day)?)?|Di(?:enstag)?|Wed(?:nesday)?|Mi(?:ttwoch)?|Thu(?:rs(?:day)?)?|Do(?:nnerstag)?|Fri(?:day)?|Fr(?:eitag)?|Sat(?:urday)?|Sa(?:mstag)?|Sun(?:day)?|So(?:nntag)?)\\.?";
const DAY_PART = `${DAY_TOKEN}(?:s)?`;
const DAY_RANGE_PART = `${DAY_PART}\\s*(?:(?:-|–|—|\\bto\\b|\\bbis\\b|\\bthrough\\b|\\bthru\\b)\\s*${DAY_PART})?`;
const DAY_SPEC = `${DAY_RANGE_PART}(?:\\s*(?:,|/|&|\\band\\b|\\bund\\b)\\s*${DAY_RANGE_PART})*`;

const TIME_RANGE_SRC = "\\d{1,2}(?:[:.]\\d{2})?\\s*(?:a\\.?m\\.?|p\\.?m\\.?)?\\s*(?:-|–|—|\\bto\\b|\\bbis\\b|\\buntil\\b)\\s*\\d{1,2}(?:[:.]\\d{2})?\\s*(?:a\\.?m\\.?|p\\.?m\\.?)?";
const TIME_PARTS = /(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\s*(?:-|–|—|\bto\b|\bbis\b|\buntil\b)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?/iu;

function cleanHours(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function dayKey(token) {
  const value = String(token || "").toLowerCase().replace(/\.$/, "").replace(/s$/, "");
  if (ALIAS_TO_KEY.has(value)) return ALIAS_TO_KEY.get(value);
  const withoutS = String(token || "").toLowerCase().replace(/\.$/, "");
  return ALIAS_TO_KEY.get(withoutS) || "";
}

function addDayRange(out, startKey, endKey) {
  const start = DAY_ORDER.indexOf(startKey);
  const end = DAY_ORDER.indexOf(endKey);
  if (start < 0 || end < 0) return;
  if (start <= end) {
    for (let index = start; index <= end; index += 1) out.push(DAY_ORDER[index]);
    return;
  }
  for (let index = start; index < DAY_ORDER.length; index += 1) out.push(DAY_ORDER[index]);
  for (let index = 0; index <= end; index += 1) out.push(DAY_ORDER[index]);
}

function expandDaySpec(spec) {
  const out = [];
  const normalized = String(spec || "")
    .replace(/&/g, ",")
    .replace(/\//g, ",")
    .replace(/\s+(?:and|und)\s+/gi, ",");
  for (const chunk of normalized.split(",")) {
    const part = chunk.trim();
    if (!part) continue;
    const range = part.split(/\s*(?:-|–|—|\bto\b|\bbis\b|\bthrough\b|\bthru\b)\s*/i).map((item) => item.trim()).filter(Boolean);
    if (range.length >= 2) {
      const startKey = dayKey(range[0]);
      const endKey = dayKey(range[range.length - 1]);
      if (startKey && endKey) addDayRange(out, startKey, endKey);
      continue;
    }
    const key = dayKey(part);
    if (key) out.push(key);
  }
  return out;
}

function to24(hour, minute, suffix) {
  let h = Number(hour);
  if (!Number.isFinite(h)) return { hour: 0, minute: 0 };
  const m = Number(minute || 0);
  const s = String(suffix || "").replace(/\./g, "").toLowerCase();
  if (s === "pm" && h < 12) h += 12;
  if (s === "am" && h === 12) h = 0;
  return { hour: h, minute: m };
}

function formatTime(part) {
  const value = String(part.hour).padStart(2, "0");
  return `${Number(value)}:${String(part.minute).padStart(2, "0")}`;
}

export function normalizeTimeRange(raw) {
  const match = TIME_PARTS.exec(String(raw || ""));
  if (!match) return cleanHours(raw).replace(/\s*(?:-|–|—|\bto\b|\bbis\b|\buntil\b)\s*/i, "–");
  const start = to24(match[1], match[2], match[3]);
  const end = to24(match[4], match[5], match[6]);
  return `${formatTime(start)}–${formatTime(end)}`;
}

function addRow(map, key, rawTime, closed = false) {
  if (!key || map.has(key)) return;
  map.set(key, {
    key,
    closed,
    hours: closed ? "" : normalizeTimeRange(rawTime),
  });
}

export function parseOpeningHours(brief, lang = "en") {
  const text = cleanHours(brief);
  const labels = DAY_LABELS[lang === "de" ? "de" : "en"];
  const map = new Map();
  let matchedAny = false;

  // Days with times or a closed marker: "Mon-Fri 6:30-18:00", "Sun closed".
  const dayHours = new RegExp(`(${DAY_SPEC})\\s*[:,]?\\s*(?:(${TIME_RANGE_SRC})|(closed|geschlossen|zu))(?![\\p{L}])`, "giu");
  for (const match of text.matchAll(dayHours)) {
    matchedAny = true;
    const keys = expandDaySpec(match[1]);
    const closed = Boolean(match[3]);
    for (const key of keys) addRow(map, key, match[2] || "", closed);
  }

  // "Closed on Sundays" / "Sonntags geschlossen" / "closed Sundays".
  const closedDays = new RegExp(`(?:closed|geschlossen)\\s+(?:on\\s+|am\\s+|an\\s+|jeden\\s+)?(${DAY_SPEC})|(${DAY_SPEC})\\s+(?:closed|geschlossen)(?![\\p{L}])`, "giu");
  for (const match of text.matchAll(closedDays)) {
    const keys = expandDaySpec(match[1] || match[2] || "");
    if (!keys.length) continue;
    matchedAny = true;
    for (const key of keys) addRow(map, key, "", true);
  }

  // "open daily 6:30-18:00" gives all seven days; that is not an invention.
  const daily = new RegExp(`\\b(?:daily|every\\s+day|täglich|taeglich)\\b\\s*[:,]?\\s*(${TIME_RANGE_SRC})`, "iu").exec(text);
  if (daily && !map.size) {
    matchedAny = true;
    for (const key of DAY_ORDER) addRow(map, key, daily[1], false);
  }

  // A plain time range with no day: one neutral row, never invented weekdays.
  if (!map.size) {
    const labelled = new RegExp(`(?:opening\\s+hours|hours|open|öffnungszeiten|geoeffnungszeiten|geöffnet)\\s*:?\\s*(${TIME_RANGE_SRC})`, "iu").exec(text);
    const plain = labelled || new RegExp(`(${TIME_RANGE_SRC})`, "iu").exec(text);
    if (plain) {
      const range = plain[1] || "";
      if (/\d{1,2}:\d{2}/.test(range) || /a\.?m\.?|p\.?m\.?/i.test(range)) {
        matchedAny = true;
        addRow(map, "hours", range, false);
      }
    }
  }

  if (!matchedAny || !map.size) return { rows: [], summary: "" };

  const rows = [];
  if (map.has("hours")) {
    rows.push({ key: "hours", label: labels.hours, hours: map.get("hours").hours, closed: false });
  } else {
    for (const key of DAY_ORDER) {
      if (!map.has(key)) continue;
      const row = map.get(key);
      rows.push({ key, label: labels[key], hours: row.hours, closed: row.closed });
    }
  }
  return { rows, summary: summarizeRows(rows, lang) };
}

function summarizeRows(rows, lang = "en") {
  if (!rows.length) return "";
  const labels = DAY_LABELS[lang === "de" ? "de" : "en"];
  if (rows.length === 1 && rows[0].key === "hours") return rows[0].hours;
  const groups = [];
  for (const row of rows) {
    const last = groups[groups.length - 1];
    const value = row.closed ? labels.closed : row.hours;
    const dayIndex = DAY_ORDER.indexOf(row.key);
    const lastIndex = last ? DAY_ORDER.indexOf(last.endKey) : -2;
    if (last && last.value === value && dayIndex === lastIndex + 1) {
      last.endKey = row.key;
      last.endLabel = row.label;
    } else {
      groups.push({ startKey: row.key, endKey: row.key, startLabel: row.label, endLabel: row.label, value });
    }
  }
  return groups
    .map((group) => {
      const days = group.startKey === group.endKey ? group.startLabel : `${group.startLabel}–${group.endLabel}`;
      return `${days} ${group.value}`;
    })
    .join(", ");
}

export function hoursTableHtml(rows, lang = "en", options = {}) {
  if (!Array.isArray(rows) || !rows.length) return "";
  const labels = DAY_LABELS[lang === "de" ? "de" : "en"];
  const cls = options.className ? ` ${escapeHtml(options.className)}` : "";
  const caption = options.caption ? `<caption class="sr-only">${escapeHtml(options.caption)}</caption>` : "";
  const body = rows
    .map((row) => `<tr${row.closed ? ' class="is-closed"' : ""}><th scope="row">${escapeHtml(row.label)}</th><td>${escapeHtml(row.closed ? labels.closed : row.hours)}</td></tr>`)
    .join("");
  return `<table class="hours-table${cls}">${caption}<thead><tr><th scope="col">${escapeHtml(labels.day)}</th><th scope="col">${escapeHtml(labels.time)}</th></tr></thead><tbody>${body}</tbody></table>`;
}

export function hoursRowsListHtml(rows, lang = "en") {
  if (!Array.isArray(rows) || !rows.length) return "";
  const labels = DAY_LABELS[lang === "de" ? "de" : "en"];
  return `<ul class="hours-list">${rows.map((row) => `<li><span>${escapeHtml(row.label)}</span> <span>${escapeHtml(row.closed ? labels.closed : row.hours)}</span></li>`).join("")}</ul>`;
}
