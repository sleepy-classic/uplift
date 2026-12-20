// Uplift — rule-based fact extraction from a customer brief.
// No model, no network, no framework: plain patterns and small word lists.
// Every returned fact has the shape { kind, text, source: "brief" }.

export const FACT_KINDS = Object.freeze([
  "price",
  "hours",
  "phone",
  "email",
  "address",
  "city",
  "do_not",
]);

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const CURRENCY = String.raw`(?:EUR|Euro|CHF|Franken|USD|GBP|€|\$|£)`;
const AMOUNT = String.raw`(?:\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)`;
const DAY = String.raw`(?:Mon(?:day)?|Tue(?:s(?:day)?)?|Wed(?:nesday)?|Thu(?:rs(?:day)?)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?|Mo(?:ntag)?|Di(?:enstag)?|Mi(?:ttwoch)?|Do(?:nnerstag)?|Fr(?:eitag)?|Sa(?:mstag)?|So(?:nntag)?)\.?`;
const DAY_RANGE = String.raw`(?:${DAY}\s*(?:-|–|—|\bto\b|\bbis\b)\s*${DAY}|${DAY}s?(?:\s*(?:,|\/|\band\b|\bund\b|&)\s*${DAY}s?)*|daily|every\s+day|täglich)`;
const TIME_RANGE = String.raw`\d{1,2}(?:(?::|\.)\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)?\s*(?:-|–|—|\bto\b|\bbis\b)\s*\d{1,2}(?:(?::|\.)\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)?`;

const PAGE_CITY_STOP = new Set([
  "fragen", "klarer", "klare", "sprache", "angebot", "termin", "betrieb", "kontakt", "liste", "teilen",
  "bakery", "bäckerei", "baeckerei", "cafe", "café", "restaurant", "electrician", "elektriker", "plumber",
  "sanitärbetrieb", "elektrobetrieb", "gartenbau", "betrieb", "laden", "werkstatt", "unternehmen",
  "dienstleister", "barber", "salon", "studio", "service", "dienstleistung", "handwerk", "firma",
  "business", "team", "website", "seite", "page", "site", "contact", "datum", "name", "anschrift",
  "made", "willkommen", "welcome", "germany", "deutschland", "austria", "schweiz", "switzerland",
  "ihrer", "ihren", "unserer", "unseren", "dieser", "diesem", "dieses", "einem", "einen", "einer",
  "stadt", "town", "language", "sprache", "offer", "offering", "angebot", "preis", "preise", "price",
  "text", "texto", "texte", "metin",
]);

const CITY_STOP = new Set([
  "the", "a", "an", "our", "your", "my", "their", "this", "that", "these", "those",
  "new", "best", "shop", "store", "website", "page", "site", "online", "local",
  "der", "die", "das", "dem", "den", "ein", "eine", "einen", "einem", "einer",
  "unser", "unsere", "unseren", "ihr", "ihre", "mit", "und", "oder", "für", "fur",
  "germany", "deutschland", "austria", "österreich", "schweiz", "switzerland",
  "europe", "europa", "eur", "chf", "usd", "gbp", "euro", "franken", "month", "year",
  "old", "town", "city", "area", "region", "place", "whole", "every", "one", "some",
  "any", "all", "both", "us", "you", "me", "them", "him", "her", "uns", "wir", "man",
]);

function cleanFactText(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[\s,;:.!?–—-]+|[\s,;:.!?–—-]+$/g, "");
}

function pushFact(out, seen, kind, text) {
  const value = cleanFactText(text);
  if (!value) return;
  const key = `${kind}:${value.toLowerCase()}`;
  if (seen.has(key)) return;
  seen.add(key);
  out.push({ kind, text: value, source: "brief" });
}

function overlap(start, end, spans) {
  return spans.some((span) => start < span.end && end > span.start);
}

function normalizeCurrency(raw) {
  const value = String(raw || "").toLowerCase();
  if (value.includes("€") || value === "eur" || value === "euro") return "EUR";
  if (value.includes("chf") || value.includes("franken")) return "CHF";
  if (value.includes("$") || value === "usd") return "USD";
  if (value.includes("£") || value === "gbp") return "GBP";
  return raw.toUpperCase();
}

