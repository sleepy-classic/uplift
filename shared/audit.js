// Uplift — audit rules. A real, rule-based audit of one HTML page.
// No model, no browser, no dependencies. Runs in Deno (edge function) and Node (tests).
// Every finding has a severity (high, medium, low) and one plain-English line
// about why it matters and one about what to do.

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 };

const ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  hellip: "…", copy: "©", reg: "®", euro: "€", laquo: "«", raquo: "»", szlig: "ß",
  auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä", Ouml: "Ö", Uuml: "Ü",
};

export function decodeEntities(text) {
  return String(text)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => safeCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => safeCodePoint(parseInt(dec, 10)))
    .replace(/&([a-z][a-z0-9]+);/gi, (match, name) => ENTITIES[name] ?? ENTITIES[name.toLowerCase()] ?? match);
}

function safeCodePoint(code) {
  if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return "";
  try {
    return String.fromCodePoint(code);
  } catch {
    return "";
  }
}

/** Read the attributes of one tag into a lowercase map. */
export function parseAttributes(tag) {
  const attrs = {};
  const body = String(tag).replace(/^<\s*[a-z0-9-]+/i, "").replace(/\/?>$/, "");
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(body))) {
    const name = m[1].toLowerCase();
    const value = m[3] ?? m[4] ?? m[5] ?? "";
    if (!(name in attrs)) attrs[name] = decodeEntities(value).trim();
  }
  return attrs;
}

export function stripTags(html) {
  return String(html)
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|template|svg|head)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ");
}

export function countWords(text) {
  const clean = decodeEntities(String(text)).replace(/\s+/g, " ").trim();
  if (!clean) return 0;
  const words = clean.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu);
  return words ? words.length : 0;
}

/** Find the first phone number in plain text, without times, prices or dates. */
export function findPhoneNumber(text) {
  const clean = decodeEntities(String(text ?? "")).replace(/[\u00a0\u202f]/g, " ");
  for (const match of clean.matchAll(/(?:\+|00)?\d(?:[\d \t().\/-]{5,}\d)/g)) {
    // A GST/VAT ID such as DE123456789 is not a phone number.
    if (match.index > 0 && /[A-Za-z]/.test(clean[match.index - 1])) continue;
    const value = match[0].replace(/\s+/g, " ").trim();
    const digits = value.replace(/\D+/g, "");
    if (digits.length < 7 || digits.length > 18) continue;
    if (/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/.test(value) || /^\d{4}[-/]\d{4}$/.test(value)) continue;
    if (/(?:€|eur|chf|\$|£)/i.test(value)) continue;
    return value;
  }
  return "";
}

function metaTags(html) {
  return String(html).match(/<meta\b[^>]*>/gi) || [];
}

function findMeta(html, key) {
  for (const tag of metaTags(html)) {
    const attrs = parseAttributes(tag);
    const name = (attrs.name || attrs.property || "").toLowerCase();
    if (name === key) return attrs.content ?? "";
  }
  return null;
}

function countScripts(html) {
  return (String(html).match(/<script\b/gi) || []).length;
}

