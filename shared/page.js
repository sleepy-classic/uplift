// Uplift — the generated customer page. One HTML file, inline CSS and a small
// inline script. No external fonts, styles or scripts. All content comes from
// the customer's page; the structure and design come from Uplift.

import { DESIGN_SYSTEM_CSS } from "./design-system.js";
import { normalizeHeadingsHtml, normalizeImagesHtml } from "./template-fixes.js";
import { normalizeAnswers } from "./answers.js";
import { featuresFromPage } from "./features.js";
import { localBusinessJsonLd } from "./schema.js";
import { shareMetaTags, shareMetaUrl } from "./meta.js";
import { UPLIFT_VERSION } from "./version.js";

const P = {
  en: {
    about: "About", offers: "What we offer", prices: "Prices", details: "Hours & directions",
    photos: "Photos", find: "Find us", contact: "Contact", quote: "A word from us",
    see: "See what we offer", call: "Call", email: "Email", directions: "Find us",
    from: "From the original page", address: "Address", hours: "Opening hours",
    pricesLabel: "Prices", legal: "Legal", original: "Original page", style: "Style", accessibility: "Accessibility",
    nav: "Sections", skip: "Skip to content", send: "Send", menu: "See the menu", navToggle: "Menu",
    phone: "Phone", mail: "Email", footer: "All words, links and pictures come from the original page.",
    built: "Rebuilt with Uplift", close: "Close", noAddress: "Address on the original page",
    quoteNote: "From the page, in the owner's words.", glass: "Glass", brand: "Brand",
    aurora: "Aurora", neon: "Neon", space: "Space", solar: "Solar", chrome: "Chrome", hologram: "Hologram",
    liquidaurora: "Liquid Aurora", prism: "Prism", neonliquid: "Neon Liquid", obsidian: "Obsidian Gold", velvet: "Velvet Noir", linen: "Warm Linen",
    faq: "Questions people ask", reviews: "What people say", news: "Latest from us",
    shop: "Shop", book: "Book a time", bookLine: "Choose a time that suits you. We confirm by phone or email.",
    addToCart: "Add to cart", cart: "Cart", cartItems: "items", cartTotal: "Total", cartClear: "Clear", cartCheckout: "Checkout",
    play: "Play", playerNote: "This page has no audio or video file to play yet.", prevPhoto: "Previous picture", nextPhoto: "Next picture",
    settings: "Display settings", larger: "Larger text", contrast: "High contrast",
    searchOffers: "Search offers", all: "All", offersTab: "Offers", hoursTab: "Hours", visitTab: "Visit",
    faqWhere: "Where are you?", faqWhen: "When are you open?", faqContact: "How do I reach you?",
    faqBook: "Do I need to book?", faqOffer: "What do you offer?",
    faqWhereFallback: "The address is on the original page. Call or write and we will send directions.",
    faqWhenFallback: "The opening hours are on the original page. Call before you visit.",
    faqContactFallback: "Use the contact form on this page and we will reply.",
    faqBookYes: "You can book from this page. Choose a time and we will confirm.",
    faqBookNo: "Call or write to ask about availability.",
    faqNote: "Some answers are a starting point from the business type. Check them before you publish.",
    typeLine: "A {type} with a clear, friendly page. The details below come from the original page; anything we could not read is marked as a starting point.",
    askPrice: "Ask for the price", thanks: "Thank you. We will reply soon.",
    next: "What happens next",
    nextCall: "You call {phone}.",
    nextEmail: "You write to {email}.",
    nextForm: "You send the form.",
    nextContact: "You use the contact details on this page.",
    nextNeed: "We talk about what you need.",
    nextPrice: "You ask about the price.",
    nextTime: "You choose a time.",
    nextVisit: "You visit us: {address}.",
    nextHours: "You come by during the opening hours.",
    nextAgree: "We agree on the next step.",
  },
  de: {
    about: "Über uns", offers: "Unser Angebot", prices: "Preise", details: "Öffnungszeiten & Anfahrt",
    photos: "Bilder", find: "So finden Sie uns", contact: "Kontakt", quote: "Ein Wort von uns",
    see: "Das Angebot ansehen", call: "Anrufen", email: "E-Mail", directions: "Route",
    from: "Von der ursprünglichen Seite", address: "Adresse", hours: "Öffnungszeiten",
    pricesLabel: "Preise", legal: "Rechtliches", original: "Originalseite", style: "Stil", accessibility: "Barrierefreiheit",
    nav: "Bereiche", skip: "Zum Inhalt springen", send: "Senden", menu: "Zur Speisekarte", navToggle: "Menü",
    phone: "Telefon", mail: "E-Mail", footer: "Alle Texte, Links und Bilder stammen von der ursprünglichen Seite.",
    built: "Mit Uplift neu gebaut", close: "Schließen", noAddress: "Adresse auf der Originalseite",
    quoteNote: "Von der Seite, in den Worten des Inhabers.", glass: "Glas", brand: "Marke",
    aurora: "Polarlicht", neon: "Neon", space: "Weltraum", solar: "Sonne", chrome: "Chrom", hologram: "Hologramm",
    liquidaurora: "Liquid Aurora", prism: "Prisma", neonliquid: "Neon flüssig", obsidian: "Obsidian-Gold", velvet: "Velvet Noir", linen: "Warmer Leinen",
    faq: "Fragen, die oft kommen", reviews: "Das sagen andere", news: "Neues von uns",
    shop: "Shop", book: "Termin buchen", bookLine: "Wählen Sie eine Zeit, die passt. Wir bestätigen per Telefon oder E-Mail.",
    addToCart: "In den Warenkorb", cart: "Warenkorb", cartItems: "Artikel", cartTotal: "Summe", cartClear: "Leeren", cartCheckout: "Zur Kasse",
    play: "Abspielen", playerNote: "Diese Seite hat noch keine Audio- oder Videodatei zum Abspielen.", prevPhoto: "Vorheriges Bild", nextPhoto: "Nächstes Bild",
    settings: "Anzeige", larger: "Größere Schrift", contrast: "Hoher Kontrast",
    searchOffers: "Angebote suchen", all: "Alle", offersTab: "Angebot", hoursTab: "Zeiten", visitTab: "Besuch",
    faqWhere: "Wo sind Sie?", faqWhen: "Wann haben Sie offen?", faqContact: "Wie erreiche ich Sie?",
    faqBook: "Muss ich buchen?", faqOffer: "Was bieten Sie an?",
    faqWhereFallback: "Die Adresse steht auf der Originalseite. Rufen Sie an oder schreiben Sie, wir senden die Route.",
    faqWhenFallback: "Die Öffnungszeiten stehen auf der Originalseite. Rufen Sie vor Ihrem Besuch an.",
    faqContactFallback: "Nutzen Sie das Kontaktformular auf dieser Seite, wir antworten.",
    faqBookYes: "Sie können auf dieser Seite buchen. Wählen Sie eine Zeit, wir bestätigen.",
    faqBookNo: "Rufen Sie an oder schreiben Sie, um einen Termin zu fragen.",
    faqNote: "Einige Antworten sind ein Ausgangspunkt aus der Branche. Prüfen Sie sie vor dem Veröffentlichen.",
    typeLine: "Eine {type} mit einer klaren, freundlichen Seite. Die Angaben unten stammen von der Originalseite; was wir nicht lesen konnten, ist als Ausgangspunkt markiert.",
    askPrice: "Preis auf Anfrage", thanks: "Danke. Wir antworten bald.",
    next: "Wie es weitergeht",
    nextCall: "Sie rufen {phone} an.",
    nextEmail: "Sie schreiben an {email}.",
    nextForm: "Sie senden das Formular.",
    nextContact: "Sie nutzen die Kontaktdaten auf dieser Seite.",
    nextNeed: "Wir sprechen über Ihr Anliegen.",
    nextPrice: "Sie fragen nach dem Preis.",
    nextTime: "Sie wählen einen Termin.",
    nextVisit: "Sie besuchen uns: {address}.",
    nextHours: "Sie kommen während der Öffnungszeiten vorbei.",
    nextAgree: "Wir stimmen den nächsten Schritt ab.",
  },
  es: {
    accessibility: "Accesibilidad",
    call: "Llamar",
    next: "Qué pasa después",
    nextCall: "Usted llama al {phone}.",
    nextEmail: "Usted escribe a {email}.",
    nextForm: "Usted envía el formulario.",
    nextContact: "Usted usa los datos de contacto de esta página.",
    nextNeed: "Hablamos de lo que necesita.",
    nextPrice: "Usted pregunta por el precio.",
    nextTime: "Usted elige una hora.",
    nextVisit: "Usted nos visita: {address}.",
    nextHours: "Usted viene durante el horario de apertura.",
    nextAgree: "Acordamos el siguiente paso.",
  },
  fr: {
    accessibility: "Accessibilité",
    call: "Appeler",
    next: "Ce qui se passe ensuite",
    nextCall: "Vous appelez le {phone}.",
    nextEmail: "Vous écrivez à {email}.",
    nextForm: "Vous envoyez le formulaire.",
    nextContact: "Vous utilisez les coordonnées de cette page.",
    nextNeed: "Nous parlons de ce dont vous avez besoin.",
    nextPrice: "Vous demandez le prix.",
    nextTime: "Vous choisissez un horaire.",
    nextVisit: "Vous nous rendez visite : {address}.",
    nextHours: "Vous passez pendant les heures d'ouverture.",
    nextAgree: "Nous convenons de la prochaine étape.",
  },
  tr: {
    accessibility: "Erişilebilirlik",
    call: "Ara",
    next: "Sonrasında ne olur",
    nextCall: "{phone} numarasını ararsınız.",
    nextEmail: "{email} adresine yazarsınız.",
    nextForm: "Formu gönderirsiniz.",
    nextContact: "Bu sayfadaki iletişim bilgilerini kullanırsınız.",
    nextNeed: "Ne ihtiyacınız olduğunu konuşuruz.",
    nextPrice: "Fiyatı sorarsınız.",
    nextTime: "Bir zaman seçersiniz.",
    nextVisit: "Bizi ziyaret edin: {address}.",
    nextHours: "Açılış saatlerinde uğrarsınız.",
    nextAgree: "Sonraki adımı birlikte belirleriz.",
  },
};

const STYLE_NAMES = ["brand", "aurora", "neon", "space", "solar", "chrome", "hologram", "liquidaurora", "prism", "neonliquid", "obsidian", "velvet", "linen"];

function pStrings(lang) {
  const code = String(lang || "en").slice(0, 2).toLowerCase();
  if (code === "en") return P.en;
  return { ...P.en, ...(P[code] || {}) };
}