function cleanLabel(value) {
  let text = cleanFactText(value);
  text = text.replace(/^(?:the|a|an|our|your|my|unsere?|unser|ein|eine|einen|einem|einer|der|die|das)\s+/i, "");
  text = text.replace(/\b(?:costs?|cost|kostet|kosten|is|ist|for|für|at|ab|from|starting|only|just|nur|each|per|pro)\s*$/i, "");
  text = cleanFactText(text);
  if (!text || /^(?:price|prices|preis|preise|cost|costs|kosten|eur|chf|usd|gbp)$/i.test(text)) return "";
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length > 5) text = words.slice(-5).join(" ");
  return cleanFactText(text);
}

function labelBeforePrice(input, start) {
  const before = input.slice(0, start);
  const parts = before.split(/[\n\r]|[.!?;,\/|]|\s+(?:and|und|plus|sowie|&)\s+/i);
  let chunk = parts[parts.length - 1] || "";
  if (!chunk.trim()) {
    const previous = parts[parts.length - 2] || "";
    chunk = /\d|€|\$|£|EUR|CHF|USD|GBP/i.test(previous) ? "" : previous;
  }
  chunk = chunk.replace(/\b(?:prices?|preise?|costs?|kosten)\s*:\s*/i, "");
  chunk = chunk.replace(/[:=–—-]+$/g, "").trim();
  if (chunk.includes(":") && !/^\d/.test(chunk)) chunk = chunk.split(":").pop().trim();
  return cleanLabel(chunk);
}

function labelAfterPrice(input, end) {
  const rest = input.slice(end);
  const match = /^\s*(?:for|für|each|per|pro)\s+(?:a|an|one|the|ein|eine|einen)?\s*([\p{L}][\p{L}\p{N}\s&/+-]{1,36})/iu.exec(rest);
  if (!match) return "";
  const phrase = match[1].split(/[,.;!\n]/)[0];
  return cleanLabel(phrase);
}

