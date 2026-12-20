// Uplift — compare brief facts with the visible text of a generated page.
// Each brief fact gets one status: kept, changed (with the page's version), or
// missing. A "do not" fact gets broken when the page shows that thing.
// The returned list also carries an `invented` list for details not in the brief.

import { extractFacts, findCities } from "./facts.js";

const DAY_MAP = {
  mon: 0, monday: 0, mo: 0, montag: 0,
  tue: 1, tues: 1, tuesday: 1, di: 1, dienstag: 1,
  wed: 2, wednesday: 2, mi: 2, mittwoch: 2,
  thu: 3, thur: 3, thurs: 3, thursday: 3, do: 3, donnerstag: 3,
  fri: 4, friday: 4, fr: 4, freitag: 4,
  sat: 5, saturday: 5, sa: 5, samstag: 5,
  sun: 6, sunday: 6, so: 6, sonntag: 6,
};

const TIME_RE = /(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.?m\.?|p\.?m\.?)?\s*(?:-|–|—|\bto\b|\bbis\b)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.?m\.?|p\.?m\.?)?/i;

function fold(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function foldDay(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[–—]/g, "-")
    .replace(/\bto\b|\bbis\b/g, "-")
    .trim();
}

function parseAmount(raw) {
  let text = String(raw ?? "").trim().replace(/\s+/g, "");
  if (text.includes(",") && text.includes(".")) {
    const decimal = text.lastIndexOf(",") > text.lastIndexOf(".") ? "," : ".";
    const thousands = decimal === "," ? "." : ",";
    text = text.split(thousands).join("").replace(decimal, ".");
  } else if (text.includes(",")) {
    const [whole, part] = text.split(",");
    text = part.length === 3 && whole.length <= 3 && !whole.startsWith("0") ? whole + part : `${whole}.${part}`;
  } else if (text.includes(".")) {
    const [whole, part] = text.split(".");
    if (part.length === 3 && whole.length <= 3 && !whole.startsWith("0")) text = whole + part;
  }
  return Number(text);
}

function priceParts(text) {
  const match = /^(.*?)\s*(\d[\d.,]*)\s*(EUR|CHF|USD|GBP)$/i.exec(String(text ?? "").trim());
  if (!match) return null;
  return {
    label: fold(match[1]),
    value: parseAmount(match[2]),
    currency: match[3].toUpperCase(),
  };
}

function toMinutes(hour, minute, suffix) {
  let h = Number(hour);
  const m = Number(minute || 0);
  const s = String(suffix || "").replace(/\./g, "").toLowerCase();
  if (s === "pm" && h < 12) h += 12;
  if (s === "am" && h === 12) h = 0;
  return h * 60 + m;
}

function parseDays(prefix) {
  let text = foldDay(prefix);
  if (!text) return [];
  if (/\b(?:daily|every day|taglich)\b/.test(text)) return [0, 1, 2, 3, 4, 5, 6];
  const days = new Set();
  const chunks = text.split(/\s*(?:,|&|\band\b|\bund\b)\s*/).filter(Boolean);
  for (const chunk of chunks) {
    const parts = chunk.split("-").map((part) => part.replace(/[^a-z]/g, "")).filter(Boolean);
    const mapped = parts.map((part) => DAY_MAP[part] ?? DAY_MAP[part.replace(/s$/, "")]).filter((value) => value !== undefined);
    if (!mapped.length) continue;
    if (mapped.length >= 2) {
      const start = mapped[0];
      const end = mapped[mapped.length - 1];
      if (start <= end) {
        for (let day = start; day <= end; day += 1) days.add(day);
      } else {
        for (let day = start; day <= 6; day += 1) days.add(day);
        for (let day = 0; day <= end; day += 1) days.add(day);
      }
    } else {
      days.add(mapped[0]);
    }
  }
  return [...days].sort((a, b) => a - b);
}

function scheduleParts(text) {
  const match = TIME_RE.exec(String(text ?? ""));
  if (!match) return null;
  const start = toMinutes(match[1], match[2], match[3]);
  const end = toMinutes(match[4], match[5], match[6]);
  return { days: parseDays(String(text).slice(0, match.index)), start, end };
}

function sameDays(a, b) {
  if (!a.length || !b.length) return true;
  return a.length === b.length && a.every((day, index) => day === b[index]);
}

function digitsOnly(value) {
  return String(value ?? "").replace(/\D/g, "");
}

function addressKey(value) {
  const tokens = fold(value).split(" ").filter(Boolean).map((token) => {
    if (token.endsWith("str") && token.length > 3) return `${token}asse`;
    if (token === "st") return "street";
    if (token === "rd") return "road";
    if (token === "ave") return "avenue";
    if (token === "ln") return "lane";
    if (token === "ct") return "court";
    if (token === "pl") return "place";
    if (token === "blvd") return "boulevard";
    if (token === "dr") return "drive";
    return token;
  });
  return tokens.join(" ");
}

