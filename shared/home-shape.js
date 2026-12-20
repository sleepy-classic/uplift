// Uplift — the selling shape of a built home page.
// Every block is built from brief facts only. Plain words, short lines and one
// clear next step. No icons, no new images and no made-up numbers.

import { extractFacts } from "./facts.js";
import { hoursTableHtml } from "./opening-hours.js";

const HS_ACCENT_STOP = new Set(["the", "and", "for", "with", "from", "your", "our", "you", "are", "but", "not", "that", "this", "will", "can", "have", "has", "und", "der", "die", "das", "mit", "für", "fur", "von", "aus", "ein", "eine", "einen", "dem", "den", "im", "in", "zu", "am", "an", "auf", "bei", "ist", "wir", "sie", "ihr", "ihre", "nicht", "oder", "aber"]);

function hsEsc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function hsClean(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function hsCap(value) {
  const text = hsClean(value);
  return text ? text[0].toUpperCase() + text.slice(1) : text;
}

function hsRouteUrl(address) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hsClean(address))}`;
}

function hsLowerFirst(value) {
  const text = hsClean(value);
  return text ? text[0].toLowerCase() + text.slice(1) : text;
}

function hsAccentHeadlineHtml(text) {
  const raw = String(text ?? "");
  const matches = [...raw.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu)]
    .filter((match) => match[0].length >= 2 && !HS_ACCENT_STOP.has(match[0].toLowerCase()));
  if (!matches.length) return hsEsc(raw);
  const chosen = matches.reduce((best, match) => (match[0].length > best[0].length ? match : best), matches[0]);
  const start = chosen.index || 0;
  return `${hsEsc(raw.slice(0, start))}<span class="accent-word">${hsEsc(chosen[0])}</span>${hsEsc(raw.slice(start + chosen[0].length))}`;
}

const HS_CURRENCY_RE = /(?:\d+(?:[.,]\d+)?\s*(?:€|eur|euro|chf|usd|gbp|\$|£)|(?:€|eur|euro|chf|usd|gbp|\$|£)\s*\d+(?:[.,]\d+)?)/i;
const HS_DURATION_RE = /\b\d+(?:[.,]\d+)?\s*(?:min(?:ute)?s?|mins?|h|hours?|hrs?|stunden?|std\.?|days?|tage?n?|weeks?|wochen?|months?|monate?n?|jahre?n?|years?|minuten?)\b/i;
const HS_SIZE_RE = /\b\d+(?:[.,]\d+)?\s*(?:kg|g|gramm|grams?|ml|l|liter|litres?|cm|mm|m²|m2|qm|quadratmeter|square meters?|stück|pieces?|personen|people|gäste|guests?|m)\b/i;

function hsJoinList(items, lang) {
  const list = items.map(hsClean).filter(Boolean);
  if (list.length <= 1) return list[0] || "";
  if (list.length === 2) return `${list[0]} ${lang === "de" ? "und" : "and"} ${list[1]}`;
  const last = list[list.length - 1];
  const head = list.slice(0, -1).join(", ");
  return `${head} ${lang === "de" ? "und" : "and"} ${last}`;
}

function hsBriefType(briefInfo) {
  const text = briefInfo.brief.toLowerCase();
  if (/law firm|lawyer|attorney|legal|rechtsanwalt|anwaltskanzlei|kanzlei|vertragsrecht|familienrecht/.test(text)) return "law";
  if (/gym|fitness|krafttraining|strength training|workout|fitnessstudio/.test(text)) return "gym";
  if (/bakery|bäck|baeck|brot|bread|backwaren/.test(text) || briefInfo.categoryKey === "bakery") return "bakery";
  if (/café|cafe|kaffee|coffee/.test(text) || briefInfo.categoryKey === "cafe") return "cafe";
  if (/restaurant|küche|essen|food|bistro/.test(text) || briefInfo.categoryKey === "restaurant") return "restaurant";
  if (/barber|friseur|hairdress|salon|haircut|haarschnitt/.test(text) || briefInfo.categoryKey === "salon") return "salon";
  return briefInfo.categoryKey || "service";
}

function hsTypeNoun(briefInfo) {
  const map = {
    en: { bakery: "Bakery", law: "Law firm", gym: "Gym", cafe: "Café", restaurant: "Restaurant", salon: "Barber", plumber: "Plumber", electrician: "Electrician", gardener: "Gardener", studio: "Studio", shop: "Shop", service: "Business" },
    de: { bakery: "Bäckerei", law: "Anwaltskanzlei", gym: "Fitnessstudio", cafe: "Café", restaurant: "Restaurant", salon: "Friseur", plumber: "Sanitärbetrieb", electrician: "Elektrobetrieb", gardener: "Gartenbau", studio: "Studio", shop: "Laden", service: "Betrieb" },
  };
  return (map[briefInfo.lang] || map.en)[hsBriefType(briefInfo)] || (briefInfo.lang === "de" ? "Betrieb" : "Business");
}

function hsCleanOffers(briefInfo) {
  const out = [];
  const drop = /^(?:bakery|bäckerei|baeckerei|cafe|café|restaurant|law firm|anwaltskanzlei|gym|fitnessstudio|barber|friseur|salon|studio|shop|laden|service|business|betrieb|reliable work|verlässliche arbeit|good work|gute arbeit|fresh bread|frisches brot|haircuts and care|haarschnitt und pflege|coffee and cake|kaffee und kuchen|good food|gutes essen|electrical work|elektroarbeit|plumbing work|sanitärarbeit|garden work|gartenarbeit)$/i;
  for (const raw of briefInfo.offerings || []) {
    let item = hsClean(raw)
      .replace(/^(?:a|an|the|ein|eine|einen|der|die|das)\s+/i, "")
      .replace(/\b(?:kostet|costs?|for|für)\s+\d.*$/i, "")
      .replace(/\b\d+(?:[.,]\d+)?\s*(?:€|eur|euro|chf|usd|gbp|\$|£)\b/gi, "")
      .replace(/\b\d+(?:[.,]\d+)?\s*(?:minutes?|mins?|hours?|hrs?|days?|weeks?|months?|kg|g|gramm|ml|l|liter|cm|mm|m²|m2|qm|pieces?|stück|personen|people|guests?|minuten?|stunden?|tage?n?|wochen?|monate?n?|jahre?n?)\b/gi, "")
      .replace(/\s+(?:ab|from|only|just|nur)\s*$/i, "");
    item = hsClean(item);
    if (!item) continue;
    if (/\d/.test(item)) continue;
    if (/@|telefon|phone|tel\b/i.test(item)) continue;
    if (/(?:straße|str\.|weg|platz|gasse|allee)/i.test(item)) continue;
    if (/^(?:no|not|keine?|ohne)\b/i.test(item)) continue;
    if (/vorbestell|pre[- ]?order|reservier|reserve|pick[- ]?up|abhol/i.test(item)) continue;
    if (drop.test(item) || drop.test(hsCap(item))) continue;
    if (/^(?:friendly|good|great|warm|reliable|fair|honest|clear)\s+(?:service|work|advice|care)?$/i.test(item)) continue;
    if (/^(?:freundlicher?|guter?|gute?|klare?|ehrliche?|zuverlässige?)\s+(?:service|arbeit|beratung)?$/i.test(item)) continue;
    if (item.toLowerCase() === hsTypeNoun(briefInfo).toLowerCase()) continue;
    if (!out.some((existing) => existing.toLowerCase() === item.toLowerCase())) out.push(hsCap(item));
  }
  if (!out.length) out.push(hsCap(briefInfo.categoryOffer || hsTypeNoun(briefInfo)));
  return out.slice(0, 4);
}

function hsSplitClauses(brief) {
  return hsClean(brief)
    .split(/[,;\n]+|(?<=[.!?])\s+/)
    .map((part) => hsClean(part).replace(/^(?:and|und|with|mit|for|für)\s+/i, "").replace(/[.!?]+$/, ""))
    .filter(Boolean);
}

function hsBriefNumbers(briefInfo) {
  const rows = [];
  for (const clause of hsSplitClauses(briefInfo.brief)) {
    const isPrice = HS_CURRENCY_RE.test(clause);
    const isDuration = HS_DURATION_RE.test(clause);
    const isSize = HS_SIZE_RE.test(clause);
    if (!isPrice && !isDuration && !isSize) continue;
    const kind = isPrice ? "price" : isDuration ? "duration" : "size";
    if (!rows.some((row) => row.text.toLowerCase() === clause.toLowerCase())) rows.push({ kind, text: clause });
  }
  return rows;
}

function hsNumericTitle(text, index, lang) {
  const before = hsClean(text.split(/\d/)[0] || "")
    .replace(/^(?:a|an|the|ein|eine|einen|der|die|das)\s+/i, "")
    .replace(/\b(?:costs?|kostet|for|für|ab|from|only|nur)\s*$/i, "")
    .replace(/[.,;:!?-]+$/, "");
  if (before.length >= 2) return hsCap(before);
  return lang === "de" ? `Option ${index === 0 ? "A" : "B"}` : `Option ${index === 0 ? "A" : "B"}`;
}

function hsAmountOf(text) {
  const match = String(text).match(/(?:€|EUR|CHF|USD|GBP|\$|£)\s*\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s*(?:€|EUR|CHF|USD|GBP|\$|£)/i);
  return match ? hsClean(match[0]) : "";
}

function hsPricePhrase(row, lang) {
  const amount = hsAmountOf(row.text);
  const title = hsNumericTitle(row.text, 0, lang);
  if (!amount) return row.text;
  return lang === "de" ? `${title} für ${amount}` : `${hsLowerFirst(title)} for ${amount}`;
}

function hsHeroLede(briefInfo, offers, numbers) {
  const lang = briefInfo.lang;
  const city = briefInfo.city;
  const address = briefInfo.address;
  const place = city && !(address && address.includes(city)) ? ` in ${city}` : "";
  const prices = numbers.filter((row) => row.kind === "price").slice(0, 2);
  if (prices.length) {
    const pieces = hsJoinList(prices.map((row) => hsPricePhrase(row, lang)), lang);
    const tail = lang === "de" ? "damit Sie den Preis vorher sehen." : "so you see the price before you ask.";
    return `${hsCap(pieces)}${place}, ${tail}`;
  }
  const measures = numbers.filter((row) => row.kind !== "price").slice(0, 2);
  if (measures.length) {
    const pieces = hsJoinList(measures.map((row) => row.text), lang);
    const tail = lang === "de" ? "mit klaren Angaben vorab, damit Sie schnell entscheiden können." : "with clear facts up front, so you can decide fast.";
    return `${hsCap(pieces)}${place}, ${tail}`;
  }
  const offerText = lang === "de" ? hsJoinList(offers, lang) : hsLowerFirst(hsJoinList(offers.map(hsLowerFirst), lang));
  if (briefInfo.preorders) {
    const tail = lang === "de" ? "mit Vorbestellungen, damit Sie planen können." : "with pre-orders so you can plan ahead.";
    return `${hsCap(offerText)}${place}, ${tail}`;
  }
  if (briefInfo.hours) {
    const tail = lang === "de" ? `geöffnet ${briefInfo.hours}, damit Sie wissen, wann Sie kommen können.` : `open ${briefInfo.hours}, so you know when to come.`;
    return `${hsCap(offerText)}${place}, ${tail}`;
  }
  if (address) {
    const tail = lang === "de" ? `unter ${address}, damit Sie uns ohne Suche finden.` : `at ${address}, so you can find us without a search.`;
    return `${hsCap(offerText)}${place}, ${tail}`;
  }
  const tail = lang === "de" ? "in klaren Worten erklärt, damit Sie schnell entscheiden können." : "explained in plain words so you can decide fast.";
  return `${hsCap(offerText)}${place}, ${tail}`;
}

function hsHeroHtml(briefInfo, copy, style, aiCopy, design, image, lede, offers) {
  const h1 = aiCopy?.headline || (briefInfo.city ? `${hsTypeNoun(briefInfo)} in ${briefInfo.city}.` : `${offers[0] || hsTypeNoun(briefInfo)}.`);
  const copyBlock = `<div class="hero-copy"><h1>${hsAccentHeadlineHtml(h1)}</h1><p class="lede">${hsEsc(lede)}</p></div>`;
  const base = `hero hero--${style.key} hero--${design.layout} surface-a`;
  const data = ` data-block="hero"`;
  if (design.layout === "stacked") {
    return `<section class="${base}"${data}><div class="shell hero-stack">${copyBlock}</div></section>`;
  }
  if (design.layout === "diagonal") {
    return `<section class="${base}"${data}><div class="hero-band" aria-hidden="true"></div><div class="shell hero-grid">${copyBlock}</div></section>`;
  }
  if (design.layout === "magazine") {
    return `<section class="${base}"${data}><div class="shell hero-mag">${copyBlock}</div></section>`;
  }
  if (design.layout === "column") {
    return `<section class="${base}"${data}><div class="shell hero-column">${copyBlock}</div></section>`;
  }
  if (design.layout === "fullbleed") {
    const bleed = image
      ? `<div class="hero-bleed"><img src="assets/upload.${image.ext}" alt="${hsEsc(image.alt)}" loading="eager" fetchpriority="high" decoding="async"></div>`
      : `<div class="hero-bleed hero-bleed--colour" aria-hidden="true"></div>`;
    return `<section class="${base}"${data}>${bleed}<div class="shell hero-bleed__copy">${copyBlock}</div></section>`;
  }
  return `<section class="${base}"${data}><div class="shell hero-grid">${copyBlock}</div></section>`;
}

function hsProblemSection(briefInfo, surface) {
  const type = hsBriefType(briefInfo);
  const lang = briefInfo.lang;
  let choice;
  let question;
  if (type === "bakery") {
    if (briefInfo.preorders) choice = lang === "de" ? "Zwei Möglichkeiten: heute Brot kaufen oder eine größere Menge planen." : "Two choices: buy bread today or plan a larger order.";
    else choice = lang === "de" ? "Zwei Möglichkeiten: heute Brot kaufen oder fragen, was fertig ist." : "Two choices: buy bread today or ask what is ready.";
    question = lang === "de" ? "Welche passt zu Ihnen?" : "Which one sounds like you?";
  } else if (type === "law") {
    choice = lang === "de" ? "Zwei Möglichkeiten: Sie brauchen jetzt Rat oder Sie wollen einen Vertrag vorher prüfen." : "Two choices: you have a problem now or you want to check papers before you sign.";
    question = lang === "de" ? "Welcher Fall trifft auf Sie zu?" : "Which one is your case?";
  } else if (type === "gym") {
    choice = lang === "de" ? "Zwei Möglichkeiten: Sie wollen mit dem Training starten oder Ihren Plan fortsetzen." : "Two choices: you want to start training or you want to keep a steady plan.";
    question = lang === "de" ? "Welche passt zu Ihnen?" : "Which one sounds like you?";
  } else if (type === "salon") {
    choice = lang === "de" ? "Zwei Möglichkeiten: Sie wollen einen schnellen Schnitt oder eine größere Veränderung." : "Two choices: you want a quick trim or you want a full change.";
    question = lang === "de" ? "Was davon sind Sie?" : "Which one is you?";
  } else {
    choice = lang === "de" ? "Zwei Möglichkeiten: Sie brauchen eine schnelle Antwort oder Sie wollen vorher einen klaren Plan." : "Two choices: you need a quick answer or you want a clear plan before you start.";
    question = lang === "de" ? "Was davon sind Sie?" : "Which one is you?";
  }
  return `<section class="section shell problem-section surface-${surface}" data-block="problem"><p class="choice-line">${hsEsc(choice)}</p><h2 class="problem-question">${hsEsc(question)}</h2></section>`;
}

function hsAskLink(lang) {
  return `<a href="contact.html">${lang === "de" ? "Fragen Sie uns" : "Ask us"}</a>`;
}

function hsTrustSignals(briefInfo) {
  const raw = String(briefInfo.brief || "");
  const de = briefInfo.lang === "de";
  const out = [];
  const ownStaff = /\bown\s+(?:staff|team|employees|crew|people|workers)\b/i.test(raw)
    || /\bin[- ]house\s+(?:team|staff|employees|crew|work|service)\b/i.test(raw)
    || /\b(?:we|i)\s+(?:do|handle|complete|make|bake|build|install|repair|clean|paint|fit|service)\b[^.;,]{0,60}\b(?:ourselves|by ourselves|in[- ]house)\b/i.test(raw)
    || /\b(?:we|i)\s+(?:do|handle|complete|make)\s+(?:the\s+)?(?:work|job|jobs|it)\s+(?:ourselves|by ourselves)\b/i.test(raw)
    || /\bthe work (?:is done|is handled|is carried out) by (?:our|my) (?:own )?(?:staff|team|employees|crew)\b/i.test(raw)
    || /\b(?:our|my) (?:own )?(?:staff|team|employees|crew)\s+(?:does|do|handles|handle|carries out|carry out|completes|complete)\s+(?:the\s+)?work\b/i.test(raw)
    || /\beigen(?:es|en|er|em|e)?\s+(?:team|mitarbeiter(?:innen)?|mitarbeitende[n]?|personal|leute|kräfte|crew|hände)\b/i.test(raw)
    || /\b(?:wir|ich)\s+(?:machen|erledigen|übernehmen|fertigen|backen|installieren|reparieren|bauen|reinigen)\b[^.;,]{0,60}\b(?:selbst|selber)\b/i.test(raw)
    || /\b(?:die\s+)?arbeit\s+(?:machen|erledigen|übernehmen)\s+wir\s+(?:selbst|selber)\b/i.test(raw);
  if (ownStaff) {
    out.push({
      key: "staff",
      title: de ? "Eigenes Team" : "Own staff",
      text: de ? "Die Arbeit macht unser eigenes Team." : "The work is done by our own team.",
    });
  }
  let year = "";
  for (const item of briefInfo.counts || []) {
    const match = /^(?:since|seit)\s+((?:18|19|20)\d{2})$/i.exec(item);
    if (match) { year = match[1]; break; }
  }
  if (!year) {
    const match = /\b(?:since|seit|established(?:\s+in)?|gegründet(?:\s+(?:im|in))?)\s+((?:18|19|20)\d{2})\b/i.exec(raw);
    if (match) year = match[1];
  }
  if (year) {
    out.push({
      key: "since",
      title: de ? `Seit ${year}` : `Since ${year}`,
      text: de ? `Wir arbeiten seit ${year}.` : `We have been in business since ${year}.`,
    });
  }
  if (briefInfo.city || briefInfo.address) {
    out.push({
      key: "local",
      title: de ? "Vor Ort" : "Local",
      text: briefInfo.city
        ? (de ? `Wir sind in ${briefInfo.city} zu Hause.` : `We are based in ${briefInfo.city}.`)
        : (de ? `Sie finden uns unter ${briefInfo.address}.` : `You can find us at ${briefInfo.address}.`),
    });
  }
  const durationUnit = "(?:minutes?|mins?|hours?|hrs?|days?|working days?|business days?|minuten?|min\\.?|stunden?|std\\.?|werktage?n?|tage?n?)";
  const durationValue = `(?:\\d+(?:\\s*[–-]\\s*\\d+)?|one|two|three|zwei|drei|ein(?:em|en)?)\\s*${durationUnit}`;
  const sameDay = /\bsame[- ]day\s+(?:reply|response|answer|email|call|note)\b/i.test(raw)
    || /\b(?:reply|respond|answer|get back|come back)\b[^.;,]{0,40}\bsame[- ]day\b/i.test(raw)
    || /\b(?:reply|respond|answer)\s+(?:the\s+)?same\s+day\b/i.test(raw)
    || /\b(?:antwort|rückmeldung|antworten|melden uns|melden wir uns)\b[^.;,]{0,40}\b(?:am|noch am)\s+selben\s+tag\b/i.test(raw)
    || /\bgleichtägig(?:e|er|es|en)?\s+(?:antwort|rückmeldung)\b/i.test(raw);
  let reply = null;
  if (sameDay) {
    reply = {
      key: "reply",
      title: de ? "Antwort am selben Tag" : "Same-day reply",
      text: de ? "Wir antworten am selben Tag." : "We reply the same day.",
    };
  } else {
    const enDur = new RegExp(`\\b(?:reply|respond|answer|get back to you|come back to you|reply to you|respond to you|answer you)\\b[^.;,]{0,40}\\b(?:within|in|inside)\\s+(${durationValue})\\b`, "i").exec(raw);
    const enDurRev = new RegExp(`\\b(?:within|in)\\s+(${durationValue})\\b[^.;,]{0,30}\\b(?:reply|respond|answer|we get back)\\b`, "i").exec(raw);
    const deDur = new RegExp(`\\b(?:wir\\s+)?(?:melden uns|antworten|melden wir uns|rückmeldung|antwort)\\b[^.;,]{0,40}\\b(?:innerhalb(?: von)?|binnen|in)\\s+(${durationValue})\\b`, "i").exec(raw);
    const match = enDur || enDurRev || deDur;
    if (match) {
      const duration = hsClean(match[1]);
      reply = {
        key: "reply",
        title: de ? `Antwort in ${duration}` : `Reply within ${duration}`,
        text: de ? `Wir antworten innerhalb von ${duration}.` : `We reply within ${duration}.`,
      };
    }
  }
  if (reply) out.push(reply);
  return out.slice(0, 4);
}

function hsTrustBlock(briefInfo) {
  const signals = hsTrustSignals(briefInfo);
  if (signals.length < 2) return "";
  const de = briefInfo.lang === "de";
  const heading = de ? "Worauf können Sie sich verlassen?" : "What can you count on?";
  const items = signals.map((item) => `<div class="trust-item" data-trust="${item.key}"><dt>${hsEsc(item.title)}</dt><dd>${hsEsc(item.text)}</dd></div>`).join("");
  return `<div class="trust-block" data-block="trust"><h3>${hsEsc(heading)}</h3><dl class="trust-list">${items}</dl></div>`;
}

function hsContactBlock(briefInfo) {
  const de = briefInfo.lang === "de";
  const rows = [];
  const row = (key, label, value) => {
    rows.push(`<div class="contact-row" data-contact-row="${key}"><dt>${hsEsc(label)}</dt><dd>${value}</dd></div>`);
  };
  row("business", de ? "Betrieb" : "Business", hsEsc(briefInfo.name));
  if (briefInfo.address) {
    const route = hsRouteUrl(briefInfo.address);
    row("address", de ? "Adresse" : "Address", `<div class="location-block" data-location id="location"><p>${hsEsc(briefInfo.address)}</p><a class="route-link" href="${hsEsc(route)}" target="_blank" rel="noopener noreferrer">${de ? "Route öffnen" : "Open route"}</a></div>`);
  }
  if (briefInfo.email) {
    const label = de ? `E-Mail an ${briefInfo.email}` : `Email ${briefInfo.email}`;
    row("email", de ? "E-Mail" : "Email", `<a href="mailto:${hsEsc(briefInfo.email)}" aria-label="${hsEsc(label)}">${hsEsc(briefInfo.email)}</a>`);
  }
  if (briefInfo.phone) {
    const digits = briefInfo.phone.replace(/[^\d+]/g, "");
    const label = de ? `Anrufen: ${briefInfo.phone}` : `Call ${briefInfo.phone}`;
    row("phone", de ? "Telefon" : "Phone", `<a href="tel:${hsEsc(digits)}" aria-label="${hsEsc(label)}">${hsEsc(briefInfo.phone)}</a>`);
  }
  if (briefInfo.hours) {
    row("hours", de ? "Öffnungszeiten" : "Hours", `<span class="hours-line" data-hours-line>${hsEsc(briefInfo.hours)}</span>`);
  }
  if (!rows.length) return "";
  return `<dl class="contact-block" data-block="contact-details">${rows.join("")}</dl>`;
}

function hsMattersSection(briefInfo, offers, surface) {
  const lang = briefInfo.lang;
  const offerText = lang === "de" ? hsJoinList(offers, lang) : hsLowerFirst(hsJoinList(offers.map(hsLowerFirst), lang));
  const offerSentence = lang === "de" ? `Sie bekommen: ${hsEsc(offerText)}.` : `You get ${hsEsc(offerText)}.`;
  let hoursSentence;
  if (briefInfo.hours) hoursSentence = lang === "de" ? `Wir haben ${hsEsc(briefInfo.hours)} geöffnet.` : `We are open ${hsEsc(briefInfo.hours)}.`;
  else hoursSentence = lang === "de" ? `${hsAskLink(lang)} nach den Zeiten.` : `${hsAskLink(lang)} for the current hours.`;
  let placeSentence;
  if (briefInfo.address) placeSentence = lang === "de" ? `Sie finden uns unter ${hsEsc(briefInfo.address)}.` : `You can find us at ${hsEsc(briefInfo.address)}.`;
  else if (briefInfo.city) placeSentence = lang === "de" ? `Wir sind in ${hsEsc(briefInfo.city)}, und Sie können uns <a href="contact.html">nach der Adresse fragen</a>.` : `We are in ${hsEsc(briefInfo.city)}, and you can <a href="contact.html">ask us</a> for the exact address.`;
  else placeSentence = lang === "de" ? `${hsAskLink(lang)} nach der Adresse.` : `${hsAskLink(lang)} for the address.`;
  const items = [
    { title: lang === "de" ? "Was bekommen Sie?" : "What do you get?", text: offerSentence },
    { title: lang === "de" ? "Wann haben Sie geöffnet?" : "When are you open?", text: hoursSentence },
    { title: lang === "de" ? "Wo sind Sie?" : "Where are you?", text: placeSentence },
  ];
  const heading = lang === "de" ? "Was zählt für Sie?" : "What matters most?";
  const counts = Array.isArray(briefInfo.counts) && briefInfo.counts.length
    ? `<ul class="brief-counts" aria-label="${lang === "de" ? "Zahlen aus dem Auftrag" : "Key facts"}">${briefInfo.counts.map((item) => `<li>${hsEsc(item)}</li>`).join("")}</ul>`
    : "";
  const review = briefInfo.review
    ? `<figure class="brief-review" data-review><blockquote><p>“${hsEsc(briefInfo.review.text)}”</p></blockquote><figcaption>— ${hsEsc(briefInfo.review.name)}, ${hsEsc(briefInfo.review.source)}</figcaption></figure>`
    : "";
  const trust = hsTrustBlock(briefInfo);
  return `<section class="section shell matters-section surface-${surface}" data-block="matters"><h2>${hsEsc(heading)}</h2><div class="matters-grid">${items.map((item) => `<article class="matter"><h3>${hsEsc(item.title)}</h3><p>${item.text}</p></article>`).join("")}</div>${counts}${review}${trust}</section>`;
}

function hsComparisonSection(briefInfo, offers, numbers, surface) {
  if (!numbers.length) return "";
  const lang = briefInfo.lang;
  const chosen = numbers.slice(0, 2);
  const options = chosen.map((row, index) => ({ title: hsNumericTitle(row.text, index, lang), example: hsEsc(row.text), kind: row.kind }));
  if (options.length === 1) {
    const first = options[0];
    const otherOffer = offers.find((offer) => offer.toLowerCase() !== first.title.toLowerCase());
    const title = otherOffer ? hsCap(otherOffer) : (lang === "de" ? "Andere Anfrage" : "Another request");
    let ask;
    if (first.kind === "price") ask = lang === "de" ? `${hsAskLink(lang)} nach dem Preis.` : `${hsAskLink(lang)} for the price.`;
    else if (first.kind === "duration") ask = lang === "de" ? `${hsAskLink(lang)} nach der Dauer.` : `${hsAskLink(lang)} for the time.`;
    else ask = lang === "de" ? `${hsAskLink(lang)} nach der Größe.` : `${hsAskLink(lang)} for the size.`;
    options.push({ title, example: ask, kind: first.kind });
  }
  let heading;
  if (options.some((option) => option.kind === "price")) heading = lang === "de" ? "Was zahlen Sie?" : "What do you pay?";
  else if (options.some((option) => option.kind === "duration")) heading = lang === "de" ? "Wie lange dauert es?" : "How long does it take?";
  else heading = lang === "de" ? "Wie groß ist es?" : "How big is it?";
  const assumption = lang === "de"
    ? "Annahme: Der genannte Preis, die Zeit oder die Größe gilt für eine normale Bestellung. Fragen Sie uns zur Bestätigung."
    : "Assumption: the listed price, time or size is for a normal order. Ask us to confirm yours.";
  const labels = lang === "de" ? ["Wahl A", "Wahl B"] : ["Choice A", "Choice B"];
  return `<section class="section shell compare-section surface-${surface}" data-block="compare"><h2>${hsEsc(heading)}</h2><div class="compare-grid">${options.map((option, index) => `<article class="compare-option"><p class="compare-label">${hsEsc(labels[index])}</p><p class="compare-example">${option.example}</p></article>`).join("")}</div><p class="assumption">${assumption}</p></section>`;
}

function hsFaqItems(briefInfo, offers, numbers, facts) {
  const lang = briefInfo.lang;
  const type = hsBriefType(briefInfo);
  const prices = facts.filter((fact) => fact.kind === "price");
  const doNots = facts.filter((fact) => fact.kind === "do_not").map((fact) => hsCap(hsClean(fact.text).replace(/[.!?]+$/, "")));
  const items = [];
  const offerText = lang === "de" ? hsJoinList(offers, lang) : hsLowerFirst(hsJoinList(offers.map(hsLowerFirst), lang));
  items.push({
    q: lang === "de" ? "Was bieten Sie an?" : "What do you offer?",
    a: lang === "de" ? `Wir bieten an: ${hsEsc(offerText)}.` : `We offer ${hsEsc(offerText)}.`,
  });
  if (prices.length) {
    const priceText = hsJoinList(prices.map((fact) => fact.text), lang);
    items.push({
      q: lang === "de" ? "Was kostet es?" : "How much does it cost?",
      a: lang === "de" ? `Die Preise sind ${hsEsc(priceText)}.` : `The price${prices.length > 1 ? "s are" : " is"} ${hsEsc(priceText)}.`,
    });
  } else {
    items.push({
      q: lang === "de" ? "Was kostet es?" : "How much does it cost?",
      a: lang === "de" ? `Wir nennen hier keinen Preis. ${hsAskLink(lang)} danach.` : `We do not list a price here. ${hsAskLink(lang)} about it.`,
    });
  }
  if (briefInfo.hours) {
    items.push({
      q: lang === "de" ? "Wann haben Sie geöffnet?" : "When are you open?",
      a: lang === "de" ? `Wir haben ${hsEsc(briefInfo.hours)} geöffnet.` : `We are open ${hsEsc(briefInfo.hours)}.`,
    });
  } else {
    items.push({
      q: lang === "de" ? "Wann haben Sie geöffnet?" : "When are you open?",
      a: lang === "de" ? `Wir nennen hier keine Öffnungszeiten. ${hsAskLink(lang)} danach.` : `We do not list opening hours here. ${hsAskLink(lang)} about them.`,
    });
  }
  if (briefInfo.address) {
    items.push({
      q: lang === "de" ? "Wo finde ich Sie?" : "Where can I find you?",
      a: lang === "de" ? `Sie finden uns unter ${hsEsc(briefInfo.address)}.` : `You can find us at ${hsEsc(briefInfo.address)}.`,
    });
  } else if (briefInfo.city) {
    items.push({
      q: lang === "de" ? "Wo finde ich Sie?" : "Where can I find you?",
      a: lang === "de" ? `Wir sind in ${hsEsc(briefInfo.city)}. ${hsAskLink(lang)} nach der genauen Adresse.` : `We are in ${hsEsc(briefInfo.city)}. ${hsAskLink(lang)} for the exact address.`,
    });
  } else {
    items.push({
      q: lang === "de" ? "Wo finde ich Sie?" : "Where can I find you?",
      a: lang === "de" ? `Wir nennen hier keine Adresse. ${hsAskLink(lang)} nach dem Ort.` : `We do not list an address here. ${hsAskLink(lang)} for the location.`,
    });
  }
  if (doNots.length) {
    let q;
    const joinedDoNot = doNots.join(lang === "de" ? " und " : " and ");
    if (/walk|spontan|drop/i.test(joinedDoNot)) q = lang === "de" ? "Kann ich einfach vorbeikommen?" : "Can I just come by?";
    else if (/book|reserv|buch|termin/i.test(joinedDoNot)) q = lang === "de" ? "Kann ich vorausplanen?" : "Can I plan ahead?";
    else if (/online|shop|order|bestell/i.test(joinedDoNot)) q = lang === "de" ? "Kann ich von zu Hause fragen?" : "Can I ask from home?";
    else q = lang === "de" ? "Was sollte ich zuerst wissen?" : "What should I know first?";
    items.push({
      q,
      a: lang === "de" ? `Bitte beachten: ${hsEsc(joinedDoNot)}. ${hsAskLink(lang)} zuerst.` : `Please note: ${hsEsc(joinedDoNot)}. ${hsAskLink(lang)} first.`,
    });
  } else if (type === "bakery" || type === "cafe" || type === "restaurant") {
    if (briefInfo.preorders) {
      items.push({
        q: lang === "de" ? "Kann ich vorbestellen?" : "Can I order ahead?",
        a: lang === "de" ? "Ja. Vorbestellungen sind willkommen." : "Yes. Pre-orders are welcome.",
      });
    } else {
      items.push({
        q: lang === "de" ? "Kann ich vorbestellen?" : "Can I order ahead?",
        a: lang === "de" ? `Wir nennen keine Vorbestellungen. ${hsAskLink(lang)}, wenn Sie etwas für später brauchen.` : `We do not list pre-orders here. ${hsAskLink(lang)} if you need it for later.`,
      });
    }
  } else if (type === "gym") {
    items.push({
      q: lang === "de" ? "Kann ich ohne langen Vertrag starten?" : "Can I start without a long contract?",
      a: lang === "de" ? `Wir nennen keine Vertragsbedingungen. ${hsAskLink(lang)}, was zu Ihnen passt.` : `We do not list contract terms here. ${hsAskLink(lang)} what fits you.`,
    });
  } else {
    items.push({
      q: lang === "de" ? "Kann ich einfach vorbeikommen?" : "Can I just come by?",
      a: lang === "de" ? `Wir nennen keine offenen Zeiten für Besuche. ${hsAskLink(lang)} vor Ihrem Besuch.` : `We do not list open hours for visits here. ${hsAskLink(lang)} before you come.`,
    });
  }
  if (briefInfo.phone || briefInfo.email) {
    const contactParts = [];
    if (briefInfo.phone) {
      contactParts.push(lang === "de" ? `Rufen Sie <a href="tel:${hsEsc(briefInfo.phone.replace(/[^\d+]/g, ""))}" aria-label="Anrufen: ${hsEsc(briefInfo.phone)}">${hsEsc(briefInfo.phone)}</a> an.` : `Call <a href="tel:${hsEsc(briefInfo.phone.replace(/[^\d+]/g, ""))}" aria-label="Call ${hsEsc(briefInfo.phone)}">${hsEsc(briefInfo.phone)}</a>.`);
    }
    if (briefInfo.email) {
      contactParts.push(lang === "de" ? `Schreiben Sie an <a href="mailto:${hsEsc(briefInfo.email)}" aria-label="E-Mail an ${hsEsc(briefInfo.email)}">${hsEsc(briefInfo.email)}</a>.` : `Email <a href="mailto:${hsEsc(briefInfo.email)}" aria-label="Email ${hsEsc(briefInfo.email)}">${hsEsc(briefInfo.email)}</a>.`);
    }
    items.push({
      q: lang === "de" ? "Wie erreiche ich Sie?" : "How can I reach you?",
      a: contactParts.join(" "),
    });
  } else {
    items.push({
      q: lang === "de" ? "Wie erreiche ich Sie?" : "How can I reach you?",
      a: lang === "de" ? `Wir nennen hier keine Telefonnummer und keine E-Mail. ${hsAskLink(lang)} über die Kontaktseite.` : `We do not list a phone number or email here. ${hsAskLink(lang)} through the contact page.`,
    });
  }
  let extra;
  if (type === "bakery") extra = { q: lang === "de" ? "Ist das Brot heute gebacken?" : "Is the bread baked today?", a: lang === "de" ? `Wir nennen keine Backzeiten. ${hsAskLink(lang)}, was heute fertig ist.` : `We do not list baking times here. ${hsAskLink(lang)} what is ready today.` };
  else if (type === "cafe") extra = { q: lang === "de" ? "Kann ich drinnen sitzen?" : "Can I sit inside?", a: lang === "de" ? `Wir nennen keine Sitzplätze. ${hsAskLink(lang)}, ob Sie drinnen sitzen können.` : `We do not list seating here. ${hsAskLink(lang)} if you can sit inside.` };
  else if (type === "restaurant") extra = { q: lang === "de" ? "Bekomme ich einen Tisch für eine Gruppe?" : "Can I get a table for a group?", a: lang === "de" ? `Wir nennen keine Gruppentische. ${hsAskLink(lang)}, was möglich ist.` : `We do not list group tables here. ${hsAskLink(lang)} what is possible.` };
  else if (type === "law") extra = { q: lang === "de" ? "Was soll ich mitbringen?" : "What should I bring?", a: lang === "de" ? `Wir nennen keine Unterlagen. ${hsAskLink(lang)}, was Sie mitbringen sollen.` : `We do not list the papers you need here. ${hsAskLink(lang)} what to bring.` };
  else if (type === "gym") extra = { q: lang === "de" ? "Muss ich schon fit sein?" : "Do I need to be fit already?", a: lang === "de" ? `Wir nennen keine Stufen. ${hsAskLink(lang)}, was zu Ihnen passt.` : `We do not list class levels here. ${hsAskLink(lang)} what level fits you.` };
  else if (type === "salon") extra = { q: lang === "de" ? "Was soll ich wissen?" : "What should I know?", a: lang === "de" ? `Wir nennen keine weiteren Hinweise. ${hsAskLink(lang)}, was Sie wissen müssen.` : `We do not list more details here. ${hsAskLink(lang)} what you need to know.` };
  else extra = { q: lang === "de" ? "Passt mein Fall zu Ihnen?" : "Can you handle my case?", a: lang === "de" ? `Wir nennen nicht jeden Fall. ${hsAskLink(lang)} zu Ihrem Anliegen.` : `We do not list every case here. ${hsAskLink(lang)} about your request.` };
  items.push(extra);
  return items;
}

function hsFaqSection(briefInfo, offers, numbers, facts, surface) {
  const lang = briefInfo.lang;
  const items = hsFaqItems(briefInfo, offers, numbers, facts);
  const heading = lang === "de" ? "Was möchten Sie wissen?" : "What do you want to know?";
  return `<section class="section shell faq-section surface-${surface}" data-block="faq"><h2>${hsEsc(heading)}</h2><div class="faq-list">${items.map((item) => `<article class="faq-item"><h3>${hsEsc(item.q)}</h3><p>${item.a}</p></article>`).join("")}</div></section>`;
}

function hsCustomerRoutes(briefInfo, offers) {
  const lang = briefInfo.lang;
  const routes = [];
  const add = (value) => {
    const text = hsClean(value);
    if (!text || /\d/.test(text)) return;
    if (!routes.some((route) => route.toLowerCase() === text.toLowerCase())) routes.push(hsCap(text));
  };
  for (const offer of offers) {
    for (const part of offer.split(/\s+(?:and|und|&)\s+/i)) add(part);
  }
  if (routes.length < 2 && briefInfo.preorders) {
    return lang === "de" ? ["Vor Ort kaufen", "Vorbestellung"] : ["Buy in store", "Pre-order"];
  }
  return routes.length >= 2 ? routes.slice(0, 2) : [];
}

function hsFormField(id, label, type = "text", required = false) {
  return `<div class="field"><label for="${id}">${hsEsc(label)}</label><input id="${id}" name="${id.split("-").pop() === "name" ? "name" : id.includes("contact") ? "contact" : "extra"}" type="${type}" autocomplete="${type === "text" && /name$/.test(id) ? "name" : "off"}"${required ? " required" : ""}></div>`;
}

function hsContactSection(briefInfo, copy, offers, surface, withCtaInline) {
  const lang = briefInfo.lang;
  const routes = hsCustomerRoutes(briefInfo, offers);
  const heading = lang === "de" ? "Wie können wir helfen?" : "How can we help?";
  const intro = lang === "de" ? "Wählen Sie den passenden Weg. Wir zeigen nur die Felder dafür." : "Pick the path that fits you. We show only the fields for it.";
  const singleIntro = lang === "de" ? "Schreiben Sie uns kurz, worum es geht." : "Tell us briefly what you need.";
  const contactBlock = hsContactBlock(briefInfo);
  const details = [`<p class="contact-intro">${hsEsc(routes.length === 2 ? intro : singleIntro)}</p>`];
  if (briefInfo.hoursRows?.length) {
    details.push(`<div class="hours-block" data-hours><p class="eyebrow">${hsEsc(copy.hours)}</p>${hoursTableHtml(briefInfo.hoursRows, lang, { caption: `${copy.hours} ${briefInfo.hours}` })}<p class="hours-note">${lang === "de" ? "Das sind die Zeiten, die wir kennen." : "These are the times we know."}</p></div>`);
  } else if (briefInfo.hours) {
    details.push(`<p><strong>${hsEsc(copy.hours)}</strong> ${hsEsc(briefInfo.hours)}</p>`);
  }
  const hasEmail = Boolean(briefInfo.email);
  const action = hasEmail
    ? ` action="mailto:${hsEsc(briefInfo.email)}" method="post" enctype="text/plain"`
    : ` action="contact.html" method="get"`;
  const buttonText = hasEmail ? (lang === "de" ? "Nachricht senden" : "Send message") : (lang === "de" ? "Zur Kontaktseite" : "Open contact page");
  const note = hasEmail
    ? (lang === "de" ? "Damit öffnet sich Ihr E-Mail-Programm." : "This opens your email app.")
    : (lang === "de" ? "Damit öffnet sich die Kontaktseite." : "This opens the contact page.");
  let formBody = "";
  if (routes.length === 2) {
    const labelA = lang === "de" ? "Wunschzeit (optional)" : "Preferred time (optional)";
    const labelB = lang === "de" ? "Ihre Nachricht (optional)" : "Your note (optional)";
    const nameLabel = lang === "de" ? "Ihr Name" : "Your name";
    const contactLabel = lang === "de" ? "E-Mail oder Telefon" : "Email or phone";
    const routeQuestion = lang === "de" ? "Was brauchen Sie?" : "What do you need?";
    formBody = `<fieldset class="route-choice"><legend>${hsEsc(routeQuestion)}</legend>${routes.map((route, index) => `<label class="route-option"><input type="radio" name="route" value="route-${index === 0 ? "a" : "b"}"${index === 0 ? " checked" : ""}> ${hsEsc(route)}</label>`).join("")}</fieldset>
