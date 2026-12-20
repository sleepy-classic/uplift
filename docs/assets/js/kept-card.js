// Uplift — "What your page kept" card after a build.
// Facts come from the brief; the page check runs on the built page's visible text.
// The card only shows what the check found. Unknown fact kinds are left out.

import { FACT_KINDS, extractFacts } from "../../../shared/facts.js?v=1.50.0";
import { checkFacts } from "../../../shared/facts-check.js?v=1.50.0";

export const KEPT_WORDS = {
  en: {
    title: "What your page kept",
    fix: "Fix this",
    allKept: "All {count} facts from your brief are on your page.",
    allKeptOne: "All 1 fact from your brief is on your page.",
    changed: {
      price: "Price was {old}, your page says {new}",
      hours: "Hours were {old}, your page says {new}",
      phone: "Phone was {old}, your page says {new}",
      email: "Email was {old}, your page says {new}",
      address: "Address was {old}, your page says {new}",
      city: "City was {old}, your page says {new}",
      do_not: "Your brief said {old}, your page says {new}",
      other: "Your brief said {old}, your page says {new}",
    },
    missing: {
      price: "Price is missing from your page",
      hours: "Hours are missing from your page",
      phone: "Phone is missing from your page",
      email: "Email is missing from your page",
      address: "Address is missing from your page",
      city: "City is missing from your page",
      do_not: "A rule from your brief is missing from your page",
      other: "A fact from your brief is missing from your page",
    },
    broken: "Your brief said {old}. Your page shows {term}.",
    inventedKinds: { city: "city", address: "address", other: "detail" },
    invented: "Your page added the {kind} {text}. Your brief does not name it.",
    fixPrompts: {
      changed: "Restore this brief value: {text}. Your page says: {page}.",
      missing: "Restore this missing fact from my brief: {text}.",
      broken: "Remove this from the page. My brief said: {text}.",
      invented: "Remove this invented detail from the page: {kind} {text}. My brief does not name it.",
    },
  },
  de: {
    title: "Was Ihre Seite behalten hat",
    fix: "Beheben",
    allKept: "Alle {count} Angaben aus Ihrem Briefing stehen auf Ihrer Seite.",
    allKeptOne: "Alle 1 Angabe aus Ihrem Briefing steht auf Ihrer Seite.",
    changed: {
      price: "Der Preis war {old}, Ihre Seite sagt {new}",
      hours: "Die Öffnungszeiten waren {old}, Ihre Seite sagt {new}",
      phone: "Die Telefonnummer war {old}, Ihre Seite sagt {new}",
      email: "Die E-Mail-Adresse war {old}, Ihre Seite sagt {new}",
      address: "Die Adresse war {old}, Ihre Seite sagt {new}",
      city: "Die Stadt war {old}, Ihre Seite sagt {new}",
      do_not: "Ihr Briefing sagte {old}, Ihre Seite sagt {new}",
      other: "Ihr Briefing sagte {old}, Ihre Seite sagt {new}",
    },
    missing: {
      price: "Der Preis fehlt auf Ihrer Seite",
      hours: "Die Öffnungszeiten fehlen auf Ihrer Seite",
      phone: "Die Telefonnummer fehlt auf Ihrer Seite",
      email: "Die E-Mail-Adresse fehlt auf Ihrer Seite",
      address: "Die Adresse fehlt auf Ihrer Seite",
      city: "Die Stadt fehlt auf Ihrer Seite",
      do_not: "Eine Regel aus Ihrem Briefing fehlt auf Ihrer Seite",
      other: "Eine Angabe aus Ihrem Briefing fehlt auf Ihrer Seite",
    },
    broken: "Ihr Briefing sagte {old}. Ihre Seite zeigt {term}.",
    inventedKinds: { city: "Stadt", address: "Adresse", other: "Angabe" },
    invented: "Ihre Seite hat die {kind} {text} hinzugefügt. Ihr Briefing nennt sie nicht.",
    fixPrompts: {
      changed: "Stellen Sie diesen Wert aus meinem Briefing wieder her: {text}. Ihre Seite sagt: {page}.",
      missing: "Stellen Sie diese fehlende Angabe aus meinem Briefing wieder her: {text}.",
      broken: "Entfernen Sie dies von der Seite. Mein Briefing sagte: {text}.",
      invented: "Entfernen Sie dieses erfundene Detail von der Seite: {kind} {text}. Mein Briefing nennt es nicht.",
    },
  },
};

