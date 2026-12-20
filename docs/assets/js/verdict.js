// Uplift — the verdict, the measured passes and the problem order.
// Pure helpers: no DOM, no network. The result page passes one data object in.

export const PASS_LIMIT = 3;
export const PHONE_PROBLEM_CAP = 5;
export const CATEGORY_ORDER = ["act", "find", "trust", "speed"];

export const EN_AUDIT_WORDS = {
  verdictLabel: "The verdict",
  verdictCounts: [
    "A customer can do none of these three things here, and the page scores {score} out of 100.",
    "A customer can do one of these three things here, and the page scores {score} out of 100.",
    "A customer can do two of these three things here, and the page scores {score} out of 100.",
    "A customer can do all three of these things here, and the page scores {score} out of 100.",
  ],
  biggest: {
    "action-price": "The missing price is the biggest thing.",
    "action-book": "The missing way to book or order is the biggest thing.",
    "action-phone": "The missing phone link is the biggest thing.",
    other: "{item} is the biggest thing.",
  },
  passesHeading: "What already works",
  showAll: "Show all {count} problems",
  notChecked: "What this check did not look at: it reads the page. It does not check that a price is correct, it does not test a booking that needs a sign-in, and it does not read what your own customers say.",
  categories: {
    act: "Can a customer act",
    find: "Can they find you",
    trust: "Can they trust you",
    speed: "How fast is it",
  },
};

const AUDIT_WORDS = { en: EN_AUDIT_WORDS };

/** The result page adds the words of one language when it loads that pack. */
export function setAuditWords(lang, words) {
  if (lang && words) AUDIT_WORDS[lang] = words;
}

export function auditWords(lang = "en") {
  return AUDIT_WORDS[lang] || AUDIT_WORDS.en;
}

const SPEED_IDS = new Set(["html-large", "html-very-large", "needs-javascript"]);
const TRUST_IDS = new Set(["thin-content", "no-links", "real-photo", "service-headings", "town-clone-pages"]);

/** Rank one finding by what it costs the owner, in the order that matters most. */
export function categoryOf(id = "") {
  const key = String(id || "");
  if (key.startsWith("action-") || key === "phone-not-linked" || key === "inputs-no-label" || key.startsWith("viewport-")) return "act";
  if (SPEED_IDS.has(key)) return "speed";
  if (TRUST_IDS.has(key)) return "trust";
  return "find";
}

/** Passing things named from real findings, never more than three. */
export function passFindings(actions) {
  const list = Array.isArray(actions?.findings) ? actions.findings : [];
  return list.filter((finding) => finding?.status === "pass").slice(0, PASS_LIMIT);
}

/** Failing actability findings, in their existing order (price, book, phone). */
export function failingActions(actions) {
  const list = Array.isArray(actions?.findings) ? actions.findings : [];
  return list.filter((finding) => finding?.status !== "pass");
}

const SEVERITY_RANK = { high: 0, medium: 1, low: 2 };

/** Findings ordered act, find, trust, speed; severity keeps the order inside one group. */
export function orderFindings(findings) {
  const list = Array.isArray(findings) ? findings : [];
  return list
    .map((raw, index) => ({ raw, index }))
    .sort((a, b) => {
      const ca = CATEGORY_ORDER.indexOf(categoryOf(a.raw?.id));
      const cb = CATEGORY_ORDER.indexOf(categoryOf(b.raw?.id));
      if (ca !== cb) return ca - cb;
      const ra = SEVERITY_RANK[a.raw?.severity] ?? 9;
      const rb = SEVERITY_RANK[b.raw?.severity] ?? 9;
      if (ra !== rb) return ra - rb;
      return a.index - b.index;
    })
    .map((entry) => entry.raw);
}

/** One ordered problem list: actability failures first, then the other categories. */
export function problemItems(actions, findings) {
  const items = failingActions(actions).map((raw) => ({
    kind: "action",
    category: "act",
    id: String(raw?.id || ""),
    raw,
  }));
  for (const raw of orderFindings(findings)) {
    items.push({ kind: "finding", category: categoryOf(raw?.id), id: String(raw?.id || ""), raw });
  }
  return items;
}

/** Pass count, score and the biggest failing item the verdict names. */
export function verdictDetails(data) {
  const actions = data?.actions || {};
  const list = Array.isArray(actions.findings) ? actions.findings : [];
  const rawPassed = Number(actions.passed);
  const passed = Number.isFinite(rawPassed) ? rawPassed : list.filter((finding) => finding?.status === "pass").length;
  const passCount = Math.max(0, Math.min(PASS_LIMIT, passed));
  const failing = list.find((finding) => finding?.status !== "pass");
  let biggest = null;
  if (failing) {
    biggest = { kind: "action", category: "act", id: String(failing.id || ""), raw: failing };
  } else {
    const rest = orderFindings(data?.findings);
    if (rest.length) {
      const raw = rest[0];
      biggest = { kind: "finding", category: categoryOf(raw?.id), id: String(raw?.id || ""), raw };
    }
  }
  return { passCount, score: Math.max(0, Number(data?.score) || 0), biggest };
}

export function verdictText(data, lang = "en", titleOf = null) {
  const details = verdictDetails(data);
  const words = auditWords(lang);
  const counts = Array.isArray(words.verdictCounts) ? words.verdictCounts : EN_AUDIT_WORDS.verdictCounts;
  let text = String(counts[details.passCount] || counts[0]).replace("{score}", String(details.score));
  if (!details.biggest) return text;
  const key = details.biggest.id;
  let clause = words.biggest?.[key];
  if (!clause) {
    const title = typeof titleOf === "function" ? titleOf(details.biggest) : key;
    clause = String(words.biggest?.other || EN_AUDIT_WORDS.biggest.other).replace("{item}", title);
  }
  return `${text} ${clause}`;
}

export function verdictLabel(lang = "en") {
  return auditWords(lang).verdictLabel || EN_AUDIT_WORDS.verdictLabel;
}

export function passesHeading(lang = "en") {
  return auditWords(lang).passesHeading || EN_AUDIT_WORDS.passesHeading;
}

export function categoryLabel(category, lang = "en") {
  const words = auditWords(lang);
  return words.categories?.[category] || EN_AUDIT_WORDS.categories[category] || category;
}

export function showAllText(total, lang = "en") {
  const count = Math.max(0, Number(total) || 0);
  const template = auditWords(lang).showAll || EN_AUDIT_WORDS.showAll;
  return String(template).replace("{count}", String(count));
}

/** Phone shows five problems; a desktop shows all of them. */
export function visibleProblemLimit(total, { phone = false, expanded = false } = {}) {
  const count = Math.max(0, Number(total) || 0);
  if (!phone || expanded) return count;
  return Math.min(count, PHONE_PROBLEM_CAP);
}

export function problemCapInfo(total, lang = "en") {
  const count = Math.max(0, Number(total) || 0);
  const hidden = Math.max(0, count - PHONE_PROBLEM_CAP);
  return { total: count, cap: PHONE_PROBLEM_CAP, hidden, button: hidden ? showAllText(count, lang) : "" };
}

export function notCheckedText(lang = "en") {
  return auditWords(lang).notChecked || EN_AUDIT_WORDS.notChecked;
}
