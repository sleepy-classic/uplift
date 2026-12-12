// Uplift — the plans, in one place. Prices, monthly upgrade limits and the
// features that change what a person may do with a page. The browser copy in
// docs/assets/js/plans.js carries the same values; tests keep them together.

export const PLAN_ORDER = ["free", "premium", "max"];
export const CODE_PRICE = 19;
export const CURRENCY = "EUR";

export const PLANS = {
  free: {
    id: "free",
    name: "Free",
    price: 0,
    priceLine: "0 €",
    cadence: "forever",
    limit: 1,
    badge: true,
    code: false,
    allBuilder: false,
    research: false,
    autoRebuild: false,
    seats: 1,
    forWhom: {
      en: "For one page you want to look at first.",
      de: "Für eine Seite, die Sie zuerst ansehen wollen.",
    },
  },
  premium: {
    id: "premium",
    name: "Premium",
    price: 24.99,
    priceLine: "24.99 €",
    cadence: "month",
    limit: 5,
    badge: false,
    code: true,
    allBuilder: true,
    research: false,
    autoRebuild: false,
    seats: 1,
    forWhom: {
      en: "For a shop that changes its page every week.",
      de: "Für einen Laden, der seine Seite jede Woche ändert.",
    },
  },
  max: {
    id: "max",
    name: "Max",
    price: 49.99,
    priceLine: "49.99 €",
    cadence: "month",
    limit: null,
    badge: false,
    code: true,
    allBuilder: true,
    research: true,
    autoRebuild: true,
    seats: 3,
    forWhom: {
      en: "For a team with many pages and no time to watch them.",
      de: "Für ein Team mit vielen Seiten und wenig Zeit.",
    },
  },
};

export const PLAN_FEATURES = [
  "badge",
  "code",
  "allBuilder",
  "research",
  "autoRebuild",
  "seats",
];

export function normalizePlan(value) {
  const key = String(value || "").trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(PLANS, key) ? key : "free";
}

export function planFor(value) {
  return PLANS[normalizePlan(value)];
}

export function planName(value) {
  return planFor(value).name;
}

export function planLimit(value) {
  return planFor(value).limit;
}

export function canUse(value, feature) {
  const plan = planFor(value);
  if (feature === "seats") return plan.seats;
  return Boolean(plan[feature]);
}

export function monthKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** The one clear line under the account name and on the result page. */
export function usageLine(value, used = 0, lang = "en") {
  const plan = planFor(value);
  const count = Math.max(0, Number(used) || 0);
  if (plan.limit === null) {
    return lang === "de"
      ? "Max: unbegrenzte Upgrades in diesem Monat."
      : "Max: unlimited upgrades this month.";
  }
  const left = Math.max(0, plan.limit - count);
  if (lang === "de") {
    if (left === 0) {
      return plan.id === "free"
        ? "Free: 1 von 1 Upgrade diesen Monat genutzt. Premium gibt Ihnen 5."
        : `Premium: ${count} von ${plan.limit} Upgrades genutzt. Max hebt das Limit auf.`;
    }
    return plan.id === "free"
      ? `Free: ${count} von 1 Upgrade diesen Monat genutzt. Premium gibt Ihnen 5.`
      : `Premium: ${count} von ${plan.limit} Upgrades diesen Monat genutzt.`;
  }
  if (left === 0) {
    return plan.id === "free"
      ? "Free: 1 of 1 upgrade used this month. Premium gives you 5."
      : `Premium: ${count} of ${plan.limit} upgrades used. Max removes the limit.`;
  }
  return plan.id === "free"
    ? `Free: ${count} of 1 upgrade used this month. Premium gives you 5.`
    : `Premium: ${count} of ${plan.limit} upgrades used this month.`;
}

export function limitReached(value, used = 0) {
  const limit = planLimit(value);
  return limit !== null && Number(used) >= limit;
}

export function remaining(value, used = 0) {
  const limit = planLimit(value);
  return limit === null ? null : Math.max(0, limit - (Number(used) || 0));
}