const STATUSES = new Set(["kept", "changed", "missing", "broken"]);
const KIND_SET = new Set(FACT_KINDS);
const ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  hellip: "…", copy: "©", reg: "®", euro: "€", laquo: "«", raquo: "»", szlig: "ß",
  auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä", Ouml: "Ö", Uuml: "Ü",
};

function wordsFor(lang) {
  return KEPT_WORDS[lang] || KEPT_WORDS.en;
}

function fill(template, values) {
  return String(template || "").replace(/\{(\w+)\}/g, (_, key) => String(values[key] ?? ""));
}

function decodeEntities(text) {
  return String(text)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&([a-z][a-z0-9]+);/gi, (match, name) => ENTITIES[name] ?? ENTITIES[name.toLowerCase()] ?? match);
}

/** Visible text of a built page: no head, scripts, styles or tags. */
export function visibleText(html) {
  return decodeEntities(
    String(html ?? "")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|template|svg|head)\b[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  ).replace(/\s+/g, " ").trim();
}

function currencyCode(raw) {
  const value = String(raw || "").toLowerCase();
  if (value === "€" || value === "eur" || value === "euro") return "EUR";
  if (value === "chf" || value === "franken") return "CHF";
  if (value === "$" || value === "usd") return "USD";
  if (value === "£" || value === "gbp") return "GBP";
  return String(raw || "").toUpperCase();
}

function priceValue(text) {
  const match = /(\d[\d.,]*)\s*(€|\$|£|EUR|CHF|USD|GBP)(?![A-Za-z])/i.exec(String(text ?? ""));
  if (!match) return String(text ?? "").trim();
  return `${match[1]} ${currencyCode(match[2])}`;
}

