// Uplift — the words in the rebuilt page.
//
// One hard rule: never invent a fact. The headline is built only from the
// owner's own text, in the shape [what they do] for [who] in [where]. Every
// word is traced to where it came from on their page. If the page offers
// nothing usable, the owner's own headline is kept word for word.
//
// Filler is dropped from the headline and the first paragraph, and so is any
// sentence with a claim or a number the page does not support. Everything else
// the owner wrote stays.

export const FILLER = [
  "trusted",
  "passionate",
  "bespoke",
  "comprehensive",
  "dedicated",
  "high quality",
  "high-quality",
  "your journey",
  "we pride ourselves",
];

const CLAIM_PATTERNS = [
  /\bthe best\b/i,
  /\bbest in\b/i,
  /\btrusted by\b/i,
  /\bhundreds of\b/i,
  /\bthousands of\b/i,
  /\byears of (?:experience|service)\b/i,
  /\baward[- ]winning\b/i,
  /\bno\.?\s?1\b/i,
  /#1\b/,
  /\btop[- ]rated\b/i,
  /\b100%\s+(?:satisfaction|guaranteed|reliable)\b/i,
  /\bsatisfaction guaranteed\b/i,
  /\bthe leading\b/i,
  /\bthe number one\b/i,
];

const GENERIC = new Set([
  "home", "homepage", "welcome", "website", "startseite", "willkommen", "herzlich willkommen", "webseite",
  "inicio", "bienvenue", "accueil", "ana sayfa", "hoş geldiniz",
]);

const WHO = [
  "families", "family", "homes", "homeowners", "home owners", "businesses", "locals",
  "residents", "everyone", "customers", "clients", "you", "your family", "pet owners",
  "drivers", "patients", "students", "visitors", "tradespeople", "builders", "landlords",
];

const squish = (text) => String(text || "").replace(/\s+/g, " ").trim();
const lower = (text) => squish(text).toLowerCase();

/** All the text the owner wrote on their own page, in one string. */
export function ownerText(page) {
  return [
    page?.h1,
    page?.title,
    page?.description,
    ...(page?.paragraphs || []),
    ...(page?.sections || []).flatMap((section) => [section?.heading, ...(section?.paragraphs || [])]),
    ...(page?.addressLines || []),
    ...(page?.hoursLines || []),
  ]
    .filter(Boolean)
    .join(" \n ");
}

/** Filler phrases found in a piece of text. */
export function fillerIn(text) {
  const t = lower(text);
  return FILLER.filter((phrase) => new RegExp(`(^|[^a-z])${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`, "i").test(t));
}

function numbersIn(text) {
  return (String(text || "").match(/\d[\d.,]*/g) || []).map((n) => n.replace(/[.,]+$/, ""));
}

/** True when a sentence makes a claim, or names a number, the page cannot back. */
export function unsupportedClaim(sentence, pageText) {
  const t = String(sentence || "");
  if (CLAIM_PATTERNS.some((rule) => rule.test(t))) return true;
  const source = String(pageText || "");
  for (const number of numbersIn(t)) {
    const plain = number.replace(/,/g, "");
    if (!source.includes(number) && !source.replace(/,/g, "").includes(plain)) return true;
  }
  return false;
}

const sentences = (text) => squish(text).split(/(?<=[.!?])\s+/).filter(Boolean);

/**
 * Clean one paragraph: drop filler and unsupported claims, and move the
 * sentence that answers "what do you do, for whom" to the top.
 */
export function cleanParagraph(text, page, hints = []) {
  const sourceText = ownerText(page);
  let list = sentences(text);
  list = list.filter((sentence) => fillerIn(sentence).length === 0 && !unsupportedClaim(sentence, sourceText));
  if (list.length > 1 && hints.some(Boolean)) {
    const at = list.findIndex((sentence) => hints.some((hint) => hint && lower(sentence).includes(lower(hint))));
    if (at > 0) list = [list[at], ...list.slice(0, at), ...list.slice(at + 1)];
  }
  return list.join(" ");
}

/** Words the page says they do, before and after "in <place>". */
function titleWhat(page, brand) {
  const title = squish(page?.title);
  if (!title) return null;
  const first = title.split(/\s+[|–—·]\s+|\s+-\s+/)[0] || "";
  const head = first.split(/\s+in\s+/i)[0] || "";
  const what = squish(head).replace(/^(?:your|our|the|a|an)\s+/i, "");
  if (what.length < 3) return null;
  if (lower(what) === lower(brand) || GENERIC.has(lower(what))) return null;
  return what;
}