function pEscape(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function pClean(value) {
  return String(value ?? "").replace(/[\u00a0\s]+/g, " ").trim();
}

function pUnique(values) {
  const seen = new Set();
  return values.filter((value) => {
    const key = pClean(value).toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function pHost(page) {
  return pClean(page.host || page.siteName || "");
}

function pBrand(page) {
  const raw = pClean(page.siteName || page.title || page.host || "Website");
  const first = raw.split(/\s+[—–|·]\s+|\s+-\s+/)[0].trim();
  if (first.length >= 3 && first.length <= 48) return first;
  return raw.length > 48 ? `${raw.slice(0, 47).trim()}…` : raw;
}

function pInitial(name) {
  return pClean(name).slice(0, 1).toUpperCase() || "U";
}

function pFitTitle(value, page) {
  let title = pClean(value);
  if (!title) title = pClean(page.h1 || page.siteName || page.host);
  if (!title) title = "Website";
  if (title.length < 15 && page.siteName && !title.toLowerCase().includes(page.siteName.toLowerCase())) title += ` — ${page.siteName}`;
  if (title.length < 15 && page.host) title += ` — ${page.host}`;
  if (title.length < 15) title += " — Website";
  if (title.length > 60) {
    const cut = title.slice(0, 60);
    const space = cut.lastIndexOf(" ");
    title = (space > 30 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—]+$/, "");
  }
  return title;
}

function pFitDescription(value, page, s) {
  let text = pClean(value);
  if (!text) text = pClean(page.description || page.paragraphs?.[0] || page.h1);
  if (text.length < 50) text = pClean(`${text} ${s.footer}`);
  if (text.length > 160) {
    const cut = text.slice(0, 157);
    const space = cut.lastIndexOf(" ");
    text = `${(space > 90 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—]+$/, "")}…`;
  }
  return text;
}

function pAddress(paras) {
  const street = /(?:[A-ZÄÖÜ][\p{L}.'’\- ]{1,32}(?:straße|strasse|str\.|weg|platz|gasse|ring|allee|ufer)\s*\d+[a-z]?(?:\s*,\s*\d{5}\s+[\p{L}\- ]+)?)/u;
  const postal = /(?:[A-ZÄÖÜ][\p{L}.'’\- ]{1,24}\s+\d{1,4}[a-z]?\s*,\s*\d{5}\s+[\p{L}\- ]+)/u;
  const city = /^([\p{L}.'’\- ]{2,30}),\s*([\p{L}.'’\- ]{2,32}\s+\d{1,4}[a-z]?)(?:\s*[·|].*)?$/u;
  const postcode = /\b[A-Z]{1,2}\d{1,2}[A-Z]?\s?\d[A-Z]{2}\b/;
  const streetWord = /\b(?:street|st\.|road|rd\.?|avenue|ave\.?|lane|drive|way|place|high street|broadway|square|close|court|terrace)\b/i;
  for (const text of paras) {
    const value = pClean(text);
    const match = value.match(street) || value.match(postal) || value.match(city);
    if (match) return pClean(match[0]);
    if (value.length <= 140 && postcode.test(value) && streetWord.test(value)) return value;
  }
  return "";
}

const DAY = "(?:mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)";
const DAY_LINE = new RegExp(`^${DAY}(?:\\s*(?:bis|–|-|to)\\s*${DAY})?$`, "i");
const TIME_ONLY = /^\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?\s*(?:-|–|bis|to)\s*\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?$/i;
const CLOSED_ONLY = /^(?:geschlossen|closed)$/i;
const DAY_TIME = new RegExp(`^${DAY}(?:\\s*(?:bis|–|-|to)\\s*${DAY})?\\s*[:：]?\\s*\\d{1,2}(?:[:.]\\d{2})?\\s*(?:am|pm)?\\s*(?:-|–|bis|to)\\s*\\d{1,2}(?:[:.]\\d{2})?\\s*(?:am|pm)?$`, "i");
const HOURS_WORD = /\b(?:open|opening|geöffnet|geoeffnet|täglich|taeglich|daily|every day|mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\b/i;
const HOURS_TIME = /\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm|uhr|h)?\s*(?:-|–|to|bis|from|ab)\s*\d{1,2}|\d{1,2}\s*(?:am|pm|uhr)|\bclosed\b|\bgeschlossen\b/i;

function pIsTimeLine(text) {
  return TIME_ONLY.test(pClean(text)) || CLOSED_ONLY.test(pClean(text));
}

function pIsDetailText(text) {
  const value = pClean(text);
  return pIsPrice(value) || DAY_LINE.test(value) || pIsTimeLine(value);
}

function pHours(paras) {
  const lines = [];
  for (let i = 0; i < paras.length; i += 1) {
    const text = pClean(paras[i]).replace(/[:：]\s*$/, "");
    if (DAY_TIME.test(text)) {
      lines.push(text);
    } else if (DAY_LINE.test(text)) {
      const next = pClean(paras[i + 1] || "");
      if (next && pIsTimeLine(next)) {
        lines.push(`${text} ${next}`);
        i += 1;
      } else if (/bis|–|-|to/i.test(text)) lines.push(text);
    } else if (TIME_ONLY.test(text)) lines.push(text);
    else if (text.length <= 120 && HOURS_WORD.test(text) && HOURS_TIME.test(text)) lines.push(text);
  }
  return pUnique(lines);
}

function pIsPrice(text) {
  return /(?:€|\bEUR\b|\d+[.,]\d{2}\s*(?:€|EUR))/i.test(text);
}

function pLinkText(link) {
  const href = String(link.href || "");
  if (/^tel:/i.test(href)) return "☎";
  if (/^mailto:/i.test(href)) return "✉";
  return "→";
}

function pAbsolute(href) {
  return String(href || "").replace(/^https?:\/\/www\./i, "https://");
}

function pImageDims(image) {
  const width = Math.round(Number(image?.width) || 0);
  const height = Math.round(Number(image?.height) || 0);
  if (!(width > 0 && height > 0)) return null;
  return {
    width: Math.max(1, Math.min(12000, width)),
    height: Math.max(1, Math.min(12000, height)),
  };
}

function pImageIsLogo(image) {
  const text = `${image?.src || ""} ${image?.alt || ""} ${image?.name || ""} ${image?.className || ""} ${image?.id || ""}`.toLowerCase();
  return /\b(logo|logotype|icon|favicon|sprite|avatar|badge|monogram|wappen|marke)\b/.test(text);
}

function pImageIsTransparentPng(image) {
  const text = `${image?.src || ""} ${image?.alt || ""} ${image?.name || ""}`.toLowerCase();
  return /\.png(?:[?#\s]|$)/i.test(text) && /transparent|alpha|png-?logo|sticker|badge/.test(text);
}

function pImageIsSvg(image) {
  return /\.svg(?:[?#\s]|$)/i.test(String(image?.src || ""));
}

function pImageWidth(image) {
  const width = Number(image?.width) || 0;
  if (width) return width;
  const largest = (Array.isArray(image?.srcset) ? image.srcset : [])
    .map((part) => Number(String(part.descriptor || "").match(/^(\d+)w$/)?.[1]) || 0)
    .sort((a, b) => b - a)[0] || 0;
  return largest;
}

/** Pick a real content picture for the hero, never a logo or a tiny image. */
export function chooseHeroImage(images = [], ogImage = null, logo = null) {
  const all = [ogImage, ...images].filter(Boolean);
  const seen = new Set();
  const candidates = [];
  for (const image of all) {
    if (!image.src || seen.has(image.src)) continue;
    seen.add(image.src);
    if (logo?.src && image.src === logo.src) continue;
    if (pImageIsLogo(image) || pImageIsSvg(image) || pImageIsTransparentPng(image)) continue;
    candidates.push(image);
  }
  if (!candidates.length) return null;
  const explicitWidths = candidates.map(pImageWidth).filter((width) => width > 0);
  const requireLarge = explicitWidths.length > 0;
  const large = candidates.filter((image) => {
    const width = pImageWidth(image);
    // An og:image without dimensions is the owner's explicit choice; trust it.
    if (image === ogImage && !width) return true;
    return width ? width >= 600 : !requireLarge;
  });
  if (!large.length) return null;
  // og:image wins when it is a valid content image. Otherwise the largest
  // declared content image wins, with the source order as the calm tie-breaker.
  if (ogImage && large.includes(ogImage)) return ogImage;
  return large
    .map((image, index) => ({ image, index, area: (Number(image.width) || pImageWidth(image) || 0) * (Number(image.height) || 0) }))
    .sort((a, b) => (b.area - a.area) || (a.index - b.index))[0].image;
}

function pSrcsetAttrs(image, sizes) {
  const values = (Array.isArray(image?.srcset) ? image.srcset : [])
    .filter((part) => part && part.src)
    .map((part) => `${part.src}${part.descriptor ? ` ${part.descriptor}` : ""}`);
  if (!values.length) return "";
  return ` srcset="${pEscape(values.join(", "))}" sizes="${pEscape(image.sizes || sizes)}"`;
}

function pImageAttrs(image, { hero = false } = {}) {
  const dims = pImageDims(image);
  const attrs = [];
  if (dims) attrs.push(`width="${dims.width}"`, `height="${dims.height}"`);
  const srcset = pSrcsetAttrs(image, hero ? "(max-width: 760px) 100vw, 50vw" : "(max-width: 600px) 100vw, 33vw").trim();
  if (srcset) attrs.push(srcset);
  attrs.push(...(hero ? ['fetchpriority="high"', 'loading="eager"', 'decoding="async"'] : ['loading="lazy"', 'decoding="async"']));
  return attrs.join(" ");
}

function pContactLinks(links) {
  return links.filter((link) => /^(tel|mailto):/i.test(link.href));
}

function pPhone(page) {
  const text = pClean(page.phone || "");
  const digits = text.replace(/\D+/g, "");
  if (digits.length >= 7 && digits.length <= 18) {
    const rawHref = pClean(page.phoneHref || "");
    const href = /^tel:/i.test(rawHref) ? rawHref : (text.startsWith("+") ? `tel:+${digits}` : digits.startsWith("00") ? `tel:+${digits.slice(2)}` : `tel:${digits}`);
    return { text, href };
  }
  const link = (page.links || []).find((item) => /^tel:/i.test(item.href));
  if (!link) return null;
  let label = pClean(link.text);
  if (!/\d/.test(label)) label = pClean(link.href.replace(/^tel:/i, ""));
  return /\d/.test(label) ? { text: label, href: link.href } : null;
}

function pProof(page) {
  const proof = page.proof;
  if (!proof) return null;
  if (typeof proof === "string") return pClean(proof) ? { text: pClean(proof), name: "" } : null;
  const text = pClean(proof.text || "");
  return text ? { text, name: pClean(proof.name || "") } : null;
}

function pNextSteps(page, s, { phone, address, hours, prices, offerTitles, bookings }) {
  // Three plain steps from the page facts only. No time or price promise.
  const steps = [];
  const email = (page.links || []).find((link) => /^mailto:/i.test(link.href));
  if (phone) steps.push(String(s.nextCall || "").replace("{phone}", phone.text));
  else if (email) steps.push(String(s.nextEmail || "").replace("{email}", pClean(email.text || email.href.replace(/^mailto:/i, ""))));
  else if (page.form?.action) steps.push(s.nextForm || "");
  else steps.push(s.nextContact || "");
  const allText = [
    page.title,
    page.description,
    page.h1,
    ...(page.paragraphs || []),
    ...(page.sections || []).flatMap((section) => [section.heading, ...(section.paragraphs || [])]),
  ].filter(Boolean).join(" ");
  const priceTalk = prices.length > 0 || /\b(?:preis|preise|price|prices|kost|kosten|quote|angebot|offer|tarif|pausch)\w*/i.test(allText);
  steps.push(priceTalk ? s.nextPrice || "" : s.nextNeed || "");
  if (address) steps.push(String(s.nextVisit || "").replace("{address}", address));
  else if (bookings) steps.push(s.nextTime || "");
  else if (hours.length) steps.push(s.nextHours || "");
  else steps.push(s.nextAgree || "");
  return steps.slice(0, 3);
}

function pLegalLinks(links) {
  return links.filter((link) => /impressum|imprint|datenschutz|privacy|legal|agb|terms|rechtliches/i.test(`${link.href} ${link.text}`));
}

function pSection(id, nav, heading, paras, kind = "text") {
  return { id, nav, heading, paras: pUnique(paras).filter(Boolean), kind };
}

function pStyleOptions(selectStyle, s) {
  return STYLE_NAMES.map((key) => {
    const label = s[key] || key;
    return `<option value="${key}"${key === selectStyle ? " selected" : ""}>${pEscape(label)}</option>`;
  }).join("");
}

const TYPE_WORDS = [
  ["bakery", /bäck|baeck|bakery|brot|bread|konditorei|patisserie|kuchen|cake/i],
  ["restaurant", /restaurant|küche|kueche|speisekarte|pizz|trattoria|gasthaus|wirtshaus/i],
  ["cafe", /café|cafe|kaffee|coffee|espresso|rösterei|roesterei/i],
  ["salon", /friseur|salon|hairdress|barber|kosmetik|beauty|nagel|nail/i],
  ["shop", /shop|laden|store|boutique|geschäft|geschaft|handel|bücher|buecher/i],
  ["hotel", /hotel|pension|gasthof|übernacht|uebernacht|ferienwohnung/i],
  ["gym", /fitness|gym|studio|training|yoga|pilates/i],
  ["clinic", /arzt|arztpraxis|zahnarzt|dentist|clinic|praxis|physio|therap/i],
  ["law", /anwalt|kanzlei|lawyer|legal|notar|steuerberat/i],
  ["craft", /handwerk|installateur|plumber|elektriker|electrician|schreiner|carpenter|maler|painter|dachdecker/i],
  ["photo", /foto|photo|fotograf|photograph/i],
  ["agency", /agentur|agency|marketing|design|beratung|consult/i],
];

const TYPE_LABELS = {
  bakery: { en: "bakery", de: "Bäckerei" },
  restaurant: { en: "restaurant", de: "Restaurant" },
  cafe: { en: "café", de: "Café" },
  salon: { en: "salon", de: "Salon" },
  shop: { en: "shop", de: "Geschäft" },
  hotel: { en: "hotel", de: "Hotel" },
  gym: { en: "studio", de: "Studio" },
  clinic: { en: "practice", de: "Praxis" },
  law: { en: "practice", de: "Kanzlei" },
  craft: { en: "local service", de: "Handwerksbetrieb" },
  photo: { en: "photographer", de: "Fotograf" },
  agency: { en: "studio", de: "Agentur" },
  business: { en: "local business", de: "Betrieb" },
};

function pType(page) {
  const text = `${page.title || ""} ${page.h1 || ""} ${page.description || ""} ${(page.paragraphs || []).join(" ")}`;
  for (const [key, pattern] of TYPE_WORDS) if (pattern.test(text)) return key;
  return "business";
}

function pTypeLabel(type, lang) {
  const entry = TYPE_LABELS[type] || TYPE_LABELS.business;
  return String(lang || "en").toLowerCase().startsWith("de") ? entry.de : entry.en;
}

function pTypeLine(page, s) {
  return String(s.typeLine || "").replace("{type}", pTypeLabel(pType(page), page.lang));
}

function pSplitPrice(line) {
  const text = pClean(line);
  const match = text.match(/^(.*?)((?:€|EUR|CHF|\$|£)\s*[\d.,]+|[\d.,]+\s*(?:€|EUR|CHF|\$|£))$/i);
  if (!match || !pClean(match[1])) return { name: text, price: "" };
  return { name: pClean(match[1]), price: pClean(match[2]) };
}

function pReviewTexts(story) {
  const words = /bewertung|rezension|review|testimonial|kundenstimme|sterne|trustpilot|google reviews/i;
  return (story || []).filter((text) => words.test(text) && pClean(text).length >= 40).slice(0, 3);
}

function pMediaHtml(page, s) {
  const media = Array.isArray(page.media) ? page.media : [];
  const embeds = Array.isArray(page.embeds) ? page.embeds : [];
  if (!media.length && !embeds.length) return "";
  const items = media.slice(0, 2).map((item) => {
    if (item.kind === "video") {
      return `<video controls preload="metadata"${item.poster ? ` poster="${pEscape(item.poster)}"` : ""} src="${pEscape(item.src)}"></video>`;
    }
    return `<audio controls preload="metadata" src="${pEscape(item.src)}"></audio>`;
  });
  const links = embeds.slice(0, 2).map((item) => `<a class="btn btn-quiet" href="${pEscape(item.src)}" target="_blank" rel="noopener">${pEscape(s.play)}</a>`);
  return `<div class="player glass" data-player><h3>${pEscape(s.play)}</h3>${items.join("")}${links.join("")}</div>`;
}

function pFaq(page, s, answers, has, address, hours, offerTitles) {
  const phone = pPhone(page);
  const mail = (page.links || []).find((link) => /^mailto:/i.test(link.href));
  const contact = phone?.text || mail?.text || "";
  // Only promise a reply when the form can really send one.
  const contactAnswer = contact || (page.form?.action ? s.faqContactFallback : "");
  const items = [
    [s.faqWhere, address || s.faqWhereFallback],
    [s.faqWhen, hours.length ? hours.join(" · ") : s.faqWhenFallback],
    [s.faqContact, contactAnswer],
    [s.faqBook, has("bookings") ? s.faqBookYes : s.faqBookNo],
    [s.faqOffer, offerTitles.length ? offerTitles.slice(0, 4).join(" · ") : pTypeLabel(pType(page), page.lang)],
  ];
  return items.filter(([, a]) => a).map(([q, a]) => `<details><summary>${pEscape(q)}</summary><p>${pEscape(a)}</p></details>`).join("");
}

function pLookupDims(dimensions, src) {
  if (!dimensions || !src) return null;
  const value = dimensions instanceof Map
    ? (dimensions.has(src) ? dimensions.get(src) : null)
    : (Object.prototype.hasOwnProperty.call(dimensions, src) ? dimensions[src] : null);
  if (!value) return null;
  const width = Math.round(Number(value.width) || 0);
  const height = Math.round(Number(value.height) || 0);
  return width > 0 && height > 0 ? { width, height } : null;
}

function pDimensionMap(page, logo, extra) {
  const map = new Map();
  if (extra) {
    const entries = extra instanceof Map ? extra.entries() : Object.entries(extra);
    for (const [src, dims] of entries) map.set(src, dims);
  }
  for (const image of [logo, ...(page.images || [])]) {
    if (!image?.src || !image.width || !image.height) continue;
    if (!map.has(image.src)) map.set(image.src, { width: image.width, height: image.height });
  }
  return map;
}

/**
 * Render the finished customer site.
 * @param {object} plan copy plan
 * @param {object} page extracted page
 * @param {{brand?: object, version?: string}} options
 */
export function renderPage(plan, page, options = {}) {
  const answers = normalizeAnswers(options.answers, page);
  const lang = answers.lang || page.lang || "en";
  const s = pStrings(lang);
  const brand = options.brand || {};
  const brandName = pBrand(page);
  const headline = pClean(plan.h1) || brandName;
  const title = pFitTitle(page.title || headline, page);
  const description = pFitDescription(page.description || plan.intro, page, s);
  const canonicalUrl = shareMetaUrl(options.canonicalUrl || options.canonical || options.siteUrl || options.publicUrl || "");
  const links = Array.isArray(page.links) ? page.links : [];
  const keepVisuals = answers.visuals !== "new";
  const images = keepVisuals
    ? (Array.isArray(page.images) ? page.images : []).map((image) => {
        const dims = (!image.width || !image.height) ? pLookupDims(options.imageDimensions, image.src) : null;
        return {
          ...image,
          ...(dims && (!image.width || !image.height) ? dims : null),
          alt: typeof image.alt === "string" ? image.alt : "",
        };
      })
    : [];
  let logo = keepVisuals ? brand.logo || null : null;
  if (logo && (!logo.width || !logo.height)) {
    const dims = pLookupDims(options.imageDimensions, logo.src);
    if (dims) logo = { ...logo, ...dims };
  }
  const image = chooseHeroImage(images, keepVisuals ? page.ogImage : null, logo);
  const galleryImages = images.filter((item) => item.src !== image?.src && !pImageIsLogo(item));
  const phone = pPhone(page);
  const directContacts = pContactLinks(links);
  const contactLinks = phone && !directContacts.some((link) => /^tel:/i.test(link.href))
    ? [{ href: phone.href, text: phone.text }, ...directContacts]
    : directContacts;
  const legalLinks = pLegalLinks(links);
  const proof = pProof(page);
  const allParas = pUnique([
    ...(plan.paragraphs || []),
    ...(plan.sections || []).flatMap((section) => section.paragraphs || []),
  ]);
  const intro = pClean(plan.intro) || pClean(page.description) || pClean(allParas[0]) || pTypeLine(page, s);
  const address = pAddress([intro, ...allParas, ...(page.addressLines || [])]);
  const hours = pHours([...allParas, ...(page.hoursLines || [])]);
  const fieldPrices = (page.fields || []).flatMap((field) => (field.options || []).map((option) => pClean(option.text || option.value)));
  const prices = pUnique([...allParas.filter(pIsPrice), ...fieldPrices.filter(pIsPrice)]).filter((text) => !hours.includes(text));
  const schema = localBusinessJsonLd({
    name: brandName,
    address,
    telephone: phone?.text || "",
    openingHours: hours,
    url: /^https?:\/\//i.test(page.url || "") ? page.url : "",
  });
  const labelOnly = /^(?:unsere geschichte|unser angebot|unser sortiment|das angebot|die preise|kontakt|anfahrt|öffnungszeiten|oeffnungszeiten|so finden sie uns|find us|about us)$/i;
  // A page flattened by its own markup can leave one wall of nav and footer text. Drop it.
  const blob = (text) => text.length > 600 || /©|\[email protected\]/.test(text);
  const story = allParas.filter((text) => !pIsDetailText(text) && !labelOnly.test(pClean(text)) && !blob(pClean(text)));
  const quote = story.filter((text) => text.length >= 70).sort((a, b) => b.length - a.length)[0] || (story.length > 1 ? story[0] : "");
  const rest = story.filter((text) => text !== quote);
  const aboutPlan = pUnique(plan.paragraphs || []).filter((text) => !pIsDetailText(text) && !blob(pClean(text))).slice(0, 3);
  const about = aboutPlan.length ? aboutPlan : rest.slice(0, 3);
  if (!about.length) about.push(intro || description);
  const genericHeading = /^(?:heute|unser|unsere|angebot|sortiment|öffnungs|oeffnungs|zeiten|preise|reserv|bestell|brot reserv|geschichte|kontakt|anfahrt|find|location|hours|prices|menu|speisekarte|links?|social|follow)/i;
  const offerItems = [];
  for (const section of plan.sections || []) {
    const heading = pClean(section.heading);
    if (!heading || genericHeading.test(heading) || pIsDetailText(heading)) continue;
    const text = pUnique((section.paragraphs || []).map(pClean).filter((value) => value && !pIsDetailText(value) && !/^demo[- ]?formular|^demo[- ]?form/i.test(value))).join(" ");
    if (text.length < 8) continue;
    const price = text.match(/\d+[.,]\d{2}\s*(?:€|EUR)/i)?.[0] || "";
    offerItems.push({ title: heading, text, price });
  }
  const offers = pUnique(offerItems.map((item) => item.title));
  const offerList = offers.map((title) => offerItems.find((item) => item.title === title)).slice(0, 6);
  const offer = rest.slice(3);
  const offerMore = rest.filter((text) => !about.includes(text) && !offerItems.some((item) => item.text.includes(text) || text.includes(item.text))).filter((text) => !/^demo[- ]?formular|^demo[- ]?form/i.test(text)).slice(0, 8);
  const detected = Array.isArray(options.features) ? options.features : featuresFromPage(page);
  const wanted = new Set(answers.features);
  // Old functions are always kept. The form can add more, never remove one.
  const has = (kind) => wanted.has(kind) || detected.some((item) => item.kind === kind);
  const type = pType(page);
  const brief = answers.brief;
  const reviewTexts = pReviewTexts(story);
  const offerTitles = offerList.map((item) => item.title);
  const shopItems = prices.slice(0, 8).map((line) => pSplitPrice(line)).filter((item) => item.name);
  const shop = has("shop");
  const bookings = has("bookings");
  const player = has("player");
  const blog = has("blog");
  const settings = has("settings");
  const tabs = has("tabs") || detected.some((item) => item.kind === "tabs");
  const filter = has("filters") || has("search") || detected.some((item) => item.kind === "filters" || item.kind === "search");
  const faq = pFaq(page, s, answers, has, address, hours, offerTitles);
  const nextSteps = pNextSteps(page, s, { phone, address, hours, prices, offerTitles, bookings });
  const quickFacts = [
    address ? `<span>${pEscape(address)}</span>` : "",
    hours.length ? `<span>${pEscape(hours[0])}</span>` : "",
    contactLinks[0] ? `<a href="${pEscape(contactLinks[0].href)}">${pEscape(contactLinks[0].text)}</a>` : "",
  ].filter(Boolean).join("");
  const contactLine = contactLinks[0]?.text || (page.form?.action ? s.faqContactFallback : "");
  const heroFoot = `<div class="hero-foot"><div><b>${pEscape(s.hours)}</b><span>${pEscape(hours[0] || s.faqWhenFallback)}</span></div><div><b>${pEscape(s.address)}</b><span>${pEscape(address || s.faqWhereFallback)}</span></div>${contactLine ? `<div><b>${pEscape(s.contact)}</b><span>${pEscape(contactLine)}</span></div>` : ""}</div>`;
  const sections = [];
  const firstHeading = plan.sections?.[0]?.heading;
  const aboutHeading = firstHeading && !/öffnungs|oeffnungs|hours|preis|price|kontakt|contact|anfahrt|find|location/i.test(firstHeading) ? firstHeading : s.about;
  const aboutParas = pUnique([...(brief ? [brief] : []), ...about]).slice(0, 4);
  if (!aboutParas.length) aboutParas.push(pTypeLine(page, s));
  sections.push({ ...pSection("about", s.about, aboutHeading, aboutParas), kind: "about", quote });
  if (offerList.length || offer.length || shop || bookings || links.length) {
    sections.push({
      ...pSection("offer", s.offers, s.offers, []),
      kind: "offer",
      items: offerList,
      more: offerMore,
      shopItems,
      shop,
      bookings,
      tabs,
      filter,
      hours,
      address,
      contactLinks,
    });
  }
  sections.push({
    ...pSection("prices", prices.length ? s.prices : s.details, prices.length ? s.prices : s.details, []),
    kind: "facts",
    prices,
    hours,
    address,
    type,
  });
  if (galleryImages.length || player || (answers.visuals === "new" && has("gallery"))) {
    sections.push({ ...pSection("gallery", s.photos, s.photos, []), kind: "gallery", images: galleryImages, player, art: answers.visuals === "new" || !galleryImages.length });
  }
  sections.push({
    ...pSection("faq", s.faq, s.faq, []),
    kind: "faq",
    faq,
    reviews: reviewTexts,
    blog,
    story: rest.filter((text) => !reviewTexts.includes(text)).slice(0, 3),
  });
  sections.push({
    ...pSection("find", s.find, s.contact, []),
    kind: "contact",
    contactLinks,
    address,
    hours,
    fields: page.fields || [],
    settings,
  });
  const finalSections = sections.slice(0, 6);
  const navSections = finalSections;
  const nav = navSections.map((section) => `<a href="#${section.id}">${pEscape(section.nav)}</a>`).join("");
  const style = STYLE_NAMES.includes(options.style) ? options.style : "brand";
  const heroWords = headline.split(/\s+/).map((word, index) =>
    `<span class="w" style="--i:${index}">${pEscape(word)}</span>`).join(" ");
  const action = pHeroAction(page, s, phone);
  const secondary = navSections.find((section) => section.id === "offer" || section.id === "prices") || navSections[0];
  const primaryText = action.text || s.call;
  const chrome = pChrome(page, brandName);
  const logoDims = pImageDims(logo);
  const logoMark = logo?.src
    ? `<img class="brand-logo" src="${pEscape(logo.src)}" alt="${pEscape(typeof logo.alt === "string" ? logo.alt : "")}"${logoDims ? ` width="${logoDims.width}" height="${logoDims.height}"` : ""} decoding="async">`
    : `<span class="mark" aria-hidden="true">${pEscape(pInitial(brandName))}</span>`;

  const root = `:root{--bg:${brand.bg || "#0d1117"};--surface:${brand.surface || "#161b22"};--ink:${brand.ink || "#f6f8fa"};--muted:${brand.muted || "#b8c0c8"};--accent:${brand.accent || "#6aa9ff"};--accent-ink:${brand.accentInk || "#08101b"};--accent-text:${brand.accentText || "#9dc7ff"};--line:${brand.line || "rgba(255,255,255,.16)"};--ui:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--mo:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;--sr:ui-serif,"Iowan Old Style",Georgia,serif;--display:${brand.serif ? "var(--sr)" : "var(--ui)"};--display-weight:${brand.serif ? 500 : 760};--btn-r:14px;--card-r:22px;--glass:${brand.dark === false ? "rgba(255,255,255,.64)" : "rgba(255,255,255,.075)"};--p:linear-gradient(var(--glass),color-mix(in srgb,var(--glass) 55%,transparent)),color-mix(in srgb,var(--bg) 80%,#0000);--glass-line:${brand.dark === false ? "rgba(20,24,30,.16)" : "rgba(255,255,255,.2)"};--bd:1px solid var(--glass-line);--ge:color-mix(in srgb,var(--glass-line) 55%,#000);--glow:${brand.accentText || "#9dc7ff"};--scene:${brand.scene || "radial-gradient(60% 48% at 82% 0%, rgba(120,160,255,.16), transparent 70%)"};--blur:14px;--ease:cubic-bezier(.2,.7,.2,1);--shadow:0 24px 60px rgba(0,0,0,.28)}`;

  const phoneCss = phone
    ? ".head-call{min-height:44px;padding:0 10px;font-size:.82rem;white-space:nowrap}.call-bar{display:none}@media (max-width:640px){.call-bar{display:inline-flex;position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:60;min-height:44px;padding:9px 14px;border-radius:999px;font-size:.86rem}body{padding-bottom:calc(58px + env(safe-area-inset-bottom))}.top-row:has(.head-call){grid-template-columns:minmax(0,1fr) auto;row-gap:8px}.top-row:has(.head-call) .brand{grid-column:1/-1;grid-row:1}.top-row:has(.head-call) .head-call{grid-column:1;grid-row:2;justify-self:start}.top-row:has(.head-call) .menu-toggle{grid-column:2;grid-row:2;justify-self:end}.top-row:has(.head-call) .nav{grid-column:1/-1;grid-row:3}}@media print{.call-bar{display:none!important}}"
    : "";
  const proofCss = proof ? ".hero-proof{flex:1 1 200px;margin:0;padding-left:12px;border-left:2px solid var(--accent);color:var(--muted);font-size:.9rem}.hero-proof b{color:var(--accent-text)}" : "";
  const nextCss = nextSteps.length ? ".next{margin-top:18px;padding:14px 16px}.next h2{font-size:1rem;margin-bottom:8px}.next ol{display:grid;gap:6px}.next li{display:flex;gap:8px;color:var(--muted);font-size:.88rem}.next b{color:var(--accent-text)}" : "";

  const styleCss = `
html[data-style=aurora]{--bg:#061a20;--surface:#0c2a31;--ink:#f2fbfa;--muted:#c3ddd9;--accent:#7ff0d0;--accent-ink:#06231d;--accent-text:#a5f7e3;--line:rgba(210,255,246,.22);--display:var(--ui);--display-weight:680;--btn-r:999px;--card-r:26px;--glass:rgba(127,240,208,.08);--glass-line:rgba(190,255,246,.24);--glow:#7ff0d0;--scene:radial-gradient(60% 50% at 80% 0%,rgba(127,240,208,.24),transparent 70%),radial-gradient(50% 40% at 10% 90%,rgba(120,160,255,.18),transparent 72%)}
html[data-style=neon]{--bg:#05060a;--surface:#0d1018;--ink:#f5f3ff;--muted:#c9c4e0;--accent:#ff3df2;--accent-ink:#160016;--accent-text:#ff9df8;--line:#302a48;--display:var(--mo);--display-weight:720;--btn-r:0px;--card-r:2px;--glass:rgba(255,61,242,.065);--glass-line:rgba(255,134,247,.34);--glow:#ff3df2;--scene:linear-gradient(rgba(255,61,242,.09) 1px,transparent 1px),linear-gradient(90deg,rgba(61,235,255,.08) 1px,transparent 1px),radial-gradient(60% 40% at 80% 0%,rgba(255,61,242,.2),transparent 70%);background-size:44px 44px,44px 44px,auto}
html[data-style=space]{--bg:#070b18;--surface:#101528;--ink:#eef1ff;--muted:#c4cae5;--accent:#9db4ff;--accent-ink:#081026;--accent-text:#c1d0ff;--line:#293352;--display:var(--ui);--display-weight:620;--btn-r:12px;--card-r:18px;--glass:rgba(157,180,255,.08);--glass-line:rgba(180,198,255,.24);--glow:#9db4ff;--scene:radial-gradient(50% 45% at 70% 0%,rgba(120,140,255,.24),transparent 72%),radial-gradient(40% 40% at 10% 90%,rgba(80,210,255,.09),transparent 70%)}
html[data-style=solar]{--bg:#170b06;--surface:#24130b;--ink:#fff3e6;--muted:#e8c7b2;--accent:#ffb347;--accent-ink:#241000;--accent-text:#ffd08a;--line:rgba(255,200,150,.24);--display:Georgia,"Iowan Old Style","Palatino Linotype",serif;--display-weight:500;--btn-r:8px;--card-r:20px;--glass:rgba(255,179,71,.07);--glass-line:rgba(255,200,150,.3);--glow:#ffb347;--scene:radial-gradient(60% 50% at 80% -5%,rgba(255,140,60,.28),transparent 68%),radial-gradient(50% 40% at 5% 90%,rgba(255,80,40,.14),transparent 72%)}
html[data-style=chrome]{--bg:#0b0c0e;--surface:#16181c;--ink:#f4f5f7;--muted:#c4c9d1;--accent:#d7dbe2;--accent-ink:#101215;--accent-text:#eef1f5;--line:#353b45;--display:var(--ui);--display-weight:820;--btn-r:0px;--card-r:1px;--glass:rgba(255,255,255,.06);--glass-line:rgba(220,228,238,.28);--glow:#d7dbe2;--scene:linear-gradient(135deg,rgba(255,255,255,.11),transparent 45%),radial-gradient(50% 40% at 80% 0%,rgba(180,195,215,.18),transparent 72%)}
html[data-style=hologram]{--bg:#f6f2ff;--surface:#ffffff;--ink:#1b1430;--muted:#5d5572;--accent:#7c4dff;--accent-ink:#ffffff;--accent-text:#5b2fd6;--line:#d8cff0;--display:var(--sr);--display-weight:520;--btn-r:22px;--card-r:28px;--glass:rgba(255,255,255,.72);--glass-line:rgba(100,70,160,.2);--glow:#b59cff;--scene:linear-gradient(120deg,rgba(124,77,255,.16),rgba(0,220,255,.13) 45%,rgba(255,120,220,.15) 80%,transparent)}
html[data-style=liquidaurora]{--bg:#04141a;--surface:#08262f;--ink:#effffb;--muted:#b7d9d4;--accent:#77f7d4;--accent-ink:#032019;--accent-text:#a9ffec;--line:rgba(168,255,236,.2);--display:var(--sr);--display-weight:480;--btn-r:999px;--card-r:32px;--glass:rgba(119,247,212,.14);--glass-line:rgba(190,255,246,.38);--glow:#77f7d4;--blur:22px;--shadow:0 30px 80px rgba(2,18,22,.42);--scene:radial-gradient(65% 52% at 78% -4%,rgba(119,247,212,.3),transparent 68%),radial-gradient(48% 40% at 4% 88%,rgba(91,120,255,.2),transparent 72%),linear-gradient(160deg,#04141a,#061d25)}
html[data-style=prism]{--bg:#0d0718;--surface:#1a0f2d;--ink:#fff8ff;--muted:#d5c7e8;--accent:#ffd166;--accent-ink:#1b0b00;--accent-text:#ffe7a3;--line:#ffffff4d;--display:var(--ui);--display-weight:700;--btn-r:6px;--card-r:20px;--glass:rgba(255,255,255,.14);--glass-line:#ffffff66;--glow:#ff9ff3;--blur:18px;--shadow:0 24px 64px rgba(20,4,38,.5);--scene:conic-gradient(from 140deg at 82% 4%,rgba(255,107,157,.24),rgba(255,209,102,.18),rgba(103,247,255,.2),rgba(171,130,255,.22),rgba(255,107,157,.24)),linear-gradient(150deg,#0d0718,#1a0f2d)}
html[data-style=neonliquid]{--bg:#05060a;--surface:#0b1011;--ink:#f5ffe0;--muted:#c5d6bd;--accent:#b6ff3c;--accent-ink:#0b1400;--accent-text:#d9ff9e;--line:rgba(182,255,60,.3);--display:var(--mo);--display-weight:760;--btn-r:18px;--card-r:28px;--glass:rgba(182,255,60,.13);--glass-line:rgba(217,255,158,.38);--glow:#b6ff3c;--blur:26px;--shadow:0 28px 74px rgba(0,0,0,.58);--scene:radial-gradient(58% 48% at 82% 0%,rgba(182,255,60,.26),transparent 68%),radial-gradient(44% 42% at 8% 94%,rgba(255,79,216,.2),transparent 70%),linear-gradient(150deg,#05060a,#0a1410)}
html[data-style=obsidian]{--bg:#080706;--surface:#14100c;--ink:#fbf3e2;--muted:#cbbea9;--accent:#e8c37a;--accent-ink:#1a1000;--accent-text:#f0d9a6;--line:rgba(232,195,122,.28);--display:var(--sr);--display-weight:420;--btn-r:2px;--card-r:8px;--glass:rgba(232,195,122,.055);--glass-line:rgba(232,195,122,.3);--glow:#e8c37a;--blur:10px;--shadow:0 32px 90px rgba(0,0,0,.66);--scene:radial-gradient(58% 46% at 80% -8%,rgba(232,195,122,.22),transparent 66%),radial-gradient(38% 34% at 8% 92%,rgba(116,74,28,.2),transparent 72%),linear-gradient(160deg,#080706,#12100c)}
html[data-style=velvet]{--bg:#060507;--surface:#120e14;--ink:#fbf4ee;--muted:#c9b8b0;--accent:#e7b48c;--accent-ink:#1c0e06;--accent-text:#f4c7a4;--line:#f0c4a442;--display:serif;--display-weight:430;--btn-r:6px;--card-r:18px;--glass:#e7b48c12;--glass-line:#f0c4a44d;--glow:#e7b48c;--blur:18px;--shadow:0 26px 76px #000a;--scene:radial-gradient(60% 48% at 80% 0,#e7b48c38,transparent 68%),linear-gradient(160deg,#060507,#120e14)}
html[data-style=linen]{--bg:#fbf4e8;--surface:#fffaf2;--ink:#241a12;--muted:#6b5747;--accent:#a3542c;--accent-ink:#fffaf4;--accent-text:#964922;--line:#5a3c2829;--display:serif;--display-weight:560;--btn-r:16px;--card-r:26px;--glass:#fffaf2b8;--glass-line:#78503233;--glow:#e8a06b;--blur:16px;--shadow:0 22px 60px #50321429;--scene:radial-gradient(60% 48% at 82% 0,#e8a06b38,transparent 68%),linear-gradient(160deg,#fbf4e8,#f4e7d6)}
`;

  const css = `
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%;overflow-x:clip;scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--ui);font-size:clamp(1rem,.96rem + .16vw,1.08rem);line-height:1.6;overflow-wrap:break-word;-webkit-font-smoothing:antialiased;overflow-x:clip;transition:background-color .3s var(--ease),color .3s var(--ease)}
body::before{content:"";position:fixed;inset:0;z-index:-2;pointer-events:none;background:var(--scene);background-size:cover}
.wash{position:fixed;inset:-20% -10%;z-index:-1;pointer-events:none;opacity:.9;transform:translate3d(0,0,0);will-change:transform;background:radial-gradient(52% 52% at var(--wx,50%) var(--wy,42%),color-mix(in srgb,var(--glow) 20%,transparent),transparent 70%);transition:background .28s var(--ease)}
.wash span{position:absolute;border-radius:50%;filter:blur(16px);opacity:.5}
.wash span:first-child{width:55vmax;height:55vmax;left:-18vmax;top:-18vmax;background:radial-gradient(circle,var(--glow),transparent 68%)}
.wash span:last-child{width:46vmax;height:46vmax;right:-14vmax;top:22vh;background:radial-gradient(circle,var(--accent),transparent 70%);opacity:.2}
img{max-width:100%;height:auto;display:block}
a{color:var(--accent-text);text-underline-offset:3px}
h1,h2,h3,p,ul,figure,blockquote{margin:0}
ul{padding:0;list-style:none}
button,input,select,textarea{font:inherit;color:inherit}
.wrap{width:100%;max-width:1180px;margin-inline:auto;padding-inline:clamp(18px,4vw,40px)}
.sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.skip{position:absolute;left:-9999px;top:8px;z-index:80;background:var(--accent);color:var(--accent-ink);padding:12px 16px;border-radius:8px}
.skip:focus{left:12px}
.top{position:sticky;top:0;z-index:40;border-bottom:1px solid var(--glass-line);background:color-mix(in srgb,var(--bg) 82%,transparent);-webkit-backdrop-filter:blur(var(--blur)) saturate(1.1);backdrop-filter:blur(var(--blur)) saturate(1.1)}
.progress{position:fixed;inset:0 0 auto;height:2px;z-index:80;pointer-events:none;background:transparent}
.progress span{display:block;height:100%;width:100%;background:var(--accent);transform-origin:0 50%;transform:scaleX(0);box-shadow:0 0 12px color-mix(in srgb,var(--accent) 60%,transparent)}
.top-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:8px 10px;min-height:66px;padding-block:7px}
.brand{display:inline-flex;align-items:center;gap:10px;min-height:44px;color:var(--ink);text-decoration:none;font-weight:800;letter-spacing:-.02em;font-size:1.08rem;min-width:0}
.brand img{height:34px;width:auto;max-width:150px;object-fit:contain;padding:3px 5px;border-radius:7px;background:color-mix(in srgb,var(--surface) 82%,transparent);border:1px solid var(--line)}
.mark{display:grid;place-items:center;width:34px;height:34px;flex:none;border-radius:50%;background:var(--accent);color:var(--accent-ink);font-size:.9rem;font-weight:800;box-shadow:0 0 0 5px color-mix(in srgb,var(--accent) 18%,transparent)}
.brand span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nav{grid-column:1/-1;grid-row:2;display:flex;flex-wrap:wrap;gap:2px 4px;overflow:visible;margin-inline:-4px}
.nav a{display:inline-flex;align-items:center;min-height:44px;padding:0 12px;border-radius:999px;color:var(--muted);text-decoration:none;font-size:.84rem;white-space:nowrap;transition:color .2s var(--ease),background-color .2s var(--ease)}
.nav a[aria-current=true]{background:var(--accent);color:var(--accent-ink);font-weight:700}
.top .menu-toggle{display:none;min-height:44px;padding:8px 14px;font-size:.82rem;font-weight:650}
.top .menu-toggle[aria-expanded=true]{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
.hero{padding-block:clamp(38px,8vw,90px) clamp(42px,8vw,88px);position:relative}
.hero-grid{display:grid;gap:clamp(28px,5vw,54px);align-items:center}
.eyebrow{margin:0 0 14px;font-size:.7rem;letter-spacing:.15em;text-transform:uppercase;color:var(--accent-text);font-weight:750}
h1{font-family:var(--display);font-weight:var(--display-weight);font-size:clamp(2.55rem,8.8vw,5.4rem);line-height:.96;letter-spacing:-.035em;text-wrap:balance}
.w{display:inline-block;max-width:100%;animation:word-in .4s var(--ease) both;animation-delay:calc(var(--i) * 45ms)}
@keyframes word-in{from{opacity:0;transform:translateY(.3em)}to{opacity:1;transform:none}}
.hero-lede{max-width:40ch;margin:18px 0 26px;color:var(--muted);font-size:clamp(1.02rem,2vw,1.24rem)}
.actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:52px;padding:13px 23px;border:1px solid transparent;border-bottom-color:color-mix(in srgb,var(--accent) 65%,#000);border-radius:var(--btn-r);background:linear-gradient(180deg,#ffffff2e,transparent 55%),var(--accent);color:var(--accent-ink);font-weight:750;text-decoration:none;font-size:.98rem;box-shadow:inset 0 1px 0 #ffffff66,inset 0 -2px 0 #00000038,0 1px 2px #00000059,0 10px 24px -12px color-mix(in srgb,var(--accent) 55%,#0000);transform:translate3d(var(--mag-x,0),var(--mag-y,0),0);transition:transform .22s var(--ease),background-color .25s var(--ease),box-shadow .25s var(--ease)}
.btn:active{transform:translate3d(var(--mag-x,0),var(--mag-y,0),0) scale(.97)}
button:active{transform:scale(.97)}
.btn-quiet{background:var(--p);color:var(--ink);border-color:var(--glass-line);border-bottom-color:var(--ge);-webkit-backdrop-filter:blur(var(--blur));backdrop-filter:blur(var(--blur))}
.hero-art{position:relative;min-height:clamp(260px,52vw,470px);overflow:hidden;border:var(--bd);border-bottom-color:var(--ge);border-radius:var(--card-r);background:radial-gradient(80% 70% at 20% 12%,color-mix(in srgb,var(--accent) 35%,transparent),transparent 64%),linear-gradient(150deg,var(--surface),var(--bg));box-shadow:var(--mat-shadow),inset 0 1px 0 #ffffff4d,inset 0 -1px 0 #00000059;isolation:isolate}
.hero-art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 22%;animation:hero-drift 28s var(--ease) infinite alternate;will-change:transform}
.hero-art--wide img{object-fit:contain;object-position:center;animation:none;background:color-mix(in srgb,var(--surface) 72%,transparent)}
[data-eyebrow=rule] .eyebrow{display:inline-flex;align-items:center;gap:10px}
[data-eyebrow=rule] .eyebrow::before{content:"";width:26px;height:1px;background:currentColor;opacity:.7}
[data-eyebrow=pill] .eyebrow{display:inline-block;padding:5px 11px;border:var(--bd);border-radius:999px;background:color-mix(in srgb,var(--accent) 14%,transparent);letter-spacing:.12em}
@media (max-width:759px){.hero-art{min-height:clamp(210px,58vw,320px)}.hero-art--wide{min-height:0;aspect-ratio:16/9}}
@media (max-width:640px){.top .menu-toggle{display:inline-flex}.top .nav{position:absolute;top:100%;left:0;right:0;padding:8px 18px 14px;background:var(--bg);border-bottom:1px solid var(--line);box-shadow:0 18px 30px #0008}.nav{display:none;flex-direction:column;align-items:flex-start}.nav[data-open]{display:flex}.nav a{width:100%;min-height:44px}}
@media (max-width:340px){.top-row{grid-template-columns:minmax(0,1fr) auto;row-gap:8px}.top-row .brand{grid-column:1/-1;grid-row:1;gap:8px;font-size:.92rem}.top-row .brand img{max-width:60px;height:30px;padding:2px 4px}.top-row .menu-toggle{grid-column:2;grid-row:2;justify-self:end}.nav{grid-column:1/-1;grid-row:3}}
@media (min-width:760px){[data-nav=two] .top-row{flex-wrap:wrap;padding-bottom:6px}[data-nav=two] .nav{order:4;flex-basis:100%;justify-content:flex-start;border-top:1px solid var(--line);padding-top:6px}[data-foot=two] .foot-grid{grid-template-columns:1.6fr 1fr}}
@keyframes hero-drift{from{transform:scale(1.025) translate3d(0,0,0)}to{transform:scale(1.07) translate3d(1.4%,-1.2%,0)}}
.hero-art.is-missing img{display:none}
.offer-strip{border-block:1px solid var(--line);background:color-mix(in srgb,var(--surface) 55%,transparent);overflow:hidden}
.ticker{overflow:hidden;padding-block:12px}
.ticker__track{display:flex;width:max-content;align-items:center;gap:28px;animation:ticker-drift 46s linear infinite;will-change:transform}
.ticker__item{display:inline-flex;align-items:center;gap:9px;color:var(--muted);font-size:.78rem;letter-spacing:.1em;text-transform:uppercase;white-space:nowrap}
.ticker__item span{color:var(--accent-text);font-size:.7rem}
@keyframes ticker-drift{to{transform:translate3d(-50%,0,0)}}
.hero-art .hero-mono{position:absolute;left:clamp(18px,4vw,34px);bottom:clamp(18px,4vw,34px);z-index:2;font-family:var(--display);font-size:clamp(3rem,12vw,6rem);font-weight:var(--display-weight);line-height:.8;letter-spacing:-.06em;color:var(--ink);opacity:.9}
.hero-art .hero-tag{position:absolute;right:18px;top:18px;z-index:2;max-width:calc(100% - 36px);padding:6px 10px;border:var(--bd);border-radius:999px;background:var(--p);-webkit-backdrop-filter:blur(var(--blur));backdrop-filter:blur(var(--blur));font-size:.68rem;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sec{padding-block:clamp(48px,9vw,92px);border-top:1px solid var(--line);scroll-margin-top:78px}
.sec-head{display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px 14px;align-items:start;margin-bottom:clamp(22px,4vw,38px)}
.sec-index{font-family:var(--display);font-size:.9rem;letter-spacing:.08em;color:var(--accent-text);line-height:1.6;font-variant-numeric:tabular-nums}
.sec-head .eyebrow{margin:0}
h2{font-family:var(--display);font-size:clamp(1.8rem,4.3vw,3.2rem);font-weight:var(--display-weight);line-height:1.04;letter-spacing:-.03em;text-wrap:balance;overflow-wrap:anywhere}
h4,h5,h6{font:var(--display-weight) 1.05rem/1.3 var(--display)}
pre,table{display:block;max-width:100%;overflow-x:auto}
main,section,div,form,ul,ol,li,figure,dl,a,button{min-width:0}
.sec-body{display:grid;gap:18px;max-width:66ch}
.sec-body p{color:var(--muted)}
.sec-body p:first-child{color:var(--ink);font-size:clamp(1.06rem,2vw,1.22rem)}
.glass{background:var(--p);border:var(--bd);border-bottom-color:var(--ge);border-radius:var(--card-r);box-shadow:var(--mat-shadow);-webkit-backdrop-filter:blur(var(--blur)) saturate(1.1);backdrop-filter:blur(var(--blur)) saturate(1.1)}
.offer-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}
.offer-link{display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:64px;padding:16px 18px;text-decoration:none;color:var(--ink);font-weight:650;transition:transform .25s var(--ease),border-color .25s var(--ease)}
.offer-link span:last-child{color:var(--accent-text);font-size:1.2rem}
.offer-card{padding:22px;display:grid;gap:7px;align-content:start;transition:border-color .25s var(--ease)}
.offer-card h3{font-size:.78rem;letter-spacing:.12em;text-transform:uppercase;color:var(--accent-text)}
.offer-card p{color:var(--muted);font-size:.95rem}
.offer-card .offer-price{color:var(--ink);font-size:1.05rem;font-weight:750;margin-top:3px}
.offer-lede{max-width:58ch;margin:0 0 4px;color:var(--muted);font-size:clamp(1rem,2vw,1.1rem)}
.about-card{padding:clamp(22px,4vw,34px);max-width:70ch}
.about-card p{color:var(--muted)}
.about-card p:first-child{color:var(--ink);font-size:clamp(1.06rem,2vw,1.22rem)}
.offer-more{margin-top:18px;padding-top:18px;border-top:1px solid var(--line)}
.facts{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(210px,1fr))}
.fact{padding:20px 22px}
.fact h3{font-size:.72rem;letter-spacing:.14em;text-transform:uppercase;color:var(--accent-text);margin-bottom:8px}
.fact p,.fact li{color:var(--muted);font-size:.95rem}
.fact ul{display:grid;gap:4px}
.gallery{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px;scrollbar-width:thin;overscroll-behavior-x:contain}
.gallery figure{flex:0 0 min(78vw,340px);scroll-snap-align:start;overflow:hidden;background:var(--p);border:var(--bd);border-radius:var(--card-r);box-shadow:var(--mat-shadow);transform-style:preserve-3d;touch-action:pan-x pan-y;transform:perspective(700px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .45s cubic-bezier(.2,1.12,.3,1),border-color .25s var(--ease)}
.gallery-nav{display:flex;gap:8px;justify-content:flex-end;margin-top:10px}
.gallery-nav button{min-width:44px;min-height:44px;border:var(--bd);border-radius:999px;background:var(--glass);color:var(--ink);font-size:1.1rem;cursor:pointer}
@media (min-width:760px){.gallery figure{flex-basis:calc((100% - 24px)/3)}}
.gallery img{width:100%;aspect-ratio:4/3;object-fit:cover;transition:transform .45s var(--ease),filter .45s var(--ease)}
.gallery figure.is-missing img{display:none}
.gallery figure.is-missing{min-height:160px;background:radial-gradient(90% 80% at 20% 10%,color-mix(in srgb,var(--accent) 32%,transparent),transparent 68%),linear-gradient(145deg,var(--surface),var(--bg))}
.gallery figcaption{padding:10px 12px 12px;font-size:.76rem;color:var(--muted)}
.quote{padding:clamp(24px,5vw,40px)}
.quote blockquote{font-family:var(--display);font-size:clamp(1.5rem,3.5vw,2.35rem);line-height:1.18;letter-spacing:-.02em;font-weight:var(--display-weight);color:var(--ink);text-wrap:balance}
.quote cite{display:block;margin-top:18px;font-style:normal;font-size:.78rem;letter-spacing:.1em;text-transform:uppercase;color:var(--accent-text)}
.contact-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:24px}
.contact-grid>main,section,div,form,ul,ol,li,figure,dl,a,button{min-width:0}
.contact-list{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;min-width:0}
.contact-list a{display:flex;align-items:center;gap:10px;min-height:48px;padding:10px 0;border-bottom:1px solid var(--line);color:var(--ink);text-decoration:none;font-weight:600;min-width:0;overflow-wrap:anywhere}
.contact-list a span:first-child{display:grid;place-items:center;flex:none;width:30px;height:30px;border:var(--bd);border-radius:50%;color:var(--accent-text);font-size:.85rem}
.contact-list a span:last-child{margin-left:auto;flex:none;color:var(--accent-text)}
form{display:grid;gap:14px;padding:clamp(18px,3vw,28px);min-width:0}
.field{display:grid;gap:6px;min-width:0}
label{font-size:.84rem;color:var(--muted)}
input,select,textarea{width:100%;min-height:48px;padding:12px 14px;border:var(--bd);border-bottom-color:var(--ge);border-radius:10px;background:color-mix(in srgb,var(--bg) 74%,transparent);color:var(--ink);font-size:16px;box-shadow:inset 0 1px 0 #ffffff1f,inset 0 2px 6px #00000059}
input:focus,select:focus,textarea:focus{border-color:var(--accent);box-shadow:inset 0 1px 0 #ffffff1f,inset 0 2px 6px #00000047,0 0 0 3px color-mix(in srgb,var(--accent) 24%,#0000)}
::placeholder{color:var(--muted)}
textarea{min-height:108px;resize:vertical}
button{min-height:50px;padding:12px 20px;border:1px solid transparent;border-bottom-color:color-mix(in srgb,var(--accent) 65%,#000);border-radius:var(--btn-r);background:var(--accent);color:var(--accent-ink);font-weight:750;cursor:pointer;box-shadow:inset 0 1px 0 #ffffff59,inset 0 -2px 0 #00000038,0 1px 2px #00000047;transition:transform .18s var(--ease)}
button:active{transform:translateY(1px) scale(.99)}
.site-foot{border-top:1px solid var(--glass-line);padding-block:36px calc(36px + env(safe-area-inset-bottom));background:color-mix(in srgb,var(--surface) 55%,transparent)}
.foot-grid{display:grid;gap:24px}
.foot-brand{font-family:var(--display);font-size:1.15rem;font-weight:var(--display-weight);margin-bottom:4px}
.foot-title{font-size:.7rem;letter-spacing:.14em;text-transform:uppercase;color:var(--accent-text);margin-bottom:8px}
.site-foot p,.site-foot a{color:var(--muted);font-size:.86rem}
.foot-links{display:grid;gap:2px}
.foot-links a{display:inline-flex;align-items:center;min-height:44px;color:var(--ink);text-decoration:none}
.site-foot .small{border-top:1px solid var(--line);margin-top:24px;padding-top:18px}
:focus-visible{outline:3px solid var(--accent-text);outline-offset:3px;border-radius:4px}
@keyframes page-reveal{from{opacity:0;translate:0 16px}to{opacity:1;translate:0 0}}
@keyframes page-progress{to{transform:scaleX(1)}}
@supports (animation-timeline: view()){
@media (prefers-reduced-motion:no-preference){
.js.reveal-ready [data-reveal],.js.reveal-ready .sec .glass,.js.reveal-ready .sec :is(.faq details,.art-card,.gallery figure){animation:page-reveal linear both;animation-timeline:view();animation-range:entry 0% cover 28%}
}
}
@supports (animation-timeline: scroll(root block)){
@media (prefers-reduced-motion:no-preference){
.progress span{animation:page-progress linear both;animation-timeline:scroll(root block)}
}
}
.reveal-fallback [data-reveal],.reveal-fallback .sec .glass,.reveal-fallback .sec :is(.faq details,.art-card,.gallery figure){transition:opacity .45s var(--ease),translate .45s var(--ease)}
.reveal-fallback [data-reveal]:not(.is-in),.reveal-fallback .sec .glass:not(.is-in),.reveal-fallback .sec :is(.faq details,.art-card,.gallery figure):not(.is-in){opacity:0;translate:0 16px}
.hero{min-height:calc(100svh - 72px);display:grid;align-items:center}
.quick-facts{display:flex;flex-wrap:wrap;gap:8px;margin-top:22px}
.quick-facts span,.quick-facts a{display:inline-flex;align-items:center;min-height:44px;padding:8px 12px;border:var(--bd);border-radius:999px;background:var(--glass);color:var(--muted);font-size:.8rem;text-decoration:none}
.hero-foot{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));margin-top:clamp(28px,4vw,44px);padding-top:20px;border-top:1px solid var(--line)}
.hero-foot b{display:block;font-size:.68rem;letter-spacing:.14em;text-transform:uppercase;color:var(--accent-text);margin-bottom:4px}
.hero-foot span{color:var(--muted);font-size:.9rem;line-height:1.45}
.tabs{margin-top:8px}
.tab-list{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:18px}
.tab-list button{min-height:44px;padding:8px 16px;border:var(--bd);border-radius:999px;background:transparent;color:var(--muted);font-weight:650}
.tab-list button[aria-selected=true]{background:var(--accent);color:var(--accent-ink);border-color:transparent}
.filter-bar{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 18px}
.filter-bar input{max-width:340px}
.shop-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));margin-top:18px}
.shop-card{padding:20px;display:grid;gap:8px;align-content:start}
.shop-card h3{font-size:1rem;color:var(--ink)}
.shop-card .price{font-weight:750;color:var(--accent-text);font-size:1.1rem}
.shop-card .btn{width:100%;justify-content:center}
.shop-cart{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin-top:14px;padding:14px 18px}
.shop-cart[hidden]{display:none}
.shop-cart-info{font-size:.9rem;color:var(--muted)}
.shop-cart-info strong{color:var(--ink)}
.shop-cart-actions{display:flex;gap:8px;flex-wrap:wrap}
.booking-card{padding:22px;display:flex;flex-wrap:wrap;gap:16px;align-items:center;justify-content:space-between;margin-top:18px}
.booking-card h3{font-size:1.1rem;color:var(--ink)}
.booking-card p{color:var(--muted);font-size:.92rem}
.faq{display:grid;gap:10px}
.faq details{padding:16px 18px;border:var(--bd);border-bottom-color:var(--ge);border-radius:var(--card-r);background:var(--p);box-shadow:var(--mat-shadow)}
.faq summary{cursor:pointer;font-weight:650;min-height:44px;display:flex;align-items:center}
.faq p{margin-top:10px;color:var(--muted)}
.review-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));margin-bottom:24px}
.review-card{padding:20px}
.review-card blockquote{font-size:1.05rem;color:var(--ink)}
.review-card cite{display:block;margin-top:10px;font-style:normal;font-size:.76rem;letter-spacing:.1em;text-transform:uppercase;color:var(--accent-text)}
.blog-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));margin-top:24px}
.blog-card{padding:20px}
.blog-card p{color:var(--muted)}
.player{margin-top:18px;padding:20px;display:grid;gap:12px}
.player h3{font-size:1rem;color:var(--ink)}
.player audio,.player video{width:100%;border-radius:12px}
.settings-panel{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:18px;padding:16px}
.settings-panel .foot-title{width:100%;margin:0}
.settings-panel button{min-height:44px;padding:8px 14px;border:var(--bd);border-radius:999px;background:transparent;color:var(--ink);font-weight:650}
.settings-panel button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
.art-gallery{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(180px,1fr))}
.art-card{min-height:190px;border-radius:var(--card-r);border:var(--bd);border-bottom-color:var(--ge);padding:18px;display:flex;align-items:flex-end;font-weight:750;color:var(--ink);background:radial-gradient(80% 70% at 20% 10%,color-mix(in srgb,var(--accent) 38%,transparent),transparent 66%),linear-gradient(145deg,var(--surface),var(--bg));box-shadow:var(--mat-shadow)}
.hours-list{display:grid;gap:6px;color:var(--muted)}
html.is-large{font-size:112.5%}
html.is-contrast{--muted:var(--ink);--line:currentColor}
body[data-tone=bold] h1{letter-spacing:-.05em}
body[data-tone=bold] .btn{font-weight:850}
body[data-tone=playful] .btn,body[data-tone=playful] .tab-list button{border-radius:999px}
body[data-tone=premium] .sec{padding-block:clamp(64px,10vw,120px)}
@media (min-width:760px){.top-row{display:flex;min-height:72px}.nav{order:2;flex:1;justify-content:center;margin:0}.hero-grid{grid-template-columns:minmax(0,1.03fr) minmax(0,.97fr)}.foot-grid{grid-template-columns:1.4fr 1fr 1fr;align-items:start}.contact-grid{grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr);align-items:start}}
:root{--mat-shadow:inset 0 1px 0 #ffffff66,inset 0 -1px 0 #00000073,0 1px 2px #00000059,0 12px 26px -14px #00000073,0 30px 60px -26px #0000008c}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.w,.wash span,.hero-art img,.ticker__track{animation:none!important}.js [data-reveal],.js .sec .glass,.js .sec :is(.faq details,.art-card,.gallery figure){opacity:1!important;translate:none!important;animation:none!important}.btn,button,.offer-link,.offer-card,.gallery figure,.gallery img{transition:none!important}.progress{display:none}.gallery figure{transform:none!important}}
${phoneCss}${proofCss}${nextCss}@media print{.top,.wash,.hero-art,.skip,.site-foot .foot-links,form{display:none!important}html,body{background:#fff!important;color:#111!important}.wrap{max-width:none;padding:0}.sec{padding:20px 0;border-color:#bbb;break-inside:avoid}}`;

  const script = `
(function(){var h=document.documentElement;
var reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
var reveal=document.querySelectorAll("[data-reveal],.sec .glass,.sec :is(.faq details,.art-card,.gallery figure)");
var counters=document.querySelectorAll("[data-count]");
function number(el,target){el.textContent=String(target).padStart(2,"0")}
function count(el){var target=Number(el.getAttribute("data-count"))||0;if(reduce||!window.requestAnimationFrame){number(el,target);return}var start=performance.now();function frame(now){var p=Math.min(1,(now-start)/620);var n=Math.round(target*(1-Math.pow(1-p,3)));number(el,n);if(p<1)requestAnimationFrame(frame)}requestAnimationFrame(frame)}
if(reduce||!("IntersectionObserver" in window)){reveal.forEach(function(el){el.classList.add("is-in")});counters.forEach(function(el){number(el,Number(el.getAttribute("data-count"))||0)})}else{if(window.CSS&&CSS.supports&&CSS.supports("animation-timeline: view()")&&reveal.length<=50&&!matchMedia("(pointer:coarse)").matches&&!/iP/.test(navigator.userAgent)){h.classList.add("reveal-ready")}else{h.classList.add("reveal-fallback");var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("is-in");io.unobserve(e.target)}})},{rootMargin:"0px 0px -8% 0px",threshold:.08});reveal.forEach(function(el){io.observe(el)})}var cio=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){count(e.target);cio.unobserve(e.target)}})},{threshold:.6});counters.forEach(function(el){cio.observe(el)})}
var mb=document.querySelector("[data-menu-toggle]"),mn=document.getElementById("site-nav");function sm(o){if(!mb||!mn)return;mb.setAttribute("aria-expanded",o?"true":"false");mn.toggleAttribute("data-open",o)}if(mb&&mn){mb.addEventListener("click",function(){sm(mb.getAttribute("aria-expanded")!=="true")});mn.addEventListener("click",function(e){if(e.target.closest&&e.target.closest("a"))sm(false)});document.addEventListener("keydown",function(e){if(e.key==="Escape")sm(false)})}
var nav=[].slice.call(document.querySelectorAll(".nav[data-nav] a")),secs=nav.map(function(a){var href=a.getAttribute("href")||"";if(href.charAt(0)!=="#")return null;try{return document.querySelector(href)}catch(e){return null}}).filter(Boolean);
function active(id){nav.forEach(function(a){if(a.getAttribute("href")==="#"+id){a.setAttribute("aria-current","true");try{a.scrollIntoView({inline:"center",block:"nearest"})}catch(e){}}else{a.removeAttribute("aria-current")}})}
if("IntersectionObserver" in window&&secs.length){var nio=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){active(e.target.id)}})},{rootMargin:"-42% 0px -52% 0px"});secs.forEach(function(el){nio.observe(el)})}
var wash=document.querySelector(".wash");
if(!reduce){document.addEventListener("pointermove",function(e){if(!wash)return;wash.style.setProperty("--wx",(e.clientX/Math.max(1,innerWidth)*100).toFixed(1)+"%");wash.style.setProperty("--wy",(e.clientY/Math.max(1,innerHeight)*100).toFixed(1)+"%")},{passive:true});
var cards=document.querySelectorAll("[data-tilt]");cards.forEach(function(card){function reset(){card.style.setProperty("--rx","0deg");card.style.setProperty("--ry","0deg")}card.addEventListener("pointermove",function(e){var r=card.getBoundingClientRect();var x=(e.clientX-r.left)/Math.max(1,r.width)-.5;var y=(e.clientY-r.top)/Math.max(1,r.height)-.5;card.style.setProperty("--ry",(x*6).toFixed(2)+"deg");card.style.setProperty("--rx",(-y*6).toFixed(2)+"deg")},{passive:true});card.addEventListener("pointerleave",reset);card.addEventListener("pointercancel",reset)});
if(matchMedia("(pointer:fine)").matches){document.querySelectorAll(".btn").forEach(function(btn){btn.addEventListener("pointermove",function(e){var r=btn.getBoundingClientRect();var x=(e.clientX-r.left-r.width/2)/Math.max(1,r.width)*8;var y=(e.clientY-r.top-r.height/2)/Math.max(1,r.height)*6;btn.style.setProperty("--mag-x",x.toFixed(1)+"px");btn.style.setProperty("--mag-y",y.toFixed(1)+"px")},{passive:true});btn.addEventListener("pointerleave",function(){btn.style.setProperty("--mag-x","0px");btn.style.setProperty("--mag-y","0px")})})}}
function imageFallback(img,fn){if(!img)return;function fail(){fn()}if(img.complete&&img.naturalWidth===0){fail()}else{img.addEventListener("error",fail,{once:true})}}
imageFallback(document.querySelector("[data-hero-img]"),function(){var box=document.querySelector("[data-hero-art]");if(box)box.classList.add("is-missing")});
document.querySelectorAll("[data-gallery-img]").forEach(function(img){imageFallback(img,function(){var fig=img.closest("figure");if(fig)fig.classList.add("is-missing")})});
var tabs=document.querySelectorAll("[data-tabs]");tabs.forEach(function(box){var buttons=box.querySelectorAll("[role=tab]");var panels=box.querySelectorAll("[role=tabpanel]");buttons.forEach(function(btn,i){btn.addEventListener("click",function(){buttons.forEach(function(b,j){b.setAttribute("aria-selected",i===j?"true":"false");b.tabIndex=i===j?0:-1});panels.forEach(function(p,j){p.hidden=i!==j})})})});
var filter=document.querySelector("[data-filter-input]");if(filter){var cards=document.querySelectorAll("[data-filter-item]");filter.addEventListener("input",function(){var q=filter.value.toLowerCase();cards.forEach(function(c){c.hidden=Boolean(q)&&c.textContent.toLowerCase().indexOf(q)===-1})})}
var settings=document.querySelector("[data-settings]");if(settings){settings.querySelectorAll("[data-setting]").forEach(function(btn){btn.addEventListener("click",function(){var key=btn.getAttribute("data-setting");var on=document.documentElement.classList.toggle(key);btn.setAttribute("aria-pressed",on?"true":"false")})})}
var player=document.querySelector("[data-player]");if(player){player.addEventListener("click",function(){var on=player.getAttribute("aria-pressed")!=="true";player.setAttribute("aria-pressed",on?"true":"false");var note=document.querySelector("[data-player-note]");if(note)note.hidden=!on})}
var gallerySlider=document.querySelector("[data-gallery-slider]");if(gallerySlider){var galleryTrack=gallerySlider.querySelector("[data-gallery-track]");var galleryPrev=gallerySlider.querySelector("[data-gallery-prev]");var galleryNext=gallerySlider.querySelector("[data-gallery-next]");function galleryStep(dir){var card=galleryTrack&&galleryTrack.querySelector("figure");var w=card?card.getBoundingClientRect().width+12:galleryTrack.clientWidth*.8;galleryTrack.scrollBy({left:dir*w,behavior:reduce?"auto":"smooth"})}if(galleryPrev)galleryPrev.addEventListener("click",function(){galleryStep(-1)});if(galleryNext)galleryNext.addEventListener("click",function(){galleryStep(1)})}
var cart=[],cartBox=document.querySelector("[data-cart]"),cartCount=document.querySelector("[data-cart-count]"),cartTotal=document.querySelector("[data-cart-total]");
function cartMoney(n){return n.toFixed(2).replace(".",",")+" €"}
function renderCart(){if(!cartBox)return;cartBox.hidden=cart.length===0;if(cartCount)cartCount.textContent=String(cart.length);if(cartTotal)cartTotal.textContent=cartMoney(cart.reduce(function(sum,item){return sum+item.price},0))}
document.querySelectorAll("[data-add]").forEach(function(btn){btn.addEventListener("click",function(){var raw=btn.getAttribute("data-price")||"";var m=raw.match(/[0-9]+(?:[.,][0-9]{1,2})?/);var price=m?Number(m[0].replace(",",".")):0;cart.push({name:btn.getAttribute("data-name")||"",price:price});renderCart()})});
var cartClear=document.querySelector("[data-cart-clear]");if(cartClear){cartClear.addEventListener("click",function(){cart=[];renderCart()})}
var contactForm=document.querySelector("[data-contact-form]");if(contactForm&&!contactForm.getAttribute("action")){contactForm.addEventListener("submit",function(e){e.preventDefault();var note=contactForm.querySelector("[data-form-note]");if(note){note.hidden=false;note.textContent=note.getAttribute("data-thanks")||"Thank you."}}) }
})();`;

  const facts = (section) => {
    const cards = [];
    if (section.prices?.length) {
      cards.push(`<div class="fact glass" data-tilt><h3>${pEscape(s.pricesLabel)}</h3>${section.prices.map((text) => `<p>${pEscape(text)}</p>`).join("")}</div>`);
    }
    const factHours = section.hours?.length ? section.hours : hours;
    if (factHours.length) {
      cards.push(`<div class="fact glass" data-tilt><h3>${pEscape(s.hours)}</h3>${factHours.map((text) => `<p>${pEscape(text)}</p>`).join("")}</div>`);
    }
    const factAddress = section.address || address;
    if (factAddress) cards.push(`<div class="fact glass" data-tilt><h3>${pEscape(s.address)}</h3><p>${pEscape(factAddress)}</p></div>`);
    // A contact card only when there is a real way to reach the owner.
    if (contactLine) cards.push(`<div class="fact glass" data-tilt><h3>${pEscape(s.contact)}</h3><p>${pEscape(contactLine)}</p></div>`);
    return cards.join("");
  };

  const blocks = finalSections.map((section, sectionIndex) => {
    const eyebrow = section.id === "about" ? "" : section.nav;
    const showEyebrow = Boolean(eyebrow) && pClean(eyebrow).toLowerCase() !== pClean(section.heading).toLowerCase();
    const number = String(sectionIndex + 1).padStart(2, "0");
    const head = `<div class="sec-head"><span class="sec-index" data-count="${sectionIndex + 1}" aria-hidden="true">${number}</span><div>${showEyebrow ? `<span class="eyebrow">${pEscape(eyebrow)}</span>` : ""}<h2>${pEscape(section.heading)}</h2></div></div>`;
    let body = "";
    let attrs = "";
    if (section.kind === "about") {
      body = `<div class="about-card glass">${section.paras.map((text) => `<p>${pEscape(text)}</p>`).join("")}</div>${section.quote ? `<div class="quote glass"><blockquote>“${pEscape(section.quote)}”</blockquote><cite>${pEscape(brandName)}</cite><p class="small">${pEscape(s.quoteNote)}</p></div>` : ""}`;
    }
    if (section.kind === "offer") {
      const introLine = section.more?.length === 1 && section.more[0].length < 110 ? `<p class="offer-lede">${pEscape(section.more[0])}</p>` : "";
      const more = section.more?.length && !introLine ? `<div class="sec-body offer-more">${section.more.map((text) => `<p>${pEscape(text)}</p>`).join("")}</div>` : "";
      const offerGrid = section.items.length
        ? `<div class="offer-grid">${section.items.map((item) => `<article class="offer-card glass" data-tilt data-filter-item><h3>${pEscape(item.title)}</h3><p>${pEscape(item.text)}</p>${item.price ? `<p class="offer-price">${pEscape(item.price)}</p>` : ""}</article>`).join("")}</div>`
        : "";
      const shopGrid = section.shop
        ? `<div class="shop-grid" data-shop>${(section.shopItems.length ? section.shopItems : section.items.map((item) => ({ name: item.title, price: item.price || s.askPrice }))).slice(0, 8).map((item) => `<article class="shop-card glass" data-filter-item><h3>${pEscape(item.name)}</h3><p class="price">${pEscape(item.price || s.askPrice)}</p><button class="btn btn-quiet" type="button" data-add data-name="${pEscape(item.name)}" data-price="${pEscape(item.price || s.askPrice)}">${pEscape(s.addToCart)}</button></article>`).join("")}</div><div class="shop-cart glass" data-cart hidden><div class="shop-cart-info"><strong>${pEscape(s.cart)}</strong> · <span data-cart-count>0</span> ${pEscape(s.cartItems)} · ${pEscape(s.cartTotal)} <span data-cart-total>0,00 €</span></div><div class="shop-cart-actions"><button class="btn btn-quiet" type="button" data-cart-clear>${pEscape(s.cartClear)}</button><a class="btn" href="#find">${pEscape(s.cartCheckout)}</a></div></div>`
        : "";
      const filterBar = section.filter
        ? `<div class="filter-bar"><label class="sr" for="offer-filter">${pEscape(s.searchOffers)}</label><input id="offer-filter" type="search" data-filter-input placeholder="${pEscape(s.searchOffers)}"></div>`
        : "";
      const booking = section.bookings
        ? `<div class="booking-card glass" data-book><div><h3>${pEscape(s.book)}</h3><p>${pEscape(s.bookLine)}</p></div><a class="btn" href="${pEscape(section.contactLinks[0]?.href || "#find")}">${pEscape(s.book)}</a></div>`
        : "";
      const navWord = /^(?:home|start|about|about us|contact|contact us|our products|our locations|menu|links|skip to content|email protected|\[email protected\])$/i;
      const offerLinks = links.filter((link) => !navWord.test(pClean(link.text)));
      const linksGrid = !section.items.length && !section.shop && offerLinks.length
        ? `<div class="offer-grid">${offerLinks.slice(0, 8).map((link) => `<a class="offer-link glass" href="${pEscape(pAbsolute(link.href))}"><span>${pEscape(link.text)}</span><span aria-hidden="true">→</span></a>`).join("")}</div>`
        : "";
      if (section.tabs) {
        const hoursList = `<ul class="hours-list">${(section.hours.length ? section.hours : hours.length ? hours : [s.faqWhenFallback]).map((text) => `<li>${pEscape(text)}</li>`).join("")}</ul>`;
        const visit = `${section.address ? `<p><strong>${pEscape(s.address)}</strong><br>${pEscape(section.address)}</p>` : `<p>${pEscape(s.faqWhereFallback)}</p>`}<div class="actions">${section.contactLinks.slice(0, 2).map((link) => `<a class="btn btn-quiet" href="${pEscape(link.href)}">${pEscape(link.text)}</a>`).join("")}${page.form?.action ? `<a class="btn" href="#find">${pEscape(s.contact)}</a>` : ""}</div>`;
        body = `<div class="tabs" data-tabs><div class="tab-list" role="tablist"><button type="button" role="tab" aria-selected="true" aria-controls="tab-offers" id="tab-offers-btn">${pEscape(s.offersTab)}</button><button type="button" role="tab" aria-selected="false" aria-controls="tab-hours" id="tab-hours-btn" tabindex="-1">${pEscape(s.hoursTab)}</button><button type="button" role="tab" aria-selected="false" aria-controls="tab-visit" id="tab-visit-btn" tabindex="-1">${pEscape(s.visitTab)}</button></div><div role="tabpanel" id="tab-offers" aria-labelledby="tab-offers-btn">${filterBar}${offerGrid}${shopGrid}${linksGrid}${more}</div><div role="tabpanel" id="tab-hours" aria-labelledby="tab-hours-btn" hidden>${hoursList}</div><div role="tabpanel" id="tab-visit" aria-labelledby="tab-visit-btn" hidden>${visit}</div></div>${booking}`;
      } else {
        body = `${introLine}${filterBar}${offerGrid}${shopGrid}${linksGrid}${more}${booking}`;
      }
    }
    if (section.kind === "facts") {
      const cards = facts(section);
      const fallback = !cards && !hours.length && !address
        ? `<div class="fact glass"><h3>${pEscape(s.hours)}</h3><p>${pEscape(s.faqWhenFallback)}</p></div>`
        : "";
      body = `<div class="facts">${cards}${fallback}</div>`;
    }
    if (section.kind === "gallery") {
      const gallery = section.images.length
        ? `<div class="gallery-wrap" data-gallery-slider><div class="gallery" data-gallery-track>${section.images.map((img) => `<figure data-tilt><img src="${pEscape(img.src)}" alt="${pEscape(img.alt)}" ${pImageAttrs(img, { aspect: 4 / 3 })} data-gallery-img>${img.alt ? `<figcaption>${pEscape(img.alt)}</figcaption>` : ""}</figure>`).join("")}</div><div class="gallery-nav"><button type="button" data-gallery-prev aria-label="${pEscape(s.prevPhoto)}">←</button><button type="button" data-gallery-next aria-label="${pEscape(s.nextPhoto)}">→</button></div></div>`
        : `<div class="art-gallery" data-gallery>${(offerTitles.length ? offerTitles : [s.about, s.offers, s.find]).slice(0, 3).map((title, index) => `<div class="art-card" style="--i:${index}"><span>${pEscape(title)}</span></div>`).join("")}</div>`;
      body = `${gallery}${section.player ? pMediaHtml(page, s) : ""}`;
    }
    if (section.kind === "faq") {
      const reviews = section.reviews.length
        ? `<div class="review-grid">${section.reviews.map((text) => `<article class="review-card glass"><blockquote>“${pEscape(text)}”</blockquote><cite>${pEscape(brandName)}</cite></article>`).join("")}</div>`
        : "";
      const blog = section.blog
        ? `<div class="blog-grid" data-blog>${(section.story.length ? section.story : [pTypeLine(page, s)]).slice(0, 3).map((text, index) => `<article class="blog-card glass"><p class="eyebrow">${pEscape(s.news)} ${index + 1}</p><p>${pEscape(text)}</p></article>`).join("")}</div>`
        : "";
      body = `${reviews}<div class="faq">${section.faq}</div>${blog}<p class="small">${pEscape(s.faqNote)}</p>`;
    }
    if (section.kind === "contact") {
      const contact = pContactLinks(links);
      const fields = section.fields.length
        ? section.fields
        : [{ label: "Name", type: "text", name: "name" }, { label: "Email", type: "email", name: "email" }, { label: "Message", type: "textarea", name: "message" }];
      const mail = contact.find((link) => /^mailto:/i.test(link.href));
      const action = page.form?.action || mail?.href || "";
      const method = page.form?.action ? page.form.method : "post";
      const form = `<form data-contact-form${action ? ` action="${pEscape(action)}" method="${pEscape(method)}" enctype="text/plain"` : ""}>${fields.map((field, index) => {
        const id = `f${index + 1}`;
        const req = field.required ? " required" : "";
        let input = `<input id="${id}" type="${["email", "tel", "number", "date", "search", "url", "text"].includes(field.type) ? field.type : "text"}"${field.name ? ` name="${pEscape(field.name)}"` : ""}${field.placeholder ? ` placeholder="${pEscape(field.placeholder)}"` : ""}${req}>`;
        if (field.type === "textarea") input = `<textarea id="${id}"${field.name ? ` name="${pEscape(field.name)}"` : ""}${field.placeholder ? ` placeholder="${pEscape(field.placeholder)}"` : ""}${req}></textarea>`;
        if (field.type === "select") input = `<select id="${id}"${field.name ? ` name="${pEscape(field.name)}"` : ""}${req}>${(field.options || []).map((option) => `<option value="${pEscape(option.value)}">${pEscape(option.text || option.value)}</option>`).join("")}</select>`;
        const clearLabel = pClean(field.label);
        return `<div class="field">${clearLabel ? `<label for="${id}">${pEscape(clearLabel)}</label>` : ""}${input}</div>`;
      }).join("")}<button type="submit">${pEscape(s.send)}</button><p class="small" data-form-note hidden data-thanks="${pEscape(s.thanks)}"></p></form>`;
      const settingsPanel = section.settings
        ? `<div class="settings-panel glass" data-settings><p class="foot-title">${pEscape(s.settings)}</p><button type="button" data-setting="is-large" aria-pressed="false">${pEscape(s.larger)}</button><button type="button" data-setting="is-contrast" aria-pressed="false">${pEscape(s.contrast)}</button></div>`
        : "";
      body = `<div class="contact-grid"><div class="contact-list">${contact.map((link) => `<a href="${pEscape(link.href)}"><span aria-hidden="true">${/^tel:/i.test(link.href) ? `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 4h3l2 5-2 1a11 11 0 0 0 5 5l1-2 5 2v3a2 2 0 0 1-2 2C10 20 4 14 4 5a2 2 0 0 1 2-2Z"/></svg>` : `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>`}</span>${pEscape(link.text)}<span aria-hidden="true">→</span></a>`).join("")}${address ? `<p><strong>${pEscape(s.address)}</strong><br>${pEscape(address)}</p>` : ""}${hours.length ? `<p><strong>${pEscape(s.hours)}</strong><br>${hours.map(pEscape).join("<br>")}</p>` : ""}${contactLinks.length ? "" : `<a href="${pEscape(page.url || "#main")}">${pEscape(s.original)}</a>`}</div>${form}</div>${settingsPanel}`;
    }
    if (section.kind === "offer") attrs = `${section.shop ? " data-shop" : ""}${section.bookings ? " data-book" : ""}${section.tabs ? " data-tabs-section" : ""}${section.filter ? " data-filter" : ""}`;
    if (section.kind === "gallery") attrs = " data-gallery";
    if (section.kind === "faq" && section.blog) attrs = " data-blog";
    if (section.kind === "contact" && section.settings) attrs = " data-settings";
    return `<section class="sec" id="${section.id}"${attrs} data-reveal aria-labelledby="${section.id}-title"><div class="wrap">${head.replace("<h2>", `<h2 id="${section.id}-title">`)}${body}</div></section>`;
  }).join("");

  // A wide banner often has the owner's logo baked into one side. Show all of it.
  const wideHero = Boolean(image && image.width && image.height && image.width / image.height > 1.55);
  const heroMedia = image
    ? `<div class="hero-art hero-art--photo${wideHero ? " hero-art--wide" : ""}" data-hero-art><img src="${pEscape(image.src)}" alt="${pEscape(image.alt)}" ${pImageAttrs(image, { hero: true, aspect: 3 / 2 })} data-hero-img><span class="hero-tag">${pEscape(pHost(page) || brandName)}</span></div>`
    : `<div class="hero-art" data-hero-art aria-hidden="true"><span class="hero-tag">${pEscape(brandName)}</span><span class="hero-mono">${pEscape(pInitial(brandName))}</span></div>`;
  const tickerTitles = (offerList.length ? offerList.map((item) => item.title) : offers).slice(0, 3);
  const tickerItem = (title) => `<span class="ticker__item"><span aria-hidden="true">✦</span>${pEscape(title)}</span>`;
  const ticker = tickerTitles.length
    ? `<div class="offer-strip" aria-label="${pEscape(s.offers)}"><div class="ticker"><div class="ticker__track">${tickerTitles.map(tickerItem).join("")}${tickerTitles.map(tickerItem).join("")}</div></div></div>`
    : "";
  const proofHtml = proof
    ? `<p class="hero-proof" data-proof>${pEscape(proof.text)}${proof.name && !proof.text.includes(proof.name) ? ` — <b>${pEscape(proof.name)}</b>` : ""}</p>`
    : "";
  const nextBlock = nextSteps.length
    ? `<div class="next glass" data-next><h2>${pEscape(s.next)}</h2><ol>${nextSteps.map((step, index) => `<li><b aria-hidden="true">${index + 1}.</b><span>${pEscape(step)}</span></li>`).join("")}</ol></div>`
    : "";

  const html = `<!doctype html>
<html lang="${pEscape(lang)}" data-style="${style}" data-eyebrow="${chrome.eyebrow}" data-nav="${chrome.nav}" data-foot="${chrome.foot}" class="js">
<head>
<meta charset="utf-8">
<title>${pEscape(title)}</title>
<meta name="description" content="${pEscape(description)}">
${shareMetaTags({ title, description, siteName: brandName, url: canonicalUrl })}
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark light">
<meta name="generator" content="Uplift ${pEscape(options.version || UPLIFT_VERSION)}">
${schema ? `${schema}\n` : ""}<meta name="uplift:answers" content="${pEscape(JSON.stringify(answers))}">
<meta name="uplift:features" content="${pEscape(JSON.stringify(detected.map((item) => item.kind)))}">
<style>${`${root}${DESIGN_SYSTEM_CSS}${styleCss}${css}`.replace(/\n+/g, "").replace(/rgba\((\d+),(\d+),(\d+),([\d.]+)\)/g, (_, r, g, b, a) => "#" + [r, g, b, Math.round(Number(a) * 255)].map((n) => Number(n).toString(16).padStart(2, "0")).join("")).replace(/,\s+/g, ",").replace(/transparent/g, "#0000")}</style>
<noscript><style>.js [data-reveal],.w{opacity:1!important;transform:none!important}</style></noscript>
</head>
<body data-tone="${pEscape(answers.tone)}">
<a class="skip" href="#main">${pEscape(s.skip)}</a>
<div class="wash" aria-hidden="true"><span></span><span></span></div>
<div class="progress" aria-hidden="true"><span></span></div>
<header class="top"><div class="wrap top-row">
<a class="brand" href="#main">${logoMark}<span>${pEscape(brandName)}</span></a>
${phone ? `<a class="btn btn-quiet head-call" href="${pEscape(phone.href)}" aria-label="${pEscape(`${s.call} ${phone.text}`)}">${pEscape(phone.text)}</a>` : ""}
<button class="menu-toggle btn btn-quiet" type="button" data-menu-toggle aria-expanded="false" aria-controls="site-nav">${pEscape(s.navToggle || s.nav)}</button>
<nav class="nav" id="site-nav" data-nav aria-label="${pEscape(s.nav)}">${nav}</nav>
</div></header>
<main id="main">
<section class="hero" aria-labelledby="hero-title"><div class="wrap"><div class="hero-grid"><div>
<p class="eyebrow">${pEscape(brandName)}</p>
<h1 id="hero-title">${heroWords}</h1>
<p class="hero-lede">${pEscape(intro)}</p>
<div class="actions"><a class="btn" href="${pEscape(pAbsolute(action.href))}">${pEscape(primaryText)}</a>${secondary ? `<a class="btn btn-quiet" href="#${secondary.id}">${pEscape(s.see)}</a>` : ""}${proofHtml}</div>
${nextBlock}
${quickFacts ? `<div class="quick-facts">${quickFacts}</div>` : ""}
</div>${heroMedia}</div>${heroFoot}</div></section>
${ticker}
${blocks}
</main>
<footer class="site-foot"><div class="wrap"><div class="foot-grid">
<div><p class="foot-brand">${pEscape(brandName)}</p><p>${pEscape(description)}</p></div>
<div><p class="foot-title">${pEscape(s.contact)}</p><div class="foot-links">${contactLinks.map((link) => `<a href="${pEscape(link.href)}">${pEscape(link.text)}</a>`).join("")}${address ? `<p>${pEscape(address)}</p>` : ""}${hours.length ? `<p>${hours.map(pEscape).join(" · ")}</p>` : ""}</div></div>
<div><p class="foot-title">${pEscape(s.nav)}</p><div class="foot-links">${legalLinks.length ? legalLinks.map((link) => `<a href="${pEscape(pAbsolute(link.href))}">${pEscape(link.text)}</a>`).join("") : `<a href="${pEscape(page.url || "#main")}">${pEscape(s.original)}</a>`}<a href="accessibility.html">${pEscape(s.accessibility)}</a></div></div>
</div><p class="small">${pEscape(s.footer)} · ${pEscape(s.built)}</p></div></footer>
${phone ? `<a class="btn call-bar" href="${pEscape(phone.href)}" data-call-bar aria-label="${pEscape(`${s.call} ${phone.text}`)}">${pEscape(s.call)}</a>` : ""}
<script>${script.replace(/\n+/g, "")}</script>
</body>
</html>`;
  return { html: normalizeImagesHtml(normalizeHeadingsHtml(html), { baseUrl: page.url || page.finalUrl || "", dimensions: pDimensionMap(page, logo, options.imageDimensions), report: options.imageReport || null, skipSized: false }), title, description, engine: options.engine || "rules", brand: { ...brand, name: brandName } };
}

// The chrome varies a little per site, so two rebuilds do not look the same.
// The structure stays: headline, one picture, one button, readable text.
function pChrome(page, brandName) {
  const seed = [...String(page.host || brandName || "site")].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 9973, 7);
  return {
    eyebrow: ["plain", "rule", "pill"][seed % 3],
    nav: seed % 2 ? "two" : "one",
    foot: (seed >> 1) % 2 ? "two" : "three",
  };
}

function pHeroAction(page, s, phone = null) {
  if (phone) return { href: phone.href, text: s.call };
  const links = page.links || [];
  if (page.fields?.length) return { href: "#find", text: s.call };
  const preferred = links.find((link) => /kontakt|contact|termin|buchen|book|anfrage|request|preis|price|leistung|service|shop|menu|karte/i.test(link.text));
  if (preferred) return { href: preferred.href, text: preferred.text };
  const direct = links.find((link) => /^(tel|mailto):/i.test(link.href));
  if (direct) return { href: direct.href, text: /^tel:/i.test(direct.href) ? s.call : s.email };
  return { href: "#find", text: s.call };
}