function escapeRe(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function addPage(row, value) {
  row.page = value;
  for (const key of ["version", "pageText", "pageVersion", "found"]) {
    Object.defineProperty(row, key, { value, enumerable: false });
  }
  return row;
}

function makeResult(fact, status) {
  return {
    kind: fact.kind,
    text: fact.text,
    source: fact.source || "brief",
    status,
  };
}

function samePrice(a, b) {
  return a && b && a.currency === b.currency && Math.abs(a.value - b.value) < 0.005;
}

function affirmativeMatch(pageText, regex) {
  const flags = regex.flags.includes("g") ? regex.flags : `${regex.flags}g`;
  for (const match of pageText.matchAll(new RegExp(regex.source, flags))) {
    const before = pageText.slice(Math.max(0, match.index - 24), match.index);
    if (/(?:^|[\s(])(?:no|not|without|kein\w*|ohne|nicht)\s*$/i.test(before)) continue;
    return match[0];
  }
  return "";
}

function doNotMatchers(text) {
  const term = fold(
    String(text ?? "")
      .replace(/^(?:no|without|do not|don't|never|avoid|skip|kein\w*|ohne|nicht(?:\s+\w+)?)\s+/i, "")
  );
  const matchers = [];
  if (/\b(?:book|booking|appoint|appointment|termin|reserv|reservation|schedule|calendar|buchen|terminbuchung|terminvereinbarung)\b/.test(term)) {
    matchers.push(/\b(?:book(?:ing|ings|ed|now)?|appointments?|reserv(?:e|es|ed|ation|ations|ieren|ierung)|termine?|terminbuchung|terminvereinbarung|buchung|buchen)\b/i);
  }
  if (/\b(?:shop|store|warenkorb|cart|checkout|bestell|commerce|buy)/.test(term)) {
    matchers.push(/\b(?:online[\s-]?shop|shop|store|warenkorb|cart|checkout|buy\s+now|jetzt\s+kaufen|bestell(?:en|ung|ungen)?|e-?commerce)\b/i);
  }
  if (/\bnewsletter\b/.test(term)) matchers.push(/\bnewsletter\b/i);
  if (/\b(?:contact form|kontaktformular)\b/.test(term)) matchers.push(/\b(?:contact\s+form|kontaktformular)\b/i);
  if (/\b(?:popup|pop up)\b/.test(term)) matchers.push(/\bpop-?up\b/i);
  if (/\bcookie\b/.test(term)) matchers.push(/\bcookie(?:s|banner)?\b/i);
  if (/\bsocial\b/.test(term)) matchers.push(/\b(?:social\s+media|facebook|instagram|twitter|tiktok)\b/i);
  if (/\banalytic\b/.test(term)) matchers.push(/\b(?:analytics|google\s+analytics)\b/i);
  if (/\bchat\b/.test(term)) matchers.push(/\b(?:live\s+chat|chat\s+widget|chatbot)\b/i);
  if (/\bmap\b/.test(term)) matchers.push(/\b(?:google\s+maps?|map\s+embed|interactive\s+map)\b/i);
  if (term) {
    const phrase = term.split(/\s+/).map(escapeRe).join("[\\s-]+");
    matchers.push(new RegExp(`\\b${phrase}\\b`, "i"));
  }
  return matchers;
}

function inventedItem(kind, text) {
  return { kind, text, source: "page", status: "invented" };
}

function findInvented(brief, pageText, pageFacts) {
  const invented = [];
  const briefCities = new Set(brief.filter((fact) => fact.kind === "city").map((fact) => fold(fact.text)));
  for (const city of findCities(pageText, { strict: true })) {
    if (!briefCities.has(fold(city))) invented.push(inventedItem("city", city));
  }
  const briefAddresses = new Set(brief.filter((fact) => fact.kind === "address").map((fact) => addressKey(fact.text)));
  for (const fact of pageFacts.filter((item) => item.kind === "address")) {
    const key = addressKey(fact.text);
    if (!briefAddresses.has(key) && !invented.some((item) => item.kind === "address" && item.text === fact.text)) {
      invented.push(inventedItem("address", fact.text));
    }
  }
  return invented;
}

function checkPrice(fact, pageFacts, brief) {
  const want = priceParts(fact.text);
  if (!want) return makeResult(fact, "missing");
  const pages = pageFacts
    .filter((item) => item.kind === "price")
    .map((item) => ({ fact: item, parts: priceParts(item.text) }))
    .filter((item) => item.parts);
  if (pages.some((item) => samePrice(want, item.parts))) return makeResult(fact, "kept");
  if (pages.length) {
    const byLabel = pages.find((item) => want.label && item.parts.label &&
      (item.parts.label.includes(want.label) || want.label.includes(item.parts.label)));
    const briefPriceCount = brief.filter((item) => item.kind === "price").length;
    const canChangeWithoutLabel = !want.label || briefPriceCount === 1;
    const chosen = byLabel || (canChangeWithoutLabel
      ? (pages.find((item) => item.parts.currency === want.currency) || pages[0])
      : null);
    if (chosen) return addPage(makeResult(fact, "changed"), chosen.fact.text);
  }
  return makeResult(fact, "missing");
}

function checkHours(fact, pageFacts) {
  const want = scheduleParts(fact.text);
  if (!want) return makeResult(fact, "missing");
  const pages = pageFacts
    .filter((item) => item.kind === "hours")
    .map((item) => ({ fact: item, parts: scheduleParts(item.text) }))
    .filter((item) => item.parts);
  if (pages.some((item) => item.parts.start === want.start && item.parts.end === want.end && sameDays(want.days, item.parts.days))) {
    return makeResult(fact, "kept");
  }
  if (pages.length) {
    const chosen = pages.find((item) => sameDays(want.days, item.parts.days)) || pages[0];
    return addPage(makeResult(fact, "changed"), chosen.fact.text);
  }
  return makeResult(fact, "missing");
}

function checkPhone(fact, pageText, pageFacts) {
  const want = digitsOnly(fact.text);
  const pages = pageFacts.filter((item) => item.kind === "phone");
  if (pages.some((item) => digitsOnly(item.text) === want) || (want && digitsOnly(pageText).includes(want))) {
    return makeResult(fact, "kept");
  }
  if (pages.length) return addPage(makeResult(fact, "changed"), pages[0].text);
  return makeResult(fact, "missing");
}

function checkEmail(fact, pageText, pageFacts) {
  const want = String(fact.text).toLowerCase();
  const pages = pageFacts.filter((item) => item.kind === "email");
  if (pages.some((item) => item.text.toLowerCase() === want) || pageText.toLowerCase().includes(want)) {
    return makeResult(fact, "kept");
  }
  if (pages.length) return addPage(makeResult(fact, "changed"), pages[0].text);
  return makeResult(fact, "missing");
}

function checkAddress(fact, pageFacts) {
  const want = addressKey(fact.text);
  const pages = pageFacts.filter((item) => item.kind === "address");
  if (pages.some((item) => addressKey(item.text) === want)) return makeResult(fact, "kept");
  if (pages.length) return addPage(makeResult(fact, "changed"), pages[0].text);
  return makeResult(fact, "missing");
}

function checkCity(fact, pageText) {
  const want = fold(fact.text);
  if (findCities(pageText, { strict: true }).some((city) => fold(city) === want)) return makeResult(fact, "kept");
  return makeResult(fact, "missing");
}

function checkDoNot(fact, pageText) {
  for (const matcher of doNotMatchers(fact.text)) {
    const shown = affirmativeMatch(pageText, matcher);
    if (shown) return addPage(makeResult(fact, "broken"), shown);
  }
  return makeResult(fact, "kept");
}

function checkOne(fact, pageText, pageFacts, brief) {
  switch (fact.kind) {
    case "price": return checkPrice(fact, pageFacts, brief);
    case "hours": return checkHours(fact, pageFacts);
    case "phone": return checkPhone(fact, pageText, pageFacts);
    case "email": return checkEmail(fact, pageText, pageFacts);
    case "address": return checkAddress(fact, pageFacts);
    case "city": return checkCity(fact, pageText);
    case "do_not": return checkDoNot(fact, pageText);
    default: return makeResult(fact, "missing");
  }
}

/**
 * Check brief facts against the visible text of a generated page.
 * Returns an array with one row per fact, plus a non-enumerable `invented`
 * list (also available as `inventedDetails` and `inventedFacts`) and the
 * aliases `results`, `items` and `facts` pointing at the array itself.
 */
export function checkFacts(facts, pageText) {
  const brief = Array.isArray(facts) ? facts.filter(Boolean) : [];
  const text = String(pageText ?? "");
  const pageFacts = extractFacts(text);
  const results = brief.map((fact) => checkOne(fact, text, pageFacts, brief));
  const invented = findInvented(brief, text, pageFacts);
  for (const [key, value] of [
    ["invented", invented],
    ["inventedDetails", invented],
    ["inventedFacts", invented],
    ["results", results],
    ["items", results],
    ["facts", results],
  ]) {
    Object.defineProperty(results, key, { value, enumerable: false, configurable: true });
  }
  return results;
}

export const checkBriefFacts = checkFacts;
export default checkFacts;