function h1What(page, brand, since) {
  let text = squish(page?.h1);
  if (!text || GENERIC.has(lower(text))) return null;
  for (const filler of fillerIn(text)) {
    text = text.replace(new RegExp(`\\b${filler.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi"), " ");
  }
  if (since) text = text.replace(new RegExp(`\\s*since\\s+${since}\\b`, "i"), " ");
  text = squish(text)
    .replace(/^(?:your|our)\s+(?:local\s+)?/i, "")
    .replace(/^(?:the|a|an)\s+/i, "")
    .replace(/^local\s+/i, "")
    .replace(/[\s,;:.!–—-]+$/, "");
  if (text.length < 3) return null;
  // A headline that is only the business name says nothing about the work.
  if (brand && lower(text).includes(lower(brand))) return null;
  if (lower(text) === lower(brand)) return null;
  return text;
}

function findWhere(page) {
  const fields = [
    ["their page title", page?.title],
    ["their description", page?.description],
    ["their headline", page?.h1],
    ["their address", (page?.addressLines || []).join(", ")],
  ];
  for (const [from, text] of fields) {
    const match = /\bin\s+([A-Z][\p{L}.'-]+(?:\s[A-Z][\p{L}.'-]+)?(?:,?\s[A-Z]{2})?)/u.exec(String(text || ""));
    if (match) return { text: squish(match[1]), from };
  }
  return null;
}

function findWho(page) {
  const fields = [
    ["their description", page?.description],
    ["their page title", page?.title],
    ["their headline", page?.h1],
    ["their text", (page?.paragraphs || []).join(" ")],
  ];
  for (const [from, text] of fields) {
    const t = lower(text);
    for (const group of WHO) {
      if (new RegExp(`\\bfor\\s+${group}\\b`).test(t)) return { text: group, from };
    }
  }
  return null;
}

function findSince(page) {
  const match = /\bsince\s+(\d{4})\b/i.exec(String(page?.h1 || page?.title || page?.description || ""));
  return match ? { text: match[1], from: "their headline" } : null;
}

const cap = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : text);

/**
 * The new headline, built only from the owner's own words.
 * @returns {{ text: string, kind: "built" | "original", parts: { text: string, from: string }[] }}
 */
export function buildHeadline(page) {
  const original = squish(page?.h1 || page?.title || page?.siteName || page?.host || "");
  const brand = squish(page?.siteName || page?.title || "").split(/\s+[|–—·-]\s+/)[0] || "";
  const since = findSince(page);
  const where = findWhere(page);
  const who = findWho(page);

  let what = titleWhat(page, brand);
  let whatFrom = "their page title";
  if (!what) {
    what = h1What(page, brand, since?.text);
    whatFrom = "their headline";
  }

  if (!what) {
    return {
      text: original,
      kind: "original",
      parts: original ? [{ text: original, from: "their headline, word for word" }] : [],
    };
  }

  const parts = [{ text: cap(what), from: whatFrom }];
  if (who) parts.push({ text: ` for ${who.text}`, from: who.from });
  if (where) parts.push({ text: ` in ${where.text}`, from: where.from });
  if (since && whatFrom === "their headline") parts.push({ text: ` since ${since.text}`, from: since.from });
  const text = parts.map((part) => part.text).join("");
  // Nothing was added or changed: that is their own headline, kept word for word.
  if (original && lower(text) === lower(original)) {
    return { text: original, kind: "original", parts: [{ text: original, from: "their headline, word for word" }] };
  }
  return { text, kind: "built", parts };
}

/**
 * Guard a rebuild plan: the headline comes from the owner's page, the intro and
 * the sections keep their words but lose filler and unsupported claims.
 */
export function guardPlan(plan, page) {
  const headline = buildHeadline(page);
  const what = headline.parts[0]?.text || "";
  const hints = [what, headline.parts.find((part) => part.text.startsWith(" in "))?.text.slice(4), headline.parts.find((part) => part.text.startsWith(" for "))?.text.slice(5)];
  const intro = cleanParagraph(plan?.intro || "", page, hints);
  const sections = (plan?.sections || []).map((section) => ({
    heading: squish(section?.heading || ""),
    paragraphs: (section?.paragraphs || [])
      .map((paragraph) => cleanParagraph(paragraph, page, hints))
      .filter(Boolean),
  }));
  return {
    ...plan,
    h1: headline.text,
    intro,
    sections,
    headlineSource: headline,
  };
}