/** The industry checklist for the Max research report. */
export const RESEARCH_CHECKLISTS = {
  gastronomie: {
    en: [
      "Menu or offer above the fold, with prices",
      "Opening hours and a phone number a thumb can tap",
      "Three real photos of the room, the food and the people",
      "Allergens, vegetarian and vegan lines in plain words",
      "A booking or order step that works on a phone",
    ],
    de: [
      "Speisekarte oder Angebot sofort sichtbar, mit Preisen",
      "Öffnungszeiten und eine Telefonnummer zum Antippen",
      "Drei echte Fotos von Raum, Essen und Menschen",
      "Allergene, vegetarisch und vegan in klaren Worten",
      "Reservieren oder bestellen, das auf dem Handy funktioniert",
    ],
  },
  handwerk: {
    en: [
      "The trade and the service area in the first line",
      "A call-out number and a clear response time",
      "Fixed prices or a price range before the visit",
      "Proof: three recent jobs with photos",
      "A quote form with only the fields you need",
    ],
    de: [
      "Gewerk und Einsatzgebiet in der ersten Zeile",
      "Notdienstnummer und klare Reaktionszeit",
      "Festpreise oder Preisrahmen vor dem Termin",
      "Belege: drei aktuelle Arbeiten mit Fotos",
      "Angebotsformular mit nur den nötigen Feldern",
    ],
  },
  friseur: {
    en: [
      "Price list for cut, colour and care",
      "Online booking with real open slots",
      "Before-and-after photos of real clients",
      "The team, with names and specialities",
      "Cancellation and late rules in one short block",
    ],
    de: [
      "Preisliste für Schnitt, Farbe und Pflege",
      "Online-Termin mit echten freien Zeiten",
      "Vorher-nachher-Fotos von echten Kundinnen",
      "Das Team, mit Namen und Schwerpunkten",
      "Absage- und Verspätungsregeln in einem kurzen Block",
    ],
  },
  praxis: {
    en: [
      "The practice type and the treatments in plain words",
      "Opening hours, phone and a map a thumb can use",
      "Insurance and private patient lines",
      "The team, with qualifications and languages",
      "A new-patient step with no long form",
    ],
    de: [
      "Praxisart und Behandlungen in klaren Worten",
      "Öffnungszeiten, Telefon und eine Karte für den Daumen",
      "Kassen- und Privatpatienten klar getrennt",
      "Das Team, mit Qualifikationen und Sprachen",
      "Ein Schritt für neue Patienten ohne langes Formular",
    ],
  },
  shop: {
    en: [
      "Three best products with real prices",
      "Shipping, returns and delivery time in one line",
      "Photos that show size, material and colour",
      "A cart that works without an account",
      "A contact address and a real imprint",
    ],
    de: [
      "Drei beste Produkte mit echten Preisen",
      "Versand, Rückgabe und Lieferzeit in einer Zeile",
      "Fotos, die Größe, Material und Farbe zeigen",
      "Ein Warenkorb, der ohne Konto funktioniert",
      "Kontaktadresse und ein echtes Impressum",
    ],
  },
};

export function researchChecklist(category, lang = "en") {
  const key = Object.prototype.hasOwnProperty.call(RESEARCH_CHECKLISTS, category) ? category : "shop";
  return RESEARCH_CHECKLISTS[key][lang === "de" ? "de" : "en"];
}

/** Three same-kind places to look at. They open a search, never a copied page. */
export const RESEARCH_LINKS = {
  gastronomie: {
    en: "restaurant website examples",
    de: "Restaurant Website Beispiele",
  },
  handwerk: {
    en: "tradesman website examples",
    de: "Handwerker Website Beispiele",
  },
  friseur: {
    en: "hair salon website examples",
    de: "Friseur Website Beispiele",
  },
  praxis: {
    en: "medical practice website examples",
    de: "Arztpraxis Website Beispiele",
  },
  shop: {
    en: "small shop website examples",
    de: "Laden Website Beispiele",
  },
};

export function researchLinks(category, lang = "en") {
  const key = Object.prototype.hasOwnProperty.call(RESEARCH_LINKS, category) ? category : "shop";
  const query = RESEARCH_LINKS[key][lang === "de" ? "de" : "en"];
  return [1, 2, 3].map((n) => ({
    label: lang === "de" ? `Beispiel ${n}` : `Example ${n}`,
    url: `https://www.google.com/search?q=${encodeURIComponent(`${query} ${n}`)}`,
  }));
}

export const PRICING_FAQ = [
  { key: "cancel" },
  { key: "refund" },
  { key: "site" },
  { key: "code" },
  { key: "hosting" },
  { key: "domain" },
  { key: "limit" },
  { key: "month" },
];