/** Does the page show its content without running JavaScript? */
export function checkNoJavaScript(html, bodyWords) {
  const source = String(html);
  const noscript = source.match(/<noscript\b[^>]*>([\s\S]*?)<\/noscript>/i);
  const noscriptWords = noscript ? countWords(stripTags(noscript[1])) : 0;
  const appShell = /<div[^>]+id\s*=\s*["'](root|app|__next|___gatsby)["'][^>]*>\s*<\/div>/i.test(source);
  const scripts = countScripts(source);
  // A page with no script at all always works without JavaScript. An empty app
  // shell, or a page made of many scripts and almost no text, does not.
  let works = true;
  if (appShell && bodyWords < 60) works = false;
  else if (scripts === 0 || bodyWords >= 60 || noscriptWords >= 60) works = true;
  else if (scripts >= 3 && bodyWords < 40) works = false;
  return {
    works,
    bodyWords,
    scripts,
    noscriptWords,
    hint: works
      ? "The main text is in the HTML."
      : appShell
        ? "The page ships an empty app container and fills it with JavaScript."
        : "Almost no text is in the HTML; the page fills itself with JavaScript.",
  };
}

function deduction(findings, finding) {
  findings.push(finding);
  return finding.points;
}

/* ---------- found by Google: honest, page-only checks ---------- */

const FOUND_BY_GOOGLE_ID = "found-by-google";
const FOUND_BY_GOOGLE_NOTE = "Google says there is no way to pay for a better local ranking.";

const LOCAL_BUSINESS_TYPES = new Set([
  "Restaurant", "Bakery", "CafeOrCoffeeShop", "BarOrPub", "Brewery", "FastFoodRestaurant",
  "IceCreamShop", "FoodEstablishment", "HairSalon", "BeautySalon", "BarberShop", "NailSalon",
  "DaySpa", "Spa", "TattooParlor", "Plumber", "Electrician", "RoofingContractor",
  "HVACBusiness", "HousePainter", "Locksmith", "MovingCompany", "GeneralContractor",
  "HomeAndConstructionBusiness", "Dentist", "Physician", "Optician", "MedicalClinic",
  "Pharmacy", "VeterinaryCare", "Store", "ClothingStore", "ShoeStore", "JewelryStore",
  "Florist", "BookStore", "HardwareStore", "GroceryStore", "Supermarket", "ConvenienceStore",
  "ElectronicsStore", "FurnitureStore", "BikeStore", "AutoRepair", "AutoDealer", "Hotel",
  "BedAndBreakfast", "Motel", "Resort", "LodgingBusiness", "LegalService", "Attorney",
  "AccountingService", "RealEstateAgent", "TravelAgency", "InsuranceAgency",
  "BankOrCreditUnion", "DryCleaningOrLaundry", "ChildCare",
]);
const GENERIC_BUSINESS_TYPES = new Set([
  "LocalBusiness", "Organization", "Place", "Thing", "Corporation", "NGO",
  "EducationalOrganization", "GovernmentOrganization", "SportsOrganization", "OnlineBusiness",
  "ProfessionalService", "FoodEstablishment", "HomeAndConstructionBusiness", "LodgingBusiness",
  "FinancialService", "MedicalBusiness", "HealthAndBeautyBusiness",
]);

const STOCK_PHOTO_RE = /(?:unsplash|pexels|pixabay|shutterstock|istockphoto|gettyimages|adobestock|depositphotos|dreamstime|123rf|freepik|envato|alamy|zoonar|loremflickr|placehold|placehold\.co|picsum|dummyimage|fakeimg|stock[-_ ]?(?:photo|image|foto)|placeholder|ai[-_ ]?generated|generated|midjourney|dall[-_ ]?e|stable[-_ ]?diffusion|sdxl|\bflux\b|firefly)/i;
const REAL_PHOTO_RE = /\b(?:our|ours|my|unser|unsere|unseren|mein|meine|nuestro|nuestra|notre|nos|bizim|ekibimiz|team|staff|mitarbeiter|inhaber|chef|customer|kunde|workshop|werkstatt|atelier|baustelle|worksite|handmade|hausgemacht|selbst|practice|praxis)\b/i;
const GENERIC_PHOTO_ALT_RE = /^(?:image|img|photo|picture|bild|foto|fotograf|logo|untitled|banner|hero)$/i;

const GENERIC_NAME_RE = /^(?:home|start|startseite|willkommen|welcome|bienvenue|inicio|ho(?:ş|s) geldiniz|kontakt|contact|about|about us|(?:ü|u)ber uns|angebot|services?|menu|speisekarte|shop|online shop)$/i;

const NON_TOWN_SEGMENTS = new Set([
  "about", "about-us", "contact", "contact-us", "services", "service", "leistungen",
  "angebot", "products", "product", "produkte", "pricing", "prices", "preise",
  "team", "gallery", "galerie", "faq", "blog", "news", "home", "index", "menu",
  "speisekarte", "booking", "book", "termin", "careers", "jobs", "privacy",
  "datenschutz", "impressum", "terms", "agb", "portfolio", "projects", "projekte",
  "work", "arbeiten", "shop", "store", "login", "account", "search", "sitemap",
]);
const LOCATION_SEGMENTS = new Set([
  "locations", "location", "standorte", "standort", "orte", "filialen", "cities", "city",
  "ciudades", "ciudad", "villes", "ville", "sehirler", "sehir", "plaatsen", "plaats",
]);
const SERVICE_TOKENS_RE = /\b(?:plumber|plumbing|roofer|roofing|electrician|electrical|dentist|dental|salon|hairdresser|hair|barber|lawyer|attorney|cleaner|cleaning|painter|painting|builder|building|moving|removals|repair|repairs|service|services|notdienst|dachdecker|klempner|elektriker|zahnarzt|friseur|anwalt|reinigung|maler|handwerk|umzug|fotograf|photographer|physio|physiotherapy|doctor|arzt|clinic|klinik|restaurant|cafe|bakery|b(?:ä|a)ckerei|shop|laden|immobilien|realtor|agent|agency)\b/i;

function plainText(html) {
  return decodeEntities(stripTags(html)).replace(/\s+/g, " ").trim();
}

function normalizeForMatch(text) {
  return decodeEntities(String(text ?? ""))
    .replace(/[\u2019']/g, "'")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function schemaTypesOf(node) {
  const value = node && typeof node === "object" ? node["@type"] : null;
  const list = Array.isArray(value) ? value : value ? [value] : [];
  return list.map((type) => String(type).split(/[\/#:]/).pop().trim()).filter(Boolean);
}

function readJsonLdNodes(source) {
  const nodes = [];
  let invalid = 0;
  const scripts = String(source).match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) || [];
  for (const script of scripts) {
    if (!/\btype\s*=\s*["']?application\/ld\+json/i.test(script)) continue;
    const inner = script.replace(/^<script\b[^>]*>/i, "").replace(/<\/script>$/i, "").trim();
    if (!inner) continue;
    try {
      const parsed = JSON.parse(inner);
      const stack = [parsed];
      while (stack.length) {
        const item = stack.pop();
        if (!item) continue;
        if (Array.isArray(item)) {
          for (const entry of item) stack.push(entry);
          continue;
        }
        if (typeof item !== "object") continue;
        if (item["@graph"]) stack.push(item["@graph"]);
        nodes.push(item);
      }
    } catch {
      invalid += 1;
    }
  }
  return { nodes, invalid };
}

function hasPlainStreetAddress(text) {
  const streetWords = "street|st\\.?|road|rd\\.?|avenue|ave\\.?|boulevard|blvd\\.?|lane|ln\\.?|drive|dr\\.?|way|place|pl\\.?|square|sq\\.?|court|ct\\.?|highway|hwy|rue|chemin|quai|calle|avenida|avda\\.?|plaza|paseo|carrer|via|viale|piazza|corso|caddesi|cad\\.?|sokak|sok\\.?|mahallesi|mah\\.?|bulvar(?:\u0131|i)|cadde";
  const streetSuffix = "stra(?:\u00df|ss)e|strasse|str\\.?|weg|allee|platz|gasse|ring|damm|ufer|steig";
  const patterns = [
    new RegExp(`\\b[\\p{L}][\\p{L}.'\u2019-]*(?:${streetSuffix})\\s*\\d{1,5}[a-z]?\\b`, "iu"),
    new RegExp(`\\b\\d{1,5}[a-z]?(?:\\s+[\\p{L}][\\p{L}.'\u2019-]*){0,5}\\s+(?:${streetWords})\\b`, "iu"),
    new RegExp(`\\b\\d{1,5}[a-z]?\\s+(?:${streetWords})\\s+[\\p{L}][\\p{L}.'\u2019-]*(?:\\s+[\\p{L}][\\p{L}.'\u2019-]*){0,4}\\b`, "iu"),
    new RegExp(`\\b[\\p{L}][\\p{L}.'\u2019-]*(?:\\s+[\\p{L}][\\p{L}.'\u2019-]*){0,3}\\s+(?:${streetWords})\\s*\\d{1,5}[a-z]?\\b`, "iu"),
  ];
  if (patterns.some((re) => re.test(text))) return true;
  return /\b(?:address|adresse|anschrift|direcci(?:\u00f3|o)n|adres)\s*[:\uff1a]\s*[^.;\n]{5,}/iu.test(text) && /\d/.test(text);
}

function checkNapPlainText({ visibleText, title, bodyHtml, schemaNames }) {
  const h1 = bodyHtml.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const h1Text = h1 ? plainText(h1[1]) : "";
  const titleLead = String(title || "").split(/\s+(?:\||\u2014|\u2013|\u00b7|\u2022|-)\s+|:\s+/)[0].trim();
  const visibleNorm = normalizeForMatch(visibleText);
  const names = [titleLead, h1Text, ...(schemaNames || [])]
    .map((value) => String(value || "").trim())
    .filter((value) => value.length >= 2 && !GENERIC_NAME_RE.test(value));
  const hasName = names.some((name) => visibleNorm.includes(normalizeForMatch(name)));
  const hasAddress = hasPlainStreetAddress(visibleText);
  const hasPhone = Boolean(findPhoneNumber(visibleText));
  const missing = [];
  if (!hasName) missing.push("name");
  if (!hasAddress) missing.push("address");
  if (!hasPhone) missing.push("phone");
  const joined = missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]}`;
  if (missing.length === 0) {
    return {
      id: "nap-plain-text",
      title: "Name, address and phone as plain text",
      status: "pass",
      why: "The page gives Google your name, address and phone as normal text, not only inside a picture.",
      fix: "Keep your name, address and phone as plain text on the page.",
    };
  }
  return {
    id: "nap-plain-text",
    title: "Name, address and phone as plain text",
    status: "fail",
    why: `Plain text on the page is missing the ${joined}. Google reads text, not words inside a photo.`,
    fix: "Write your business name, address and phone as plain text on the page, not only inside a picture.",
    missing,
  };
}

function checkServiceHeadings(source) {
  const cleaned = String(source)
    .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(nav|header|footer|aside)\b[\s\S]*?<\/\1>/gi, " ");
  const headings = [...cleaned.matchAll(/<h([2-4])\b[^>]*>([\s\S]*?)<\/h\1>/gi)]
    .map((match) => plainText(match[2]))
    .filter((text) => text.length >= 2 && text.length <= 90 && !/^(?:was wir machen|leistungen|services?|angebot|our services|what we do|menu|speisekarte)$/i.test(text));
  let longest = null;
  const listRe = /<(ul|ol)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match;
  while ((match = listRe.exec(cleaned))) {
    const items = [...match[2].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((item) => plainText(item[1]));
    if (items.length < 6) continue;
    const averageWords = items.reduce((total, item) => total + countWords(item), 0) / items.length;
    if (averageWords > 14) continue;
    if (!longest || items.length > longest.count) longest = { count: items.length, tag: match[1].toLowerCase() };
  }
  if (longest && longest.count > Math.max(1, headings.length)) {
    return {
      id: "service-headings",
      title: "One clear heading for each service",
      status: "fail",
      why: `The page puts ${longest.count} services in one long bullet list, so Google sees one block instead of a clear heading for each service.`,
      fix: "Give each service its own short heading, for example <h2>Haircut</h2>, and keep its details under that heading.",
      count: longest.count,
      headings: headings.length,
    };
  }
  return {
    id: "service-headings",
    title: "One clear heading for each service",
    status: "pass",
    why: "The page gives Google clear headings for its services, not one long bullet list of everything.",
    fix: "Keep one clear heading for each service.",
  };
}

function localAddressInfo(address) {
  const entries = Array.isArray(address) ? address : address ? [address] : [];
  const values = [];
  let hasStreet = false;
  let hasLocality = false;
  let stringAddress = "";
  for (const entry of entries) {
    if (typeof entry === "string") {
      const value = decodeEntities(entry).replace(/\s+/g, " ").trim();
      if (value) {
        stringAddress = value;
        values.push(value);
      }
      continue;
    }
    if (!entry || typeof entry !== "object") continue;
    for (const key of ["streetAddress", "postalCode", "addressLocality"]) {
      const value = decodeEntities(entry[key] ?? "").replace(/\s+/g, " ").trim();
      if (!value) continue;
      values.push(value);
      if (key === "streetAddress") hasStreet = true;
      if (key === "postalCode" || key === "addressLocality") hasLocality = true;
    }
  }
  const complete = stringAddress
    ? stringAddress.length >= 5 && /\d/.test(stringAddress)
    : hasStreet && hasLocality;
  return { complete, values };
}

function checkLocalBusinessSchema({ source, visibleText, structured }) {
  const title = "LocalBusiness structured data";
  const fix = "Add or fix LocalBusiness structured data with the most specific type (Restaurant, HairSalon, Plumber, Dentist or Store), your name and your address. Mark up only what the page also shows.";
  const { nodes, invalid } = structured;
  const businessNodes = nodes.filter((node) => {
    const types = schemaTypesOf(node);
    return types.some((type) => LOCAL_BUSINESS_TYPES.has(type) || GENERIC_BUSINESS_TYPES.has(type));
  });
  if (!businessNodes.length) {
    if (invalid > 0) {
      return {
        id: "localbusiness-schema",
        title,
        status: "cannot-tell",
        why: "The page has structured data that could not be read, so Uplift cannot tell what business details it gives Google.",
        fix: "Check the page with Google's Rich Results Test, and check the business details in your Google Business Profile at business.google.com.",
      };
    }
    return {
      id: "localbusiness-schema",
      title,
      status: "fail",
      why: "The page gives Google no LocalBusiness structured data, so it does not state its type, name and address in a machine-readable form.",
      fix,
      reason: "missing",
    };
  }
  const specificFirst = businessNodes.find((node) => schemaTypesOf(node).some((type) => LOCAL_BUSINESS_TYPES.has(type)));
  const node = specificFirst || businessNodes[0];
  const types = schemaTypesOf(node);
  const specificType = types.find((type) => LOCAL_BUSINESS_TYPES.has(type)) || "";
  const name = decodeEntities(node.name ?? "").replace(/\s+/g, " ").trim();
  const address = localAddressInfo(node.address);
  const visibleNorm = normalizeForMatch(visibleText);
  const hiddenFields = [];
  if (name && !visibleNorm.includes(normalizeForMatch(name))) hiddenFields.push("name");
  for (const value of address.values) {
    if (!visibleNorm.includes(normalizeForMatch(value))) hiddenFields.push("address");
  }
  const phone = decodeEntities(node.telephone ?? "").replace(/\s+/g, " ").trim();
  if (phone) {
    const digits = phone.replace(/\D+/g, "");
    const visibleDigits = visibleText.replace(/\D+/g, "");
    if (digits.length >= 6 && !visibleDigits.includes(digits)) hiddenFields.push("telephone");
  }
  const reasons = [];
  if (!specificType) reasons.push("type");
  if (!name) reasons.push("name");
  if (!address.complete) reasons.push("address");
  if (hiddenFields.length) reasons.push("marked-up");
  if (!reasons.length) {
    return {
      id: "localbusiness-schema",
      title,
      status: "pass",
      why: `The page gives Google LocalBusiness data with the specific type ${specificType}, and the name and address match the text on the page.`,
      fix: "Keep the type, name and address up to date when they change.",
      type: specificType,
    };
  }
  const reasonsText = reasons.join(", ");
  return {
    id: "localbusiness-schema",
    title,
    status: "fail",
    why: `The page's LocalBusiness data is incomplete or does not match the page (${reasonsText}).`,
    fix,
    reasons,
    type: specificType,
  };
}

function checkRealPhoto({ source, url, finalUrl }) {
  const title = "A real photo of the business or its work";
  const imgTags = String(source).match(/<img\b[^>]*>/gi) || [];
  const photos = [];
  let baseHost = "";
  try {
    baseHost = new URL(finalUrl || url || "").host;
  } catch {
    baseHost = "";
  }
  for (const tag of imgTags) {
    const attrs = parseAttributes(tag);
    const srcset = (attrs.srcset || "").split(",")[0].trim().split(/\s+/)[0];
    const src = attrs.src || attrs["data-src"] || attrs["data-lazy-src"] || srcset || "";
    if (!src) continue;
    const alt = String(attrs.alt || "").replace(/\s+/g, " ").trim();
    const hint = `${src} ${attrs.class || ""} ${attrs.id || ""} ${alt}`.toLowerCase();
    if (/\.svg(?:\?|#|$)/i.test(src) || /^data:image\/svg/i.test(src)) continue;
    if (/(?:^|[\/_.-])(?:logo|icon|favicon|sprite)(?:[\/_.-]|$)/i.test(hint) && !REAL_PHOTO_RE.test(alt)) continue;
    const width = Number(attrs.width);
    const height = Number(attrs.height);
    if ((Number.isFinite(width) && width > 0 && width <= 80) && (Number.isFinite(height) && height > 0 && height <= 80)) continue;
    let absolute = null;
    try {
      absolute = new URL(src, finalUrl || url || "https://example.invalid/");
    } catch {
      absolute = null;
    }
    const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(src) || /^\/\//.test(src);
    const local = !/^data:/i.test(src) && (!hasScheme || Boolean(baseHost && absolute && absolute.host === baseHost));
    photos.push({ src, alt, hint, local });
  }
  if (!photos.length) {
    return {
      id: "real-photo",
      title,
      status: "fail",
      why: "The page has no photo, so it does not give Google or visitors a picture of the business or its work.",
      fix: "Add one clear photo you took of the business, your team or your work, with short alt text.",
    };
  }
  const stock = photos.filter((photo) => STOCK_PHOTO_RE.test(photo.hint));
  const real = photos.filter((photo) => {
    if (STOCK_PHOTO_RE.test(photo.hint)) return false;
    if (REAL_PHOTO_RE.test(photo.hint)) return true;
    const meaningfulAlt = photo.alt.length >= 3 && !GENERIC_PHOTO_ALT_RE.test(photo.alt);
    return photo.local && meaningfulAlt;
  });
  if (real.length) {
    return {
      id: "real-photo",
      title,
      status: "pass",
      why: "The page gives Google a photo that looks like your own business or work, not a stock or generated image.",
      fix: "Keep at least one real photo of your business or work on the page.",
    };
  }
  if (stock.length === photos.length) {
    return {
      id: "real-photo",
      title,
      status: "fail",
      why: "The page gives Google only stock or generated images, or pictures that do not show the real business or its work.",
      fix: "Replace them with one clear photo you took of the business, your team or your work, with short alt text.",
    };
  }
  return {
    id: "real-photo",
    title,
    status: "cannot-tell",
    why: "The page has a photo that Uplift cannot judge from the HTML alone.",
    fix: "Open the page and check the photo shows your own business or work, not a stock or generated image.",
  };
}

function internalPagePaths({ source, url, finalUrl }) {
  const paths = new Set();
  let base = null;
  try {
    base = new URL(finalUrl || url || "");
  } catch {
    base = null;
  }
  const addPath = (pathname) => {
    let clean = pathname || "/";
    try {
      clean = decodeURIComponent(clean);
    } catch {
      /* keep the raw path */
    }
    clean = clean.replace(/\/+$/, "") || "/";
    if (clean === "/" || /\.[a-z0-9]{2,5}$/i.test(clean)) return;
    paths.add(clean.toLowerCase());
  };
  if (base) addPath(base.pathname);
  for (const tag of String(source).match(/<a\b[^>]*>/gi) || []) {
    const attrs = parseAttributes(tag);
    const href = attrs.href || "";
    if (!href || /^(?:#|javascript:|mailto:|tel:|data:)/i.test(href)) continue;
    let resolved = null;
    try {
      resolved = new URL(href, base || "https://example.invalid/");
    } catch {
      continue;
    }
    if (base && resolved.host !== base.host) continue;
    if (!base && /^[a-z][a-z0-9+.-]*:/i.test(href)) continue;
    addPath(resolved.pathname);
  }
  return [...paths];
}

function checkTownClonePages({ source, url, finalUrl }) {
  const title = "No town-name clone pages";
  const paths = internalPagePaths({ source, url, finalUrl });
  const groups = new Map();
  const add = (key, value, path) => {
    if (!key || !value || NON_TOWN_SEGMENTS.has(value)) return;
    if (!groups.has(key)) groups.set(key, new Map());
    const values = groups.get(key);
    if (!values.has(value)) values.set(value, path);
  };
  for (const path of paths) {
    const segments = path.split("/").filter(Boolean);
    if (!segments.length) continue;
    if (segments.length === 1) {
      const token = segments[0];
      if (/^[\p{L}0-9-]{3,}$/u.test(token) && !NON_TOWN_SEGMENTS.has(token)) {
        add("root", token, path);
      }
      const tokens = token.split(/[-_]/).filter(Boolean);
      if (tokens.length >= 2) {
        tokens.forEach((part, index) => {
          if (part.length < 2 || NON_TOWN_SEGMENTS.has(part)) return;
          const others = tokens.filter((_, at) => at !== index).join("-");
          if (!SERVICE_TOKENS_RE.test(others)) return;
          add(`token:${tokens.map((value, at) => (at === index ? "*" : value)).join("-")}`, part, path);
        });
      }
      continue;
    }
    const parent = segments.slice(0, -1).join("/");
    const lastParent = segments[segments.length - 2];
    const last = segments[segments.length - 1];
    if (LOCATION_SEGMENTS.has(lastParent) || LOCATION_SEGMENTS.has(segments[0])) {
      add(`location:${parent}`, last, path);
    } else if (!NON_TOWN_SEGMENTS.has(segments[0]) && SERVICE_TOKENS_RE.test(parent)) {
      add(`service:${parent}`, last, path);
    }
    const tokens = last.split(/[-_]/).filter(Boolean);
    if (tokens.length >= 2) {
      tokens.forEach((part, index) => {
        if (part.length < 2 || NON_TOWN_SEGMENTS.has(part)) return;
        const others = tokens.filter((_, at) => at !== index).join("-");
        if (!SERVICE_TOKENS_RE.test(`${others} ${parent}`)) return;
        add(`child:${parent}/${tokens.map((value, at) => (at === index ? "*" : value)).join("-")}`, part, path);
      });
    }
  }
  const sets = [...groups.values()].map((values) => [...values.values()]).filter((list) => list.length >= 2);
  const largest = sets.sort((a, b) => b.length - a.length)[0] || [];
  if (largest.length >= 3) {
    return {
      id: "town-clone-pages",
      title,
      status: "fail",
      why: `The site links to ${largest.length} pages with the same pattern and only the town name changed. Google calls doorway pages like this abuse.`,
      fix: "Keep one page for your real location, or give each location page its own address, staff and photos.",
      count: largest.length,
      examples: largest.slice(0, 3),
    };
  }
  if (largest.length === 2) {
    return {
      id: "town-clone-pages",
      title,
      status: "cannot-tell",
      why: "The site links to two similar place pages with the same pattern, so Uplift cannot tell whether the content is repeated.",
      fix: "Open both pages and check each has real details for that place, not the same words with the town changed.",
      examples: largest,
    };
  }
  return {
    id: "town-clone-pages",
    title,
    status: "pass",
    why: "This page does not link to a set of town-name clone pages, so Google sees a normal location page.",
    fix: "Keep one real page for each real location.",
  };
}

function checkFoundByGoogle({ source, bodyHtml, title, url, finalUrl }) {
  const visibleText = plainText(bodyHtml);
  const structured = readJsonLdNodes(source);
  const schemaNames = structured.nodes
    .map((node) => (typeof node.name === "string" ? decodeEntities(node.name).trim() : ""))
    .filter(Boolean);
  return {
    id: FOUND_BY_GOOGLE_ID,
    name: "found by Google",
    title: "Found by Google",
    note: FOUND_BY_GOOGLE_NOTE,
    checks: [
      checkNapPlainText({ visibleText, title, bodyHtml, schemaNames }),
      checkServiceHeadings(source),
      checkLocalBusinessSchema({ source, visibleText, structured }),
      checkRealPhoto({ source, url, finalUrl }),
      checkTownClonePages({ source, url, finalUrl }),
    ],
  };
}

/**
 * Audit one HTML document.
 * @param {string} html
 * @param {{url?: string, finalUrl?: string, bytes?: number}} [options]
 */
/* ---------- can a customer act on this page? ---------- */

const PRICE_RE = /(?:\d[\d.,'’]*\s*(?:€|eur(?:o)?(?![a-z])|chf(?![a-z])|usd(?![a-z])|gbp(?![a-z])|try(?![a-z])|\$|£|₺)|(?:€|\$|£|₺|eur(?:o)?(?![a-z])|chf(?![a-z])|usd(?![a-z])|gbp(?![a-z])|try(?![a-z]))\s*\d[\d.,'’]*)/iu;
const FROM_PRICE_RE = /(?:^|[^\p{L}])(?:ab|from|à partir de|a partir de|desde|başlayan)\s+(?:€|\$|£|₺)?\s*\d[\d.,'’]*/iu;
const PRICE_WORD_RE = /(?:^|[^\p{L}])(?:preis|preise|price|prices|prix|precio|precios|fiyat|fiyatlar|kostet|costs|coûte|cuesta)(?![\p{L}])/iu;
const BOOKING_TERMS = /(?:^|[^\p{L}])(?:book|booking|reserve|reservation|order|ordering|buy|checkout|cart|quote|estimate|appointment|schedule|termin|termine|buchen|buchung|bestellen|bestellung|anfrage|angebot|reservieren|reservierung|reservar|reserva|cita|pedido|presupuesto|solicitud|cotizaci[oó]n|r[ée]server|commander|devis|demande|rendez-vous|randevu|rezervasyon|sipari[sş]|teklif|talep)(?![\p{L}])/iu;

/** A number with a currency, or a clear from-price with a price word. */
export function hasNamedPrice(text) {
  const clean = decodeEntities(String(text ?? "")).replace(/[\u00a0\u202f]/g, " ");
  if (PRICE_RE.test(clean)) return true;
  return FROM_PRICE_RE.test(clean) && PRICE_WORD_RE.test(clean);
}

/** A form, a booking link or a quote request; a plain contact link is not enough. */
export function hasBookingAction(bodyHtml) {
  const html = String(bodyHtml ?? "");
  if (/<form\b/i.test(html)) return true;
  for (const match of html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gi)) {
    const open = match[0].match(/^<a\b[^>]*>/i)?.[0] || "";
    const href = parseAttributes(open).href || "";
    const text = plainText(match[0]);
    if (BOOKING_TERMS.test(`${href} ${text}`)) return true;
  }
  return false;
}

/** A phone link with real digits that a phone can dial in one tap. */
export function hasTapToCall(bodyHtml) {
  for (const tag of String(bodyHtml ?? "").match(/<a\b[^>]*>/gi) || []) {
    const href = parseAttributes(tag).href || "";
    if (/^tel:/i.test(href) && href.replace(/\D+/g, "").length >= 6) return true;
  }
  return false;
}

const ACTION_COPY = {
  price: {
    title: "A price on the page",
    pass: "A price is named on the page, so a customer can see what a visit costs.",
    fail: "No price is named on the page, so a customer has to ask what it costs.",
    fix: "Name a price with a currency, or a clear from price.",
  },
  book: {
    title: "Book, order or ask for a quote",
    pass: "A customer can book, order or ask for a quote here without calling.",
    fail: "A customer cannot book, order or ask for a quote here without calling during opening hours.",
    fix: "Add a form, a booking link or a quote request.",
  },
  phone: {
    title: "A phone number to tap",
    pass: "The phone number is a link, so a phone can dial it with one tap.",
    fail: "The phone number is plain text or missing, so a phone cannot dial it with one tap.",
    fix: "Make the phone number a link a phone can tap.",
  },
};

const ACTION_SUMMARIES = {
  7: "A customer can do all three of these things here.",
  6: "A customer can do two of these three things here. A phone link to tap is missing.",
  5: "A customer can do two of these three things here. A way to book, order or ask for a quote is missing.",
  4: "A customer can do one of these three things here. A way to book, order or ask for a quote and a phone link to tap are missing.",
  3: "A customer can do two of these three things here. The price is missing.",
  2: "A customer can do one of these three things here. The price and a phone link to tap are missing.",
  1: "A customer can do one of these three things here. The price and a way to book, order or ask for a quote are missing.",
  0: "A customer can do none of these three things here. A price, a way to book, order or ask for a quote and a phone link to tap are missing.",
};

function checkActionable({ bodyHtml, visibleText }) {
  const price = hasNamedPrice(visibleText);
  const booking = hasBookingAction(bodyHtml);
  const phone = hasTapToCall(bodyHtml);
  const mask = (price ? 4 : 0) | (booking ? 2 : 0) | (phone ? 1 : 0);
  const passed = [price, booking, phone].filter(Boolean).length;
  const rows = [
    ["action-price", "price", price],
    ["action-book", "book", booking],
    ["action-phone", "phone", phone],
  ];
  const findings = rows.map(([id, key, ok]) => {
    const copy = ACTION_COPY[key];
    return ok
      ? { id, status: "pass", severity: "low", title: copy.title, why: copy.pass }
      : { id, status: "fail", severity: "low", title: copy.title, why: copy.fail, fix: copy.fix };
  });
  return { price, booking, phone, passed, total: 3, mask, summary: ACTION_SUMMARIES[mask], findings };
}

export function analyzeHtml(html, options = {}) {
  const source = String(html ?? "");
  const bytes = Number.isFinite(options.bytes) ? Number(options.bytes) : new TextEncoder().encode(source).length;
  const findings = [];
  let score = 100;

  // Title
  const titleMatch = source.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeEntities(titleMatch[1]).replace(/\s+/g, " ").trim() : "";
  if (!title) {
    score -= deduction(findings, {
      id: "title-missing",
      severity: "high",
      title: "No page title",
      why: "Tabs, search results and shared links show a blank name, so people cannot see what this page offers.",
      fix: "Add a unique <title> of 15 to 60 characters.",
      points: 18,
    });
  } else if (title.length < 15) {
    score -= deduction(findings, {
      id: "title-short",
      severity: "medium",
      title: "The page title is very short",
      why: "A short title leaves room in search results unused, so the page is easier to skip.",
      fix: "Name the service and the town, for example \"Dachdecker in Leipzig — Notdienst am Wochenende\".",
      points: 6,
    });
  } else if (title.length > 65) {
    score -= deduction(findings, {
      id: "title-long",
      severity: "low",
      title: "The page title is too long",
      why: "Search engines cut long titles, so the end of the name never shows.",
      fix: "Keep the title under 60 characters.",
      points: 4,
    });
  }

  // Meta description
  const descriptionRaw = findMeta(source, "description");
  const description = (descriptionRaw ?? "").replace(/\s+/g, " ").trim();
  if (!description) {
    score -= deduction(findings, {
      id: "description-missing",
      severity: "high",
      title: "No meta description",
      why: "Search engines write their own summary, which often misses what you sell.",
      fix: "Add <meta name=\"description\"> with one clear sentence of 50 to 160 characters.",
      points: 12,
    });
  } else if (description.length < 50) {
    score -= deduction(findings, {
      id: "description-short",
      severity: "low",
      title: "The meta description is short",
      why: "There is space for a better summary in search results.",
      fix: "Write 50 to 160 characters that name the service, the place and one benefit.",
      points: 4,
    });
  } else if (description.length > 160) {
    score -= deduction(findings, {
      id: "description-long",
      severity: "low",
      title: "The meta description is too long",
      why: "Search engines cut the end, so the useful part can disappear.",
      fix: "Keep the description under 160 characters.",
      points: 3,
    });
  }

  // Viewport
  const viewport = findMeta(source, "viewport");
  if (viewport === null || viewport === "") {
    score -= deduction(findings, {
      id: "viewport-missing",
      severity: "high",
      title: "No phone viewport tag",
      why: "Phones show a shrunken desktop page, so text is tiny and buttons are hard to hit.",
      fix: "Add <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">.",
      points: 15,
    });
  } else if (!/width\s*=\s*device-width/i.test(viewport)) {
    score -= deduction(findings, {
      id: "viewport-fixed",
      severity: "medium",
      title: "The viewport tag does not set the page width",
      why: "Without width=device-width the page can keep a desktop width on a phone, so people pinch and scroll sideways.",
      fix: "Set the viewport to width=device-width, initial-scale=1.",
      points: 8,
    });
  }

  // Language
  const htmlTag = source.match(/<html\b[^>]*>/i);
  const lang = htmlTag ? (parseAttributes(htmlTag[0]).lang || "") : "";
  if (!lang) {
    score -= deduction(findings, {
      id: "lang-missing",
      severity: "medium",
      title: "The page language is not set",
      why: "Screen readers may read German text with an English voice, and search engines guess the market.",
      fix: "Add lang=\"de\" (or your language) to the <html> tag.",
      points: 6,
    });
  }

  // Images
  const imgTags = source.match(/<img\b[^>]*>/gi) || [];
  let imagesWithoutAlt = 0;
  for (const tag of imgTags) {
    const attrs = parseAttributes(tag);
    if (!("alt" in attrs)) imagesWithoutAlt += 1;
  }
  if (imagesWithoutAlt > 0) {
    const severity = imagesWithoutAlt >= 3 ? "high" : "medium";
    const points = Math.min(14, 4 + imagesWithoutAlt * 2);
    score -= deduction(findings, {
      id: "images-no-alt",
      severity,
      title: `${imagesWithoutAlt} ${imagesWithoutAlt === 1 ? "image has" : "images have"} no alt text`,
      why: "People who cannot see the images, and search engines, get no description of them.",
      fix: "Write short alt text for each image. Use alt=\"\" for decoration.",
      points,
    });
  }

  // Headings
  const headingLevels = [];
  const headingRe = /<h([1-6])\b[^>]*>/gi;
  let headingMatch;
  while ((headingMatch = headingRe.exec(source))) headingLevels.push(Number(headingMatch[1]));
  const h1Count = headingLevels.filter((level) => level === 1).length;
  let skippedLevels = 0;
  for (let i = 1; i < headingLevels.length; i += 1) {
    if (headingLevels[i] - headingLevels[i - 1] > 1) skippedLevels += 1;
  }
  if (h1Count === 0) {
    score -= deduction(findings, {
      id: "h1-missing",
      severity: "medium",
      title: "No main heading",
      why: "Visitors and search engines cannot see at a glance what the page is about.",
      fix: "Add one <h1> that names the page in plain words.",
      points: 8,
    });
  } else if (h1Count > 1) {
    score -= deduction(findings, {
      id: "h1-multiple",
      severity: "low",
      title: `${h1Count} main headings on one page`,
      why: "Several h1 headings split the page into competing topics.",
      fix: "Keep one <h1> and use <h2> for the sections.",
      points: 3,
    });
  }
  if (skippedLevels > 0) {
    score -= deduction(findings, {
      id: "headings-skip",
      severity: "low",
      title: "Heading levels skip a step",
      why: "Screen reader users lose the outline of the page when a heading jumps from h2 to h4.",
      fix: "Use headings in order: h1, then h2, then h3.",
      points: 4,
    });
  }

  // Text
  const bodyMatch = source.match(/<body\b[^>]*>([\s\S]*)<\/body>/i);
  const bodyHtml = bodyMatch ? bodyMatch[1] : stripTags(source);
  const visibleBodyText = decodeEntities(stripTags(bodyHtml));
  const words = countWords(stripTags(bodyHtml));
  const jsFree = checkNoJavaScript(source, words);
  if (!jsFree.works) {
    score -= deduction(findings, {
      id: "needs-javascript",
      severity: "medium",
      title: "The page needs JavaScript to show its content",
      why: `${jsFree.hint} Some visitors and search engines see an almost empty page.`,
      fix: "Put the main text and links in the HTML, then improve them with JavaScript.",
      points: 10,
    });
  } else if (words < 150) {
    score -= deduction(findings, {
      id: "thin-content",
      severity: "medium",
      title: "Very little text on the page",
      why: `The page has about ${words} words, so search engines see a thin page and visitors get few answers.`,
      fix: "Add a few clear paragraphs: what you offer, where, and how to reach you.",
      points: 9,
    });
  }

  // Links
  const links = (source.match(/<a\b[^>]*\bhref\s*=/gi) || []).length;
  if (links === 0) {
    score -= deduction(findings, {
      id: "no-links",
      severity: "low",
      title: "No links on the page",
      why: "Visitors cannot move to prices, contact details or other pages.",
      fix: "Add clear links to the pages people need.",
      points: 3,
    });
  }

  // Phone tap-to-call
  const anchorTags = source.match(/<a\b[^>]*>/gi) || [];
  const hasTelLink = anchorTags.some((tag) => /^tel:/i.test(parseAttributes(tag).href || ""));
  const phoneText = findPhoneNumber(visibleBodyText);
  if (phoneText && !hasTelLink) {
    score -= deduction(findings, {
      id: "phone-not-linked",
      severity: "medium",
      title: "The phone number is not tappable",
      why: "Most visitors see the first screen on a phone. A number in plain text makes them copy it by hand or give up.",
      fix: "Make the number a tel: link so a phone can dial it with one tap.",
      points: 5,
    });
  }

  // Forms
  const inputs = source.match(/<(input|select|textarea)\b[^>]*>/gi) || [];
  const labelTags = source.match(/<label\b[^>]*>[\s\S]*?<\/label>/gi) || [];
  const labelledIds = new Set();
  for (const label of labelTags) {
    const open = label.match(/<label\b[^>]*>/i);
    const attrs = open ? parseAttributes(open[0]) : {};
    if (attrs.for) labelledIds.add(attrs.for);
  }
  let inputsWithoutLabels = 0;
  for (const tag of inputs) {
    const attrs = parseAttributes(tag);
    const type = (attrs.type || "text").toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(type)) continue;
    const named = Boolean(attrs["aria-label"] || attrs["aria-labelledby"] || attrs.title);
    const byFor = attrs.id ? labelledIds.has(attrs.id) : false;
    const wrapped = labelTags.some((label) => label.includes(tag));
    if (!named && !byFor && !wrapped) inputsWithoutLabels += 1;
  }
  if (inputsWithoutLabels > 0) {
    score -= deduction(findings, {
      id: "inputs-no-label",
      severity: "medium",
      title: `${inputsWithoutLabels} form ${inputsWithoutLabels === 1 ? "field has" : "fields have"} no label`,
      why: "People using a screen reader cannot tell what to type, and voice control cannot find the field.",
      fix: "Give each field a <label for=\"...\"> or an aria-label.",
      points: 6,
    });
  }

  // Page size
  if (bytes > 1024 * 1024) {
    score -= deduction(findings, {
      id: "html-very-large",
      severity: "high",
      title: "Very large HTML page",
      why: `The HTML alone is ${formatBytes(bytes)}, so the page starts slowly on a phone with a weak connection.`,
      fix: "Move styles and scripts to separate files, remove unused markup and inline data.",
      points: 8,
    });
  } else if (bytes > 400 * 1024) {
    score -= deduction(findings, {
      id: "html-large",
      severity: "medium",
      title: "Large HTML page",
      why: `The HTML alone is ${formatBytes(bytes)}, which delays the first screen on mobile data.`,
      fix: "Move styles and scripts to separate files and remove unused markup.",
      points: 5,
    });
  }

  findings.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || b.points - a.points);

  score = Math.max(0, Math.min(100, Math.round(score)));
  const highCount = findings.filter((f) => f.severity === "high").length;
  const foundByGoogle = checkFoundByGoogle({ source, bodyHtml, title, url: options.url || "", finalUrl: options.finalUrl || options.url || "" });
  const actions = checkActionable({ bodyHtml, visibleText: visibleBodyText });

  return {
    score,
    summary: summarize(score, findings, highCount),
    findings: findings.map(({ points, ...rest }) => rest),
    actions,
    foundByGoogle,
    metrics: {
      title,
      titleLength: title.length,
      description,
      descriptionLength: description.length,
      viewport,
      lang,
      images: imgTags.length,
      imagesWithoutAlt,
      h1Count,
      headingCount: headingLevels.length,
      skippedHeadingLevels: skippedLevels,
      words,
      links,
      formFields: inputs.length,
      inputsWithoutLabels,
      htmlBytes: bytes,
      javaScriptRequired: !jsFree.works,
      javascriptHint: jsFree.hint,
      scriptTags: jsFree.scripts,
      phoneInText: Boolean(phoneText),
      hasTelLink,
      hasPrice: actions.price,
      hasBookingAction: actions.booking,
      hasTapToCall: actions.phone,
      actionable: actions.passed,
    },
  };
}

function summarize(score, findings, highCount) {
  if (findings.length === 0) return "This page passes every check. Nice work.";
  if (score >= 85) {
    return `A strong page. ${findings.length} small ${findings.length === 1 ? "detail" : "details"} to polish.`;
  }
  if (highCount > 0) {
    return highCount === 1
      ? "One problem costs you visitors right now. Fix the first one."
      : `${highCount} problems cost you visitors right now. Fix the first one.`;
  }
  return `The page works. ${findings.length} ${findings.length === 1 ? "detail holds" : "details hold"} it back.`;
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