function findPrices(input) {
  const found = [];
  const patterns = [
    { re: new RegExp(`(?<![\\p{L}\\p{N}])(${AMOUNT})\\s*(${CURRENCY})(?![\\p{L}])`, "giu"), amount: 1, currency: 2 },
    { re: new RegExp(`(${CURRENCY})\\s*(${AMOUNT})(?![\\p{L}\\p{N}])`, "giu"), amount: 2, currency: 1 },
  ];
  for (const pattern of patterns) {
    for (const match of input.matchAll(pattern.re)) {
      const start = match.index;
      const end = start + match[0].length;
      if (overlap(start, end, found)) continue;
      const amount = cleanFactText(match[pattern.amount]);
      const currency = normalizeCurrency(match[pattern.currency]);
      if (!amount || !currency) continue;
      let label = labelBeforePrice(input, start) || labelAfterPrice(input, end);
      const text = label ? `${label} ${amount} ${currency}` : `${amount} ${currency}`;
      found.push({ text, start, end });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

function validTimeRange(text) {
  const parts = /(\d{1,2})(?:[:.](\d{2}))?\s*(?:a\.?m\.?|p\.?m\.?)?\s*(?:-|–|—|\bto\b|\bbis\b)\s*(\d{1,2})(?:[:.](\d{2}))?/i.exec(text);
  if (!parts) return false;
  const values = [Number(parts[1]), Number(parts[3])];
  const minutes = [Number(parts[2] || 0), Number(parts[4] || 0)];
  return values.every((value) => value >= 0 && value <= 24) && minutes.every((value) => value >= 0 && value < 60);
}

function findHours(input) {
  const found = [];
  const dayTime = new RegExp(`\\b(${DAY_RANGE})\\s*[,:]?\\s*(${TIME_RANGE})(?:\\s*Uhr)?`, "giu");
  for (const match of input.matchAll(dayTime)) {
    if (!validTimeRange(match[2])) continue;
    found.push({
      text: `${cleanFactText(match[1])} ${cleanFactText(match[2])}`,
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  const other = [
    new RegExp(`\\b(${TIME_RANGE})\\s*(?:Uhr|o'?clock)\\b`, "giu"),
    new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:opening\\s+hours|hours|open|öffnungszeiten|geöffnet)\\s*:?\\s*(${TIME_RANGE})`, "giu"),
  ];
  for (const re of other) {
    for (const match of input.matchAll(re)) {
      if (!validTimeRange(match[1])) continue;
      const start = match.index;
      const end = start + match[0].length;
      if (overlap(start, end, found)) continue;
      found.push({ text: cleanFactText(match[1]), start, end });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

function findEmails(input) {
  const found = [];
  for (const match of input.matchAll(EMAIL_RE)) {
    const text = cleanFactText(match[0]);
    if (!text) continue;
    found.push({ text, start: match.index, end: match.index + match[0].length });
  }
  return found;
}

function validPhone(candidate) {
  const text = candidate.trim();
  const digits = text.replace(/\D/g, "");
  if (digits.length < 6 || digits.length > 15) return false;
  if (/^(?:19|20)\d{2}\s*[-–—/]\s*(?:19|20)\d{2}$/.test(text)) return false;
  if (/^\d{4}\s*[-–—/]\s*\d{1,2}\s*[-–—/]\s*\d{1,2}$/.test(text)) return false;
  return true;
}

function findPhones(input, taken) {
  const found = [];
  const add = (candidate, start, end) => {
    const text = cleanFactText(candidate);
    if (!text || !validPhone(text)) return;
    if (overlap(start, end, [...taken, ...found])) return;
    found.push({ text: text.replace(/\s+/g, " "), start, end });
  };
  const labelled = /\b(?:tel(?:efon)?|telefonnummer|phone|ruf(?:nummer)?|mobil(?:nummer)?|handy|call|whatsapp|fax)\b\s*[:.]?\s*(\+?[\d(][\d\s()./-]{4,}\d)/giu;
  for (const match of input.matchAll(labelled)) {
    add(match[1], match.index, match.index + match[0].length);
  }
  const international = /(?<![\p{L}\p{N}])(\+\d{1,3}[\d\s()./-]{5,}\d)/gu;
  for (const match of input.matchAll(international)) {
    add(match[1], match.index, match.index + match[0].length);
  }
  const local = /(?<![\p{L}\p{N}])((?:\(\d{2,5}\)|\d{2,5})[\s/-]\d{2,}(?:[\s/-]\d{2,})*)/gu;
  for (const match of input.matchAll(local)) {
    add(match[1], match.index, match.index + match[0].length);
  }
  return found.sort((a, b) => a.start - b.start);
}

function findAddresses(input) {
  const found = [];
  const patterns = [
    /\b([\p{L}][\p{L}.'’-]*(?:straße|strasse|str\.?|weg|allee|platz|gasse|ring|damm|ufer))\s+(\d+[a-zA-Z]?)/giu,
    /\b(\d+[a-zA-Z]?\s+(?:[\p{L}][\p{L}'’-]*\s+){1,3}(?:Street|St\.?|Road|Rd\.?|Avenue|Ave\.?|Lane|Ln\.?|Boulevard|Blvd\.?|Drive|Dr\.?|Way|Court|Ct\.?|Place|Pl\.?))\b/giu,
  ];
  for (const re of patterns) {
    for (const match of input.matchAll(re)) {
      const text = cleanFactText(match[0]);
      if (text) found.push({ text, index: match.index, end: match.index + match[0].length });
    }
  }
  return found.sort((a, b) => a.index - b.index);
}

function cityCandidates(input, options = {}) {
  const strict = Boolean(options.strict);
  const found = [];
  const add = (value, index) => {
    const text = cleanFactText(value);
    if (!text || text.length < 2) return;
    if (CITY_STOP.has(text.toLowerCase())) return;
    if (strict && PAGE_CITY_STOP.has(text.toLowerCase())) return;
    if (!/\p{L}/u.test(text)) return;
    found.push({ text, index });
  };
  const postcode = /\b(?:(?:D|A|CH|DE|AT)[-\s]?)?\d{4,5}\s+([\p{L}][\p{L}.'’-]{1,})/giu;
  for (const match of input.matchAll(postcode)) add(match[1], match.index);
  const us = /\b([\p{L}][\p{L}.'’-]+(?:\s+[\p{L}][\p{L}.'’-]+)*),\s*[A-Z]{2}\s+\d{5}\b/gu;
  for (const match of input.matchAll(us)) add(match[1], match.index);
  const labelled = /\b(?:city|stadt|ort|town|location)\s*[:=]\s*([\p{L}][\p{L}.'’-]+)/giu;
  for (const match of input.matchAll(labelled)) add(match[1], match.index);
  const inCity = /\b(?:welcome\s+to|visit(?:ing)?\b|located\s+in|based\s+in|serving|in|aus|from|near|bei)\s+([\p{L}][\p{L}.'’-]+)/giu;
  for (const match of input.matchAll(inCity)) {
    if (strict) {
      const text = cleanFactText(match[1]);
      if (!/^\p{Lu}/u.test(text)) continue;
      if (PAGE_CITY_STOP.has(text.toLowerCase())) continue;
      add(match[1], match.index);
      continue;
    }
    add(match[1], match.index);
  }
  for (const address of findAddresses(input)) {
    const after = /^\s*,\s*([\p{L}][\p{L}.'’-]+)(?=\s*(?:[,.;\n]|$))/u.exec(input.slice(address.end));
    if (after) add(after[1], address.end);
  }
  return found.sort((a, b) => a.index - b.index);
}

/** All city candidates in a text, in order, without duplicates. */
export function findCities(text, options = {}) {
  const seen = new Set();
  const out = [];
  for (const item of cityCandidates(String(text ?? ""), options)) {
    const key = item.text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item.text);
  }
  return out;
}

function splitDoNotItems(phrase) {
  return String(phrase || "")
    .replace(/\b(?:and|or|und|oder)\b/gi, ",")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

function findDoNots(input) {
  const found = [];
  const patterns = [
    { re: /\b(no|without|avoid|skip)\s+([^.;,!\n]{1,80})/giu, english: true },
    { re: /\b((?:do not|don't|never)\s+(?:add|include|show|mention|use|put|create|build|make))\s+([^.;,!\n]{1,80})/giu, english: true },
    { re: /\b(kein\w*|ohne)\s+([^.;,!\n]{1,80})/giu, english: false },
    { re: /\b((?:nicht|bitte nicht)\s+(?:hinzufügen|einbauen|zeigen|erwähnen|verwenden|nutzen|aufnehmen))\s+([^.;,!\n]{1,80})/giu, english: false },
  ];
  for (const pattern of patterns) {
    for (const match of input.matchAll(pattern.re)) {
      const lead = cleanFactText(match[1]).toLowerCase();
      for (const rawItem of splitDoNotItems(match[2])) {
        const item = rawItem
          .replace(/^(?:a|an|the|any|no|not|kein\w*|ohne|ein\w*)\s+/i, "")
          .trim()
          .toLowerCase();
        if (!item || item.length < 2) continue;
        let text;
        if (pattern.english) text = `no ${item}`;
        else if (/^(?:kein|ohne)/.test(lead)) text = `${lead} ${item}`;
        else text = `nicht ${item}`;
        found.push({ text, start: match.index });
      }
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

function briefText(value, depth = 0) {
  if (typeof value === "string") return value;
  if (value == null) return "";
  if (Array.isArray(value)) return value.map((part) => briefText(part, depth + 1)).filter(Boolean).join("\n");
  if (typeof value === "object" && depth < 3) {
    return Object.values(value).map((part) => briefText(part, depth + 1)).filter(Boolean).join("\n");
  }
  return "";
}

/** Extract the small list of facts a customer brief contains. */
export function extractFacts(brief, more = "") {
  const input = [briefText(brief), briefText(more)].filter(Boolean).join("\n");
  if (!input.trim()) return [];

  const out = [];
  const seen = new Set();
  const taken = [];

  const prices = findPrices(input);
  for (const item of prices) {
    pushFact(out, seen, "price", item.text);
    taken.push({ start: item.start, end: item.end });
  }

  const hours = findHours(input);
  for (const item of hours) {
    pushFact(out, seen, "hours", item.text);
    taken.push({ start: item.start, end: item.end });
  }

  const emails = findEmails(input);
  for (const item of emails) {
    pushFact(out, seen, "email", item.text);
    taken.push({ start: item.start, end: item.end });
  }

  const phones = findPhones(input, taken);
  for (const item of phones) {
    pushFact(out, seen, "phone", item.text);
    taken.push({ start: item.start, end: item.end });
  }

  const address = findAddresses(input)[0];
  if (address) pushFact(out, seen, "address", address.text);

  const city = findCities(input)[0];
  if (city) pushFact(out, seen, "city", city);

  for (const item of findDoNots(input)) {
    pushFact(out, seen, "do_not", item.text);
  }

  return out;
}

/** Alias with a name that reads well at call sites. */
export function factsFromBrief(brief) {
  return extractFacts(brief);
}