function doNotTerm(text) {
  return String(text ?? "")
    .replace(/^(?:no|without|do not|don't|never|avoid|skip|kein\w*|ohne|nicht(?:\s+\w+)?)\s+/i, "")
    .trim();
}

function changedValues(row) {
  if (row.kind === "price") {
    return { old: priceValue(row.text), new: priceValue(row.page) };
  }
  return { old: row.text, new: row.page || "" };
}

function inventedKind(row, words) {
  return words.inventedKinds[row.kind] || words.inventedKinds.other;
}

/** The plain sentence for one row, or the fact text for a kept row. */
export function rowText(row, lang = "en") {
  const key = KEPT_WORDS[lang] ? lang : "en";
  const words = wordsFor(key);
  if (row.status === "kept") return row.text;
  if (row.status === "changed") {
    const values = changedValues(row);
    return fill(words.changed[row.kind] || words.changed.other, values);
  }
  if (row.status === "missing") return words.missing[row.kind] || words.missing.other;
  if (row.status === "broken") return fill(words.broken, { old: row.text, term: doNotTerm(row.text) });
  if (row.status === "invented") {
    return fill(words.invented, { kind: inventedKind(row, words), text: row.text });
  }
  return "";
}

/** One line when every checked fact is kept. */
export function allKeptLine(count, lang = "en") {
  const key = KEPT_WORDS[lang] ? lang : "en";
  const words = wordsFor(key);
  return fill(count === 1 ? words.allKeptOne : words.allKept, { count });
}

/** The prompt that the Fix this button puts in the build box. */
export function fixPrompt(row, lang = "en") {
  const key = KEPT_WORDS[lang] ? lang : "en";
  const words = wordsFor(key);
  if (row.status === "changed") {
    return fill(words.fixPrompts.changed, { text: row.text, page: row.page || "" });
  }
  if (row.status === "missing") return fill(words.fixPrompts.missing, { text: row.text });
  if (row.status === "broken") return fill(words.fixPrompts.broken, { text: row.text });
  if (row.status === "invented") {
    return fill(words.fixPrompts.invented, { kind: inventedKind(row, words), text: row.text });
  }
  return "";
}

function cleanRow(row) {
  return {
    kind: row.kind,
    text: String(row.text ?? ""),
    source: row.source || "brief",
    status: row.status,
    page: row.page ? String(row.page) : "",
  };
}

/**
 * Run the check over the brief facts and the built page's visible text.
 * `facts` and `pageText` are optional for callers that already have them.
 */
function reportFromStored(stored, lang = "en") {
  const key = KEPT_WORDS[lang] ? lang : "en";
  const source = Array.isArray(stored?.results) ? stored.results
    : Array.isArray(stored?.items) ? stored.items
    : Array.isArray(stored?.facts) ? stored.facts
    : [];
  const rows = source
    .filter((row) => row && KIND_SET.has(row.kind) && STATUSES.has(row.status))
    .map(cleanRow);
  const invented = (Array.isArray(stored?.invented) ? stored.invented : [])
    .filter((item) => item && KIND_SET.has(item.kind) && item.text)
    .map((item) => cleanRow({ ...item, source: item.source || "page", status: "invented" }));
  const allRows = [...rows, ...invented];
  const allKept = rows.length > 0 && rows.every((row) => row.status === "kept") && invented.length === 0;
  return {
    lang: key,
    rows,
    invented,
    allRows,
    allKept,
    line: allKept ? allKeptLine(rows.length, key) : "",
    count: rows.length,
    hidden: allRows.length === 0,
  };
}

export function keptReport({ brief = "", html = "", facts = null, pageText = null, lang = "en", storedReport = null } = {}) {
  if (storedReport) return reportFromStored(storedReport, lang);
  const key = KEPT_WORDS[lang] ? lang : "en";
  const briefFacts = Array.isArray(facts) ? facts : extractFacts(brief);
  const text = typeof pageText === "string" ? pageText : visibleText(html);
  const checked = checkFacts(briefFacts, text);
  const rows = checked
    .filter((row) => KIND_SET.has(row.kind) && STATUSES.has(row.status))
    .map(cleanRow);
  const invented = (Array.isArray(checked.invented) ? checked.invented : [])
    .filter((item) => item && KIND_SET.has(item.kind) && item.text)
    .map((item) => cleanRow({ ...item, status: "invented" }));
  const allRows = [...rows, ...invented];
  const allKept = rows.length > 0 && rows.every((row) => row.status === "kept") && invented.length === 0;
  return {
    lang: key,
    rows,
    invented,
    allRows,
    allKept,
    line: allKept ? allKeptLine(rows.length, key) : "",
    count: rows.length,
    hidden: allRows.length === 0,
  };
}

/**
 * Draw the card in `container`. Returns the report that was drawn.
 * A Fix this button writes the prompt into `box`, or into the page's brief box.
 */
export function renderKeptCard(container, { brief = "", html = "", facts = null, pageText = null, lang = "en", box = null, onFix = null, storedReport = null } = {}) {
  if (!container) return keptReport({ brief, html, facts, pageText, lang, storedReport });
  const report = keptReport({ brief, html, facts, pageText, lang, storedReport });
  const key = report.lang;
  const words = wordsFor(key);
  const doc = container.ownerDocument;
  const title = container.querySelector("[data-kept-title]");
  const all = container.querySelector("[data-kept-all]");
  const list = container.querySelector("[data-kept-list]");
  if (title) title.textContent = words.title;

  if (report.hidden) {
    container.hidden = true;
    if (all) {
      all.hidden = true;
      all.textContent = "";
    }
    if (list) {
      list.hidden = true;
      list.replaceChildren();
    }
    return report;
  }

  container.hidden = false;
  if (report.allKept) {
    if (list) {
      list.hidden = true;
      list.replaceChildren();
    }
    if (all) {
      all.textContent = report.line;
      all.hidden = false;
    }
    return report;
  }

  if (all) {
    all.hidden = true;
    all.textContent = "";
  }
  if (!list) return report;
  list.hidden = false;
  const items = report.allRows.map((row) => {
    const item = doc.createElement("li");
    item.className = `kept-card__row is-${row.status}`;
    item.dataset.keptStatus = row.status;
    item.dataset.keptKind = row.kind;
    const icon = doc.createElement("span");
    icon.className = "kept-card__icon";
    icon.setAttribute("aria-hidden", "true");
    if (row.status === "kept") {
      icon.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"></path></svg>';
    } else {
      icon.innerHTML = '<span class="kept-card__dot"></span>';
    }
    const text = doc.createElement("p");
    text.className = "kept-card__text";
    text.textContent = rowText(row, key);
    item.append(icon, text);
    if (row.status !== "kept") {
      const button = doc.createElement("button");
      button.type = "button";
      button.className = "kept-card__fix";
      button.dataset.keptFix = "";
      button.textContent = words.fix;
      button.addEventListener("click", () => {
        const prompt = fixPrompt(row, key);
        const target = box || doc.querySelector('textarea[name="brief"]');
        if (target) {
          target.value = prompt;
          const view = doc.defaultView;
          if (view?.Event) target.dispatchEvent(new view.Event("input", { bubbles: true }));
        }
        if (typeof onFix === "function") onFix(prompt, row);
      });
      item.append(button);
    }
    return item;
  });
  list.replaceChildren(...items);
  return report;
}
