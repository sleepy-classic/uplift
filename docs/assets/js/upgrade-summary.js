// Uplift — one short honest summary after an upgrade: what was kept and the
// biggest changes. Every number comes from the upgrade answer. A missing or
// zero count is left out, never guessed and never printed as "0".

import { SUMMARY_WORDS } from "./summary-words.js?v=1.51.0";

const CHANGE_ORDER = ["sections", "tapToCall", "firstScreen", "prices", "hours", "headline", "phoneLayout"];
const ACCESSIBILITY_KEYS = [
  ["imagesWithoutAlt", "quality.a11yImages"],
  ["fieldsWithoutLabel", "quality.a11yLabels"],
  ["controlsWithoutText", "quality.a11yControls"],
  ["lowContrast", "quality.a11yContrast"],
  ["smallTapTargets", "quality.a11yTap"],
];

function isObject(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function countOf(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.floor(n);
}

function joinAnd(parts, and) {
  if (parts.length <= 1) return parts[0] || "";
  return `${parts.slice(0, -1).join(", ")} ${and} ${parts[parts.length - 1]}`;
}

export function accessibilityLine(accessibility, translate) {
  const fixed = accessibility?.checked === true && accessibility.fixed && typeof accessibility.fixed === "object" ? accessibility.fixed : null;
  if (!fixed) return "";
  const parts = ACCESSIBILITY_KEYS.map(([key, word]) => {
    const count = Number(fixed[key]);
    if (!Number.isFinite(count) || count <= 0) return "";
    const template = translate(word);
    const forms = template.split("|");
    const form = forms.length > 1 ? forms[count === 1 ? 0 : 1] : template;
    return form.replace("{count}", String(Math.floor(count)));
  }).filter(Boolean);
  return parts.length ? parts.join(", ") : translate("quality.a11yNone");
}

function template(words, key, count) {
  const form = count === 1 ? words[`${key}One`] : words[`${key}Many`];
  return String(form || "").replace("{count}", String(count));
}

function changeKeys(answer, numbers) {
  const summary = isObject(answer?.summary) ? answer.summary : {};
  const raw = Array.isArray(summary.changes) ? summary.changes : [];
  const keys = new Set();
  for (const key of raw) {
    if (typeof key === "string") keys.add(key);
  }
  if (!raw.length && Array.isArray(answer?.changes)) {
    for (const entry of answer.changes) {
      const id = typeof entry === "string" ? entry : entry?.id;
      if (id === "headline" || id === "hours" || id === "prices") keys.add(id);
      else if (id === "viewport" || id === "mobile") keys.add("phoneLayout");
    }
  }
  if (numbers.sectionsAdded > 0) keys.add("sections");
  if (numbers.firstScreenChanged === true) keys.add("firstScreen");
  if (numbers.firstScreenChanged !== true) keys.delete("firstScreen");
  if (!(numbers.sectionsAdded > 0)) keys.delete("sections");
  return CHANGE_ORDER.filter((key) => keys.has(key));
}

export { CHANGE_ORDER };

export function upgradeSummary(answer, lang = "en") {
  const data = isObject(answer) ? answer : {};
  const summary = isObject(data.summary) ? data.summary : {};
  const kept = isObject(data.kept) ? data.kept : {};
  const factCheck = Array.isArray(kept.missing) && Array.isArray(kept.imagesMissing);
  const words = SUMMARY_WORDS[lang] || SUMMARY_WORDS.en;

  let factsTotal = countOf(summary.factsTotal ?? (factCheck ? kept.total : null));
  let factsKept = countOf(summary.factsKept ?? (factCheck ? kept.kept : null));
  if (factsKept !== null && Array.isArray(kept.missing)) {
    const total = factsTotal ?? countOf(kept.total);
    if (total !== null) factsKept = Math.min(factsKept, Math.max(0, total - kept.missing.length));
  }
  if (factsKept !== null && factsTotal !== null) factsKept = Math.min(factsKept, factsTotal);

  let picturesTotal = countOf(summary.picturesTotal ?? data.imagesTotal ?? (factCheck ? kept.imagesTotal : null));
  let picturesKept = countOf(summary.picturesKept ?? data.imagesKept ?? (factCheck ? kept.imagesKept : null));
  if (picturesKept !== null && Array.isArray(kept.imagesMissing)) {
    const total = picturesTotal ?? countOf(kept.imagesTotal);
    if (total !== null) picturesKept = Math.min(picturesKept, Math.max(0, total - kept.imagesMissing.length));
  }
  if (picturesKept !== null && picturesTotal !== null) picturesKept = Math.min(picturesKept, picturesTotal);

  let sectionsAdded = countOf(summary.sectionsAdded);
  if (sectionsAdded === null && Array.isArray(data.sections)) sectionsAdded = data.sections.length;

  let firstScreenChanged = null;
  if (typeof summary.firstScreenChanged === "boolean") firstScreenChanged = summary.firstScreenChanged;
  else if (typeof data.firstScreenChanged === "boolean") firstScreenChanged = data.firstScreenChanged;

  let brandPaletteKept = false;
  if (typeof summary.brandPaletteKept === "boolean") brandPaletteKept = summary.brandPaletteKept;
  else if (typeof data.brandPaletteKept === "boolean") brandPaletteKept = data.brandPaletteKept;
  else if (isObject(data.answers)) brandPaletteKept = data.answers.colours === "keep";

  const numbers = {
    factsKept: factsKept !== null && factsKept > 0 ? factsKept : 0,
    picturesKept: picturesKept !== null && picturesKept > 0 ? picturesKept : 0,
    sectionsAdded: sectionsAdded !== null && sectionsAdded > 0 ? sectionsAdded : 0,
    firstScreenChanged: firstScreenChanged === true,
    brandPaletteKept,
  };

  const keptParts = [];
  if (numbers.factsKept > 0) keptParts.push(template(words, "facts", numbers.factsKept));
  if (numbers.picturesKept > 0) keptParts.push(template(words, "pictures", numbers.picturesKept));
  if (numbers.brandPaletteKept) keptParts.push(words.colours);
  const keptLine = keptParts.length ? `${words.kept} ${joinAnd(keptParts, words.and)}.` : "";

  const keys = changeKeys(data, numbers);
  const changeParts = keys.slice(0, 3).map((key) => (
    key === "sections" ? template(words, "sections", numbers.sectionsAdded) : words[key]
  )).filter(Boolean);
  const changesLine = changeParts.length ? `${words.added} ${joinAnd(changeParts, words.and)}.` : "";
  const lines = [keptLine, changesLine].filter(Boolean);

  return {
    counts: numbers,
    changes: keys.slice(0, 3),
    keptLine,
    changesLine,
    lines,
    hidden: lines.length === 0,
  };
}