<div class="route-fields" data-route="route-a">${hsFormField("route-a-name", nameLabel, "text", true)}${hsFormField("route-a-contact", contactLabel, "text", true)}${hsFormField("route-a-extra", labelA)}</div>
<div class="route-fields" data-route="route-b" hidden>${hsFormField("route-b-name", nameLabel, "text", true)}${hsFormField("route-b-contact", contactLabel, "text", true)}${hsFormField("route-b-extra", labelB)}</div>`;
  } else {
    const nameLabel = lang === "de" ? "Ihr Name" : "Your name";
    const contactLabel = lang === "de" ? "E-Mail oder Telefon" : "Email or phone";
    const messageLabel = lang === "de" ? "Ihre Nachricht (optional)" : "Your message (optional)";
    formBody = `<div class="route-fields" data-route="only">${hsFormField("route-only-name", nameLabel, "text", true)}${hsFormField("route-only-contact", contactLabel, "text", true)}${hsFormField("route-only-extra", messageLabel)}</div>`;
  }
  const form = `<form class="contact-form" data-route-form${action}>
${formBody}
<button class="form-submit" type="submit">${hsEsc(buttonText)}</button>
<p class="form-note">${hsEsc(note)}</p>
</form>`;
  const cta = withCtaInline ? hsCtaBlock(briefInfo, copy) : "";
  return `<section class="section shell contact-section surface-${surface}" data-block="contact"><h2>${hsEsc(heading)}</h2>${contactBlock}<div class="contact-grid"><div class="contact-details">${details.join("")}</div>${form}</div>${cta}</section>`;
}

function hsCtaBox(briefInfo, copy) {
  const heading = briefInfo.lang === "de" ? "Bereit für den nächsten Schritt?" : "Ready for the next step?";
  const text = briefInfo.lang === "de"
    ? "Schreiben Sie uns oder rufen Sie an. Wir melden uns mit einer klaren Antwort."
    : "Send a message or call. We reply with a clear answer.";
  return `<div class="cta-box"><p class="eyebrow">${hsEsc(copy.nav.contact)}</p><h2>${hsEsc(heading)}</h2><p class="section-lede">${hsEsc(text)}</p><a class="button" href="contact.html">${hsEsc(copy.nav.contact)}</a></div>`;
}

function hsCtaBlock(briefInfo, copy) {
  return `<div class="cta-block" data-block="cta">${hsCtaBox(briefInfo, copy)}</div>`;
}

function hsCtaSection(briefInfo, copy) {
  return `<section class="section shell cta-section surface-a" data-block="cta">${hsCtaBox(briefInfo, copy)}</section>`;
}

export function buildHomePage({ briefInfo, copy, style, aiCopy = null, design = null, image = null }) {
  const look = design || { layout: "side", order: ["offer", "about", "contact"] };
  const offers = hsCleanOffers(briefInfo);
  const numbers = hsBriefNumbers(briefInfo);
  const facts = extractFacts(briefInfo.brief);
  const lede = hsHeroLede(briefInfo, offers, numbers);
  const hasCompare = numbers.length > 0;
  const blocks = [];
  blocks.push(hsHeroHtml(briefInfo, copy, style, aiCopy, look, image, lede, offers));
  if (hasCompare) {
    blocks.push(hsProblemSection(briefInfo, "b"));
    blocks.push(hsMattersSection(briefInfo, offers, "a"));
    blocks.push(hsComparisonSection(briefInfo, offers, numbers, "b"));
    blocks.push(hsFaqSection(briefInfo, offers, numbers, facts, "a"));
    blocks.push(hsContactSection(briefInfo, copy, offers, "b", false));
    blocks.push(hsCtaSection(briefInfo, copy));
  } else {
    blocks.push(hsProblemSection(briefInfo, "b"));
    blocks.push(hsMattersSection(briefInfo, offers, "a"));
    blocks.push(hsFaqSection(briefInfo, offers, numbers, facts, "b"));
    blocks.push(hsContactSection(briefInfo, copy, offers, "a", true));
  }
  return blocks.join("\n");
}
