// GENERATED FILE — do not edit by hand.
// Source: shared/version.js + shared/urlguard.js + shared/audit.js + shared/accessibility-check.js + shared/fetchpage.js + shared/design-system.js + shared/answers.js + shared/features.js + shared/model-providers.js + shared/schema.js + shared/meta.js + shared/page.js + shared/copy-guard.js + shared/upgrade-images.js + shared/upgrade.js + shared/sections.js + shared/identity.js + shared/life.js + shared/widgets.js + shared/template-fixes.js + shared/site-details.js + shared/ai.js + supabase/functions/upl-upgrade/handler.ts
// Rebuild with: npm run bundle

// ---- shared/version.js ----
const UPLIFT_VERSION = "1.51.0";

// ---- shared/urlguard.js ----
// Uplift — URL guard. Blocks private, loopback and link-local targets so the
// audit function cannot be used to reach the server's own network (SSRF).
// Pure JS: runs in Deno (edge function) and in Node (tests).

const BLOCKED_V4 = [
  /^0\./, // "this" network
  /^10\./, // private
  /^127\./, // loopback
  /^169\.254\./, // link-local, includes cloud metadata 169.254.169.254
  /^192\.168\./, // private
  /^172\.(1[6-9]|2\d|3[01])\./, // private
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, // carrier-grade NAT
  /^192\.0\.0\./, // IETF protocol assignments
  /^198\.18\./, // benchmarking
  /^198\.51\.100\./, // documentation
  /^203\.0\.113\./, // documentation
];

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata",
  "metadata.google.internal",
  "instance-data",
]);

const BLOCKED_SUFFIXES = [".localhost", ".local", ".internal", ".localdomain", ".home.arpa"];

/** True when a hostname or IP literal must never be fetched. */
function isBlockedHost(hostname) {
  if (!hostname) return true;
  let host = String(hostname).trim().toLowerCase().replace(/\.$/, "");
  if (host.startsWith("[") && host.endsWith("]")) host = host.slice(1, -1);
  if (!host) return true;

  if (BLOCKED_HOSTNAMES.has(host)) return true;
  if (BLOCKED_SUFFIXES.some((suffix) => host.endsWith(suffix))) return true;

  // IPv6 loopback, unspecified and unique-local ranges.
  if (host === "::1" || host === "::" || host === "0:0:0:0:0:0:0:1" || host === "0:0:0:0:0:0:0:0") return true;
  if (/^f[cd][0-9a-f]{2}:/.test(host)) return true; // fc00::/7
  if (/^fe[89ab][0-9a-f]:/.test(host)) return true; // fe80::/10
  if (/^::ffff:/.test(host)) {
    const mapped = host.slice("::ffff:".length);
    if (isBlockedHost(mapped)) return true;
  }

  // IPv4 literal, including decimal and hex forms that parse back to a literal.
  const v4 = parseIpv4(host);
  if (v4 !== null) return BLOCKED_V4.some((rule) => rule.test(v4)) || v4.startsWith("0.");

  // A bare single label host ("nas", "router") is an internal name, not a website.
  if (!host.includes(".") && !host.includes(":")) return true;

  return false;
}

/** Returns a dotted IPv4 string, or null when the host is not an IPv4 literal. */
function parseIpv4(host) {
  const parts = host.split(".");
  if (parts.length !== 4) return null;
  const nums = [];
  for (const part of parts) {
    if (part === "") return null;
    let n;
    if (/^0x[0-9a-f]+$/i.test(part)) n = parseInt(part.slice(2), 16);
    else if (/^0[0-7]+$/.test(part)) n = parseInt(part, 8);
    else if (/^\d+$/.test(part)) n = Number(part);
    else return null;
    if (!Number.isFinite(n) || n < 0 || n > 255) return null;
    nums.push(n);
  }
  return nums.join(".");
}

/** True when an IPv4 string is in a range the guard refuses. */
function isBlockedIpv4(ip) {
  if (!ip) return true;
  return BLOCKED_V4.some((rule) => rule.test(ip));
}

/**
 * Validate what a visitor typed.
 * @returns {{ok: true, url: string} | {ok: false, code: string, message: string}}
 */
function validateTargetUrl(input) {
  const raw = String(input ?? "").trim();
  if (!raw) {
    return { ok: false, code: "EMPTY", message: "Add a website address first, for example your-shop.de." };
  }
  if (raw.length > 2048) {
    return { ok: false, code: "TOO_LONG", message: "That address is too long. Use the address of one page." };
  }

  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw)
    ? raw
    : /^\/\//.test(raw)
      ? `https:${raw}`
      : `https://${raw}`;

  let url;
  try {
    url = new URL(withScheme);
  } catch {
    return { ok: false, code: "BAD_URL", message: "This is not a website address. Try something like your-shop.de." };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, code: "BAD_SCHEME", message: "Only http and https addresses work." };
  }
  if (url.username || url.password) {
    return { ok: false, code: "CREDENTIALS", message: "Remove the user name and password from the address." };
  }
  if (isBlockedHost(url.hostname)) {
    return { ok: false, code: "PRIVATE_ADDRESS", message: "That address points inside a private network. Uplift can only open public websites." };
  }

  url.hash = "";
  return { ok: true, url: url.toString() };
}

/** Host name for display, without "www.". */
function displayHost(urlString) {
  try {
    return new URL(urlString).hostname.replace(/^www\./, "");
  } catch {
    return String(urlString);
  }
}

// ---- shared/audit.js ----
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

function decodeEntities(text) {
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
function parseAttributes(tag) {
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

function stripTags(html) {
  return String(html)
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|template|svg|head)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ");
}

function countWords(text) {
  const clean = decodeEntities(String(text)).replace(/\s+/g, " ").trim();
  if (!clean) return 0;
  const words = clean.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu);
  return words ? words.length : 0;
}

/** Find the first phone number in plain text, without times, prices or dates. */
function findPhoneNumber(text) {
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
function checkNoJavaScript(html, bodyWords) {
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
function hasNamedPrice(text) {
  const clean = decodeEntities(String(text ?? "")).replace(/[\u00a0\u202f]/g, " ");
  if (PRICE_RE.test(clean)) return true;
  return FROM_PRICE_RE.test(clean) && PRICE_WORD_RE.test(clean);
}

/** A form, a booking link or a quote request; a plain contact link is not enough. */
function hasBookingAction(bodyHtml) {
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
function hasTapToCall(bodyHtml) {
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

function analyzeHtml(html, options = {}) {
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

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ---- shared/accessibility-check.js ----
// Uplift — a cheap, markup-only check after an upgrade. It records counts
// only: missing image alt text, unlabelled form fields, empty buttons or
// links, low-contrast text with known CSS colours, and small tap targets.
// It never uses a browser and never prints markup or claims compliance.


const FIELDS = ["imagesWithoutAlt", "fieldsWithoutLabel", "controlsWithoutText", "lowContrast", "smallTapTargets"];
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const SKIP_TAGS = new Set(["script", "style", "template", "noscript", "head", "title", "svg", "defs", "path"]);
const NAMED = {
  black: [0, 0, 0], silver: [192, 192, 192], gray: [128, 128, 128], grey: [128, 128, 128],
  white: [255, 255, 255], maroon: [128, 0, 0], red: [255, 0, 0], purple: [128, 0, 128],
  fuchsia: [255, 0, 255], green: [0, 128, 0], lime: [0, 255, 0], olive: [128, 128, 0],
  yellow: [255, 255, 0], navy: [0, 0, 128], blue: [0, 0, 255], teal: [0, 128, 128],
  aqua: [0, 255, 255], orange: [255, 165, 0],
};

function normalizeCounts(raw) {
  const out = {};
  for (const field of FIELDS) {
    const value = Number(raw?.[field]);
    out[field] = Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  }
  return out;
}

function declaredIds(html) {
  const ids = new Set();
  const labels = [];
  for (const match of html.matchAll(/<label\b[^>]*>[\s\S]*?<\/label>/gi)) {
    const attrs = parseAttributes(match[0].match(/^<label\b[^>]*>/i)?.[0] || "");
    if (attrs.for) ids.add(attrs.for);
    labels.push(match[0]);
  }
  return { ids, labels };
}

function countMissingAlt(body) {
  let count = 0;
  for (const match of body.matchAll(/<img\b[^>]*>/gi)) {
    const attrs = parseAttributes(match[0]);
    if (!("alt" in attrs)) count += 1;
  }
  return count;
}

function countUnlabelledFields(body) {
  const { ids, labels } = declaredIds(body);
  let count = 0;
  for (const match of body.matchAll(/<(input|select|textarea)\b[^>]*>/gi)) {
    const tag = match[0];
    const attrs = parseAttributes(tag);
    const type = (attrs.type || (match[1].toLowerCase() === "input" ? "text" : match[1].toLowerCase())).toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(type)) continue;
    if (attrs["aria-label"] || attrs["aria-labelledby"] || attrs.title) continue;
    if (attrs.id && ids.has(attrs.id)) continue;
    if (labels.some((label) => label.includes(tag))) continue;
    count += 1;
  }
  return count;
}

function readableName(open, inner) {
  const attrs = parseAttributes(open);
  if (attrs["aria-label"]?.trim() || attrs["aria-labelledby"]?.trim() || attrs.title?.trim()) return true;
  if (decodeEntities(stripTags(inner)).replace(/\s+/g, " ").trim()) return true;
  for (const tag of inner.matchAll(/<img\b[^>]*>/gi)) {
    if (parseAttributes(tag[0]).alt?.trim()) return true;
  }
  if (/<title\b[^>]*>\s*[^<\s][\s\S]*?<\/title>/i.test(inner)) return true;
  for (const tag of inner.matchAll(/<[a-z][^>]*>/gi)) {
    if (/aria-label\s*=\s*(?:"[^"]*\S[^"]*"|'[^']*\S[^']*')/i.test(tag[0])) return true;
  }
  return false;
}

function countEmptyControls(body) {
  let count = 0;
  for (const match of body.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/gi)) {
    if (!readableName(match[0], match[1])) count += 1;
  }
  for (const match of body.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)) {
    const open = match[0].match(/^<a\b[^>]*>/i)?.[0] || "";
    const attrs = parseAttributes(open);
    if (!("href" in attrs)) continue;
    if (!readableName(open, match[1])) count += 1;
  }
  return count;
}

function parseDecls(body) {
  const out = {};
  for (const part of String(body).split(";")) {
    const colon = part.indexOf(":");
    if (colon < 0) continue;
    const prop = part.slice(0, colon).trim().toLowerCase();
    const value = part.slice(colon + 1).trim();
    if (prop && value) out[prop] = value;
  }
  return out;
}

function parseRules(css) {
  const rules = [];
  const source = String(css || "").replace(/\/\*[\s\S]*?\*\//g, "");
  let index = 0;
  while (index < source.length) {
    const open = source.indexOf("{", index);
    if (open < 0) break;
    const selector = source.slice(index, open).trim();
    let depth = 1;
    let close = open + 1;
    while (close < source.length && depth > 0) {
      const ch = source[close++];
      if (ch === "{") depth += 1;
      else if (ch === "}") depth -= 1;
    }
    const body = source.slice(open + 1, close - 1);
    if (selector.startsWith("@")) {
      if (/^@(?:media|supports|layer|container)\b/i.test(selector)) rules.push(...parseRules(body));
    } else if (selector) {
      const decls = parseDecls(body);
      for (const one of selector.split(",")) {
        const compiled = compileSelector(one.trim());
        if (compiled) rules.push({ selector: compiled, decls });
      }
    }
    index = close;
  }
  return rules;
}

function compileCompound(text) {
  if (!text) return null;
  let source = text.trim();
  if (source.includes(":")) {
    if (source !== ":root") return null;
    source = "html";
  }
  const attrs = [];
  source = source.replace(/\[([^\]]+)\]/g, (_, inner) => {
    const match = /^([\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s\]]+)))?$/.exec(inner.trim());
    if (match) attrs.push({ name: match[1].toLowerCase(), value: match[2] ?? match[3] ?? match[4] ?? null });
    return "";
  });
  if (/[:#*.>+~]/.test(source.replace(/^[.#]/, "")) && !/^[\w#.-]*$/.test(source)) {
    // Unknown syntax: keep the known tag/class/id tokens only below.
  }
  if (/[^\w#.-]/.test(source)) return null;
  const tagMatch = /^([a-z][\w-]*|\*)/i.exec(source);
  const tag = tagMatch ? tagMatch[1].toLowerCase() : "";
  if (tagMatch) source = source.slice(tagMatch[0].length);
  const classes = [...source.matchAll(/\.([\w-]+)/g)].map((match) => match[1]);
  const ids = [...source.matchAll(/#([\w-]+)/g)].map((match) => match[1]);
  if (!tag && !classes.length && !ids.length && !attrs.length) return null;
  return { tag, classes, ids, attrs };
}

function compileSelector(selector) {
  if (/:(?!root\b)/.test(selector)) return null;
  const parts = selector.replace(/:root\b/g, "html").replace(/\s*>\s*/g, " > ").trim().split(/\s+/);
  const steps = [];
  let direct = false;
  for (const token of parts) {
    if (token === ">") {
      direct = true;
      continue;
    }
    const compound = compileCompound(token);
    if (!compound) return null;
    steps.push({ compound, direct });
    direct = false;
  }
  return steps.length ? steps : null;
}

function matchCompound(node, compound) {
  if (compound.tag && compound.tag !== "*" && node.tag !== compound.tag) return false;
  for (const id of compound.ids) if (node.id !== id) return false;
  for (const cls of compound.classes) if (!node.classes.has(cls)) return false;
  for (const attr of compound.attrs) {
    if (!(attr.name in node.attrs)) return false;
    if (attr.value !== null && String(node.attrs[attr.name] ?? "") !== attr.value) return false;
  }
  return true;
}

function matchesSelector(node, steps, ancestors) {
  let last = steps.length - 1;
  if (!matchCompound(node, steps[last].compound)) return false;
  let ancestorIndex = ancestors.length - 1;
  last -= 1;
  while (last >= 0) {
    const step = steps[last];
    if (step.direct) {
      if (ancestorIndex < 0 || !matchCompound(ancestors[ancestorIndex], step.compound)) return false;
      ancestorIndex -= 1;
      last -= 1;
      continue;
    }
    let found = false;
    while (ancestorIndex >= 0) {
      if (matchCompound(ancestors[ancestorIndex], step.compound)) {
        found = true;
        ancestorIndex -= 1;
        break;
      }
      ancestorIndex -= 1;
    }
    if (!found) return false;
    last -= 1;
  }
  return true;
}

function a11yResolveVars(value, vars) {
  let out = String(value ?? "").replace(/!important/gi, "").trim();
  for (let step = 0; step < 6 && out.includes("var("); step += 1) {
    const before = out;
    out = out.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*))?\)/g, (_, name, fallback) => {
      const found = vars[name];
      if (found !== undefined && String(found).trim() !== "") return String(found).trim();
      return fallback === undefined ? "" : String(fallback).trim();
    });
    if (out === before) break;
  }
  return out.includes("var(") ? "" : out;
}

function parseColor(value, vars) {
  let source = String(value ?? "").replace(/!important/gi, "").trim();
  if (!source || /color-mix|gradient|url\(/i.test(source)) return null;
  source = a11yResolveVars(source, vars).toLowerCase();
  if (!source || /color-mix|gradient|url\(|var\(/i.test(source)) return null;
  if (source === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const hex = /#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})\b/.exec(source);
  if (hex) {
    let h = hex[1];
    if (h.length <= 4) h = [...h].map((ch) => ch + ch).join("");
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
    };
  }
  const rgb = /rgba?\(([^)]+)\)/.exec(source);
  if (rgb) {
    const parts = rgb[1].replace(/\//g, " ").split(/[,\s]+/).filter(Boolean);
    if (parts.length >= 3) {
      const channel = (part) => part.endsWith("%") ? Math.round(Math.max(0, Math.min(100, parseFloat(part))) * 2.55) : parseFloat(part);
      const alpha = parts[3] === undefined ? 1 : parts[3].endsWith("%") ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]);
      const r = channel(parts[0]);
      const g = channel(parts[1]);
      const b = channel(parts[2]);
      if ([r, g, b, alpha].every(Number.isFinite)) return { r, g, b, a: Math.max(0, Math.min(1, alpha)) };
    }
  }
  const name = /\b([a-z]+)\b/.exec(source)?.[1];
  if (name && NAMED[name]) return { r: NAMED[name][0], g: NAMED[name][1], b: NAMED[name][2], a: 1 };
  return null;
}

function a11yLuminance(color) {
  const channel = (value) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

function a11yContrastRatio(first, second) {
  const a = a11yLuminance(first);
  const b = a11yLuminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function edgeStyle(node) {
  const props = {};
  const vars = { ...(node.parent?.vars || {}) };
  const ancestors = node.ancestors;
  for (const rule of node.rules) {
    if (!matchesSelector(node, rule.selector, ancestors)) continue;
    for (const [prop, val] of Object.entries(rule.decls)) {
      if (prop.startsWith("--")) vars[prop] = val;
      else props[prop] = val;
    }
  }
  const inline = node.attrs.style ? parseDecls(node.attrs.style) : {};
  for (const [prop, val] of Object.entries(inline)) {
    if (prop.startsWith("--")) vars[prop] = val;
    else props[prop] = val;
  }
  let color = node.parent?.color ?? null;
  if ("color" in props) {
    const raw = props.color;
    if (/^(?:inherit|currentcolor)$/i.test(raw.trim())) color = node.parent?.color ?? null;
    else {
      const parsed = parseColor(raw, vars);
      color = parsed && parsed.a >= 0.99 ? parsed : null;
    }
  }
  let background = node.parent?.background ?? null;
  const bgRaw = "background" in props ? props.background : props["background-color"];
  if (bgRaw !== undefined) {
    if (/^(?:inherit|none)$/i.test(bgRaw.trim())) background = node.parent?.background ?? null;
    else {
      const parsed = parseColor(bgRaw, vars);
      if (!parsed) background = null;
      else if (parsed.a <= 0.01) background = node.parent?.background ?? null;
      else background = parsed.a >= 0.99 ? parsed : null;
    }
  }
  const hidden = Boolean(
    node.parent?.hidden
    || SKIP_TAGS.has(node.tag)
    || "hidden" in node.attrs
    || node.classes.has("sr-only")
    || /^(?:none)$/i.test(props.display || "")
    || /^(?:hidden|collapse)$/i.test(props.visibility || ""),
  );
  return { props, vars, color, background, hidden };
}

function parseLength(value, vars) {
  if (value === undefined) return null;
  const raw = a11yResolveVars(value, vars).trim().toLowerCase();
  const match = /^(-?\d*\.?\d+)(px|rem|em)$/.exec(raw);
  if (!match) return null;
  const number = parseFloat(match[1]);
  if (!(number > 0)) return null;
  return match[2] === "px" ? number : number * 16;
}

function smallDimension(exact, minimum) {
  if (exact !== null && minimum !== null) return Math.max(exact, minimum) < 24;
  const value = exact ?? minimum;
  return value !== null && value < 24;
}

function countContrastAndTap(body, css) {
  const rules = parseRules(css);
  const stack = [{ tag: "#root", attrs: {}, classes: new Set(), id: "", vars: {}, color: null, background: null, hidden: false, ancestors: [] }];
  let lowContrast = 0;
  let smallTapTargets = 0;
  const seen = new WeakSet();
  const tokenRe = /<!--[\s\S]*?-->|<\/?([a-zA-Z][\w:-]*)([^>]*)>|([^<]+)/g;
  let match;
  while ((match = tokenRe.exec(body))) {
    const token = match[0];
    if (token.startsWith("<!--")) continue;
    const tagName = match[1]?.toLowerCase();
    if (!tagName) {
      const text = decodeEntities(token).replace(/\s+/g, " ").trim();
      const node = stack[stack.length - 1];
      if (!text || node.hidden || seen.has(node)) continue;
      if (node.color && node.background && a11yContrastRatio(node.color, node.background) < 4.5) {
        seen.add(node);
        lowContrast += 1;
      }
      continue;
    }
    if (token.startsWith("</")) {
      for (let i = stack.length - 1; i > 0; i -= 1) {
        if (stack[i].tag === tagName) {
          stack.length = i;
          break;
        }
      }
      continue;
    }
    const parent = stack[stack.length - 1];
    const attrs = parseAttributes(token);
    const classes = new Set(String(attrs.class || "").split(/\s+/).filter(Boolean));
    const node = {
      tag: tagName,
      attrs,
      classes,
      id: attrs.id || "",
      rules,
      parent,
      ancestors: stack.slice(1),
    };
    Object.assign(node, edgeStyle(node));
    const interactive = (tagName === "a" && "href" in attrs)
      || tagName === "button"
      || tagName === "select"
      || tagName === "textarea"
      || tagName === "summary"
      || (tagName === "input" && (attrs.type || "text").toLowerCase() !== "hidden");
    if (interactive && !node.hidden) {
      const width = parseLength(node.props.width, node.vars);
      const minWidth = parseLength(node.props["min-width"], node.vars);
      const height = parseLength(node.props.height, node.vars);
      const minHeight = parseLength(node.props["min-height"], node.vars);
      if (smallDimension(width, minWidth) || smallDimension(height, minHeight)) smallTapTargets += 1;
    }
    if (!VOID.has(tagName) && !token.endsWith("/>")) stack.push(node);
  }
  return { lowContrast, smallTapTargets };
}

function checkAccessibility(html) {
  const source = String(html ?? "");
  const css = [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]).join("\n");
  const body = source
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, " ");
  const visual = countContrastAndTap(body, css);
  return normalizeCounts({
    imagesWithoutAlt: countMissingAlt(body),
    fieldsWithoutLabel: countUnlabelledFields(body),
    controlsWithoutText: countEmptyControls(body),
    lowContrast: visual.lowContrast,
    smallTapTargets: visual.smallTapTargets,
  });
}

/** Counts before and after, plus the difference that was fixed. Never throws. */
function accessibilityReport(beforeHtml, afterHtml, check = checkAccessibility) {
  try {
    const before = normalizeCounts(check(String(beforeHtml ?? "")));
    const after = normalizeCounts(check(String(afterHtml ?? "")));
    const fixed = {};
    for (const field of FIELDS) fixed[field] = Math.max(0, before[field] - after[field]);
    return { checked: true, before, after, fixed, ...after };
  } catch {
    return null;
  }
}

// ---- shared/fetchpage.js ----
// Uplift — one guarded page fetch, shared by the audit and the upgrade.
// 10 second limit, 2 MB cap, at most 4 redirects, no private addresses.

const FETCH_TIMEOUT_MS = 10_000;
const MAX_HTML_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 4;

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Resolve the host and refuse any address inside a private network. */
async function assertPublicHost(hostname) {
  if (isBlockedHost(hostname)) {
    throw new HttpError(
      403,
      "PRIVATE_ADDRESS",
      "That address points inside a private network. Uplift can only open public websites.",
    );
  }
  const dns = globalThis.Deno;
  if (!dns?.resolveDns) return;
  for (const type of ["A", "AAAA"]) {
    try {
      const records = await dns.resolveDns(hostname, type);
      for (const record of records) {
        if (isBlockedHost(record) || isBlockedIpv4(record)) {
          throw new HttpError(
            403,
            "PRIVATE_ADDRESS",
            "That address points inside a private network. Uplift can only open public websites.",
          );
        }
      }
    } catch (error) {
      if (error instanceof HttpError) throw error;
      // No record of this type, or DNS is unavailable: fetch reports the failure.
    }
  }
}

/**
 * Fetch one public HTML page.
 * @returns {Promise<{html: string, bytes: number, finalUrl: string, status: number}>}
 */
async function fetchPage(startUrl, signal) {
  let current = new URL(startUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    await assertPublicHost(current.hostname);

    let response;
    try {
      response = await fetch(current.toString(), {
        redirect: "manual",
        signal,
        headers: {
          "user-agent": "UpliftBot/1.1 (+https://uplift.site; one page, one audit)",
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
          "accept-language": "de-DE,de;q=0.9,en;q=0.7",
        },
      });
    } catch {
      if (signal.aborted) {
        throw new HttpError(504, "TIMEOUT", "That site did not answer in 10 seconds. Try again, or try the home page.");
      }
      throw new HttpError(502, "SITE_UNREACHABLE", "We could not open that site. Check the address, or try again in a minute.");
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new HttpError(502, "BROKEN_REDIRECT", "That site sent a redirect without a destination.");
      await response.body?.cancel();
      current = new URL(location, current);
      if (current.protocol !== "http:" && current.protocol !== "https:") {
        throw new HttpError(400, "BAD_REDIRECT", "That site redirected to an address Uplift cannot open.");
      }
      continue;
    }

    if (response.status === 404 || response.status === 410) {
      await response.body?.cancel();
      throw new HttpError(404, "NOT_FOUND", "That page does not exist (404). Try the home page of the site.");
    }
    if (response.status === 401 || response.status === 403) {
      await response.body?.cancel();
      throw new HttpError(502, "SITE_BLOCKED", "That site refuses visitors it does not know. Try another page.");
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new HttpError(502, "SITE_ERROR", `That site answered with an error (${response.status}). Try again in a minute.`);
    }

    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    if (contentType && !contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      await response.body?.cancel();
      throw new HttpError(415, "NOT_HTML", "That address does not return a web page. Use the address of a page, not a file.");
    }

    const declared = Number(response.headers.get("content-length") || 0);
    if (declared > MAX_HTML_BYTES) {
      await response.body?.cancel();
      throw new HttpError(413, "TOO_LARGE", "That page is larger than 2 MB of HTML, so Uplift stops before it gets slow.");
    }

    const reader = response.body?.getReader();
    if (!reader) throw new HttpError(502, "EMPTY_RESPONSE", "That site sent an empty answer.");
    const chunks = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.length;
      if (total > MAX_HTML_BYTES) {
        await reader.cancel();
        throw new HttpError(413, "TOO_LARGE", "That page is larger than 2 MB of HTML, so Uplift stops before it gets slow.");
      }
      chunks.push(value);
    }

    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    const charset = /charset=([\w-]+)/i.exec(contentType)?.[1] || "utf-8";
    let html;
    try {
      html = new TextDecoder(charset).decode(bytes);
    } catch {
      html = new TextDecoder("utf-8").decode(bytes);
    }

    return { html, bytes: total, finalUrl: current.toString(), status: response.status };
  }

  throw new HttpError(502, "TOO_MANY_REDIRECTS", "That site redirects too often. Try the final address.");
}

// ---- shared/design-system.js ----
// Uplift — the design system every built page follows.
// One file, read by the rule builder and by the model prompt. Change a token
// here and every new page changes with it.

const DESIGN_SYSTEM = {
  type: {
    body: "clamp(1rem, .96rem + .16vw, 1.08rem)",
    h1: "clamp(2.55rem, 8.8vw, 5.4rem)",
    h2: "clamp(1.8rem, 4.3vw, 3.2rem)",
    h3: "clamp(1.02rem, 1.8vw, 1.22rem)",
    small: ".84rem",
    line: "1.6",
  },
  space: [4, 8, 12, 16, 24, 32, 48, 72, 96],
  measure: "66ch",
  accent: "one accent from the owner's own colours",
  glass: "only on cards that sit over the scene, never on every block",
  target: "44px",
  focus: "2px solid var(--accent-text), offset 3px",
  motion: "prefers-reduced-motion: reduce turns it off",
  alt: "every image has real alt text",
};

const DESIGN_SYSTEM_CSS = `
:root{--step--1:.84rem;--step-0:1rem;--step-1:clamp(1.06rem,2vw,1.22rem);--step-2:clamp(1.3rem,2.6vw,1.6rem);--step-3:clamp(1.8rem,4.3vw,3.2rem);--step-4:clamp(2.55rem,8.8vw,5.4rem);--space-1:4px;--space-2:8px;--space-3:12px;--space-4:16px;--space-5:24px;--space-6:32px;--space-7:48px;--space-8:72px;--space-9:96px;--measure:66ch;--target:44px}
`;

// Fixed opening block shared by every model prompt. Never put a date, a random
// id or per-build data in it: providers cache this exact prefix.
const MODEL_PROMPT_PREFIX = [
  "You are Uplift's website writer for small business pages.",
  "Use only the facts in the customer page. Never invent a price, time, address, person, review or award.",
  "Keep every fact and every working part exact. Write in the page's own language.",
].join("\n");

const DESIGN_SYSTEM_PROMPT = [
  "DESIGN SYSTEM — every built page follows this, without exception:",
  "- Type scale: body 1rem to 1.08rem, h1 clamp(2.55rem, 8.8vw, 5.4rem), h2 clamp(1.8rem, 4.3vw, 3.2rem), h3 1.02rem to 1.22rem. Line height 1.6 for body, 1.04 for headings.",
  "- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 72, 96 px. Use the scale, not random values.",
  "- One accent colour from the owner's own colours. Use it for the primary action, the active tab and the focus ring. Do not add a second accent.",
  "- Maximum line length 66ch for body text. Full-width sections with a real grid inside, never a narrow column in a wide empty band.",
  "- Glass panels only where they help: the header, one hero card, one facts card. Do not make every block glass.",
  "- Every link, button, tab and form control is at least 44 px tall.",
  "- Every focusable element has a visible focus ring: 2px solid var(--accent-text), offset 3px.",
  "- Every image has real alt text. Decorative shapes use aria-hidden.",
  "- Motion stops when the phone asks for less: @media (prefers-reduced-motion: reduce).",
  "- The first screen is a full-height hero. The page has at least six real sections and is never shorter than three phone screens.",
].join("\n");

// ---- shared/answers.js ----
// Uplift — the owner's answers before the build.
// The form asks five things. These functions clean the answers, keep them in
// the saved page and make a rebuild use the same choices.

const FEATURE_OPTIONS = [
  "contact",
  "prices",
  "shop",
  "bookings",
  "hours",
  "gallery",
  "player",
  "blog",
  "settings",
];

const TONES = ["calm", "bold", "playful", "premium"];

const DEFAULT_ANSWERS = {
  colours: "keep",
  visuals: "keep",
  features: [],
  tone: "calm",
  lang: "",
  brief: "",
};

function answerClean(value, max = 600) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function langOf(value, fallback = "en") {
  const raw = answerClean(value, 12).toLowerCase();
  if (/^[a-z]{2}(-[a-z]{2,8})?$/.test(raw)) return raw;
  return fallback;
}

/** Clean one answer object. Unknown choices fall back to the safe default. */
function normalizeAnswers(raw, page = {}) {
  const input = raw && typeof raw === "object" ? raw : {};
  const features = Array.isArray(input.features)
    ? [...new Set(input.features.map((item) => answerClean(item, 20).toLowerCase()).filter((item) => FEATURE_OPTIONS.includes(item)))]
    : [];
  return {
    colours: input.colours === "new" ? "new" : "keep",
    visuals: input.visuals === "new" ? "new" : "keep",
    features,
    tone: TONES.includes(input.tone) ? input.tone : "calm",
    lang: langOf(input.lang || page.lang || "en", langOf(page.lang || "en")),
    brief: answerClean(input.brief, 600),
  };
}

/** The form's preselection: only what the old page really has. */
function answersFromFeatures(features = [], page = {}) {
  const kinds = new Set((features || []).map((item) => (typeof item === "string" ? item : item?.kind)).filter(Boolean));
  const picked = FEATURE_OPTIONS.filter((kind) => kinds.has(kind));
  return normalizeAnswers({ ...DEFAULT_ANSWERS, features: picked }, page);
}

/** A short, plain line for the result screen. */
function answersLine(answers) {
  const value = normalizeAnswers(answers);
  const parts = [];
  if (value.colours === "new") parts.push("new palette");
  if (value.visuals === "new") parts.push("new visuals");
  if (value.features.length) parts.push(value.features.join(", "));
  if (value.tone !== "calm") parts.push(value.tone);
  if (value.brief) parts.push("your description");
  return parts.join(" · ");
}

// ---- shared/features.js ----
// Uplift — keep every working part of the old page.
// Read the old page for the parts a visitor can use, then prove the new page
// has the same parts. A part the builder cannot rebuild is a failure, not a
// silent drop.

const FEATURE_LABELS = {
  contact: "contact links",
  prices: "prices",
  shop: "shop",
  bookings: "bookings",
  hours: "opening hours",
  gallery: "gallery",
  player: "play button or player",
  blog: "blog or news",
  settings: "settings",
  menu: "menu",
  tabs: "tabs",
  form: "form",
  filters: "filters",
  search: "search",
  external: "external link",
  list: "list",
};

function has(html, pattern) {
  return pattern.test(String(html ?? ""));
}

function featureCount(html, pattern) {
  return (String(html ?? "").match(pattern) || []).length;
}

function featureHost(value) {
  try {
    return new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function externalLinks(html, base) {
  const host = featureHost(base);
  if (!host) return 0;
  let found = 0;
  for (const match of String(html ?? "").matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["']/gi)) {
    const href = match[1];
    if (!/^https?:\/\//i.test(href)) continue;
    const target = featureHost(href);
    if (target && target !== host) found += 1;
  }
  return found;
}

/** Every working part on the old page, with a short proof. */
function detectFeatures(html, base = "") {
  const source = String(html ?? "");
  const found = [];
  const add = (kind, evidence, amount = 1) => {
    if (!found.some((item) => item.kind === kind)) found.push({ kind, label: FEATURE_LABELS[kind] || kind, evidence, count: amount });
  };

  if (has(source, /href\s*=\s*["'](?:tel|mailto):/i)) add("contact", "tel: or mailto: link");
  if (has(source, /(?:€|eur\b|chf\b|\$|£)\s*\d|\d[\d.,]*\s*(?:€|eur\b|chf\b|\$|£)/i)) add("prices", "price with a currency");
  if (has(source, /\b(?:shop|warenkorb|cart|basket|buy|kaufen|produkt|product)\b/i) && has(source, /(?:€|eur\b|chf\b|\$|£)\s*\d|\d[\d.,]*\s*(?:€|eur\b|chf\b|\$|£)/i)) add("shop", "shop words and a price");
  if (has(source, /\b(?:book|booking|termin|reserv|appointment|reserve|buchen)\b/i)) add("bookings", "booking word");
  if (has(source, /\b(?:mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\b/i) && has(source, /\b\d{1,2}[:.]\d{2}\b/)) add("hours", "day and time");
  if (featureCount(source, /<img\b/gi) >= 2 || has(source, /class\s*=\s*["'][^"']*(?:gallery|slider|carousel|lightbox)/i)) add("gallery", "two pictures or a gallery");
  if (has(source, /<(?:audio|video)\b/i) || has(source, /class\s*=\s*["'][^"']*play|aria-label\s*=\s*["'][^"']*play/i) || has(source, /youtube|vimeo|spotify|soundcloud/i)) add("player", "audio, video or a play control");
  if (has(source, /\b(?:blog|news|artikel|beitrag|article|post)\b/i)) add("blog", "blog or news word");
  if (has(source, /\b(?:settings|einstellungen|preferences|style-switch|theme|dark mode|contrast)\b/i)) add("settings", "settings control");
  if (has(source, /<nav\b/i) && featureCount(source, /<a\b/gi) >= 2) add("menu", "nav with links");
  if (has(source, /role\s*=\s*["']tab|class\s*=\s*["'][^"']*\btabs?\b/i)) add("tabs", "tab control");
  if (has(source, /<form\b/i)) add("form", "form element");
  if (has(source, /\b(?:filter|sort|sortieren|filtern)\b/i) && has(source, /<(?:select|input)\b/i)) add("filters", "filter control");
  if (has(source, /type\s*=\s*["']search|role\s*=\s*["']search/i)) add("search", "search field");
  if (externalLinks(source, base) > 0) add("external", "link to another site", externalLinks(source, base));
  if (featureCount(source, /<li\b/gi) >= 3) add("list", "list with three or more items", featureCount(source, /<li\b/gi));

  return found;
}

/** The parts a page object can prove without the original HTML. */
function featuresFromPage(page = {}) {
  const found = [];
  const add = (kind) => {
    if (!found.some((item) => item.kind === kind)) found.push({ kind, label: FEATURE_LABELS[kind] || kind, evidence: "from the page", count: 1 });
  };
  if ((page.links || []).some((link) => /^(tel|mailto):/i.test(link.href))) add("contact");
  if ((page.fields || []).length) add("form");
  if ((page.images || []).length >= 2) add("gallery");
  if ((page.links || []).length >= 2) add("menu");
  if ((page.media || []).length) add("player");
  if ((page.paragraphs || []).some((text) => /(?:€|eur\b|chf\b|\$|£)\s*\d/i.test(text))) add("prices");
  if ((page.paragraphs || []).some((text) => /\b(?:mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun)\b/i.test(text) && /\b\d{1,2}[:.]\d{2}\b/.test(text))) add("hours");
  return found;
}

/** Prove the new page still has each old part, and say how. */
function verifyFeatures(features, html) {
  const source = String(html ?? "");
  const checks = (features || []).map((feature) => {
    const kind = typeof feature === "string" ? feature : feature.kind;
    let ok = false;
    let proof = "";
    if (kind === "contact") { ok = /href\s*=\s*["'](?:tel|mailto):/i.test(source); proof = "tel: or mailto: link"; }
    else if (kind === "prices") { ok = /(?:€|eur\b|chf\b|\$|£)\s*\d|\d[\d.,]*\s*(?:€|eur\b|chf\b|\$|£)/i.test(source); proof = "price with a currency"; }
    else if (kind === "shop") { ok = /data-shop|class\s*=\s*["'][^"']*shop/i.test(source) && /data-add/i.test(source) && /data-cart/i.test(source) && /(?:€|eur\b|chf\b|\$|£)\s*\d|\d[\d.,]*\s*(?:€|eur\b|chf\b|\$|£)/i.test(source); proof = "shop cards with prices and a working cart"; }
    else if (kind === "bookings") { ok = /data-book|href\s*=\s*["'][^"']*(?:book|termin|reserv)/i.test(source); proof = "booking action"; }
    else if (kind === "hours") { ok = /\b(?:mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(source) && /\b\d{1,2}[:.]\d{2}\b/.test(source); proof = "day and time"; }
    else if (kind === "gallery") { ok = /data-gallery-slider|class\s*=\s*["'][^"']*gallery/i.test(source) || featureCount(source, /<img\b/gi) >= 2; proof = /data-gallery-slider/.test(source) ? "gallery slider with previous and next" : "gallery or two pictures"; }
    else if (kind === "player") { ok = /<(?:audio|video)\b[^>]*controls|data-player/i.test(source); proof = "native player or play control"; }
    else if (kind === "blog") { ok = /data-blog|class\s*=\s*["'][^"']*blog/i.test(source); proof = "news cards"; }
    else if (kind === "settings") { ok = /data-settings|data-style-switch/i.test(source); proof = "settings or style switch"; }
    else if (kind === "menu") { ok = /<nav\b/i.test(source); proof = "nav"; }
    else if (kind === "tabs") { ok = /data-tabs|role\s*=\s*["']tab/i.test(source); proof = "tab control"; }
    else if (kind === "form") { ok = /<form\b/i.test(source); proof = "form"; }
    else if (kind === "filters") { ok = /data-filter/i.test(source); proof = "filter control"; }
    else if (kind === "search") { ok = /type\s*=\s*["']search|data-filter/i.test(source); proof = "search field"; }
    else if (kind === "external") { ok = /href\s*=\s*["']https?:\/\//i.test(source); proof = "external link"; }
    else if (kind === "list") { ok = /<(?:ul|ol)\b/i.test(source); proof = "list"; }
    return { kind, label: FEATURE_LABELS[kind] || kind, ok, proof };
  });
  const kept = checks.filter((check) => check.ok).length;
  return { total: checks.length, kept, checks, ok: kept === checks.length };
}

// ---- shared/model-providers.js ----
// Uplift — model providers, in the order the owner asked for.
// NVIDIA first, then Gemini, then OpenRouter. OpenAI stays as a last resort
// for older deployments. Every call is capped at 60 seconds and every failure
// is silent: the rule builder still returns a complete page.

const MODEL_TIMEOUT_MS = 60_000;
const NVIDIA_BASE = "https://integrate.api.nvidia.com/v1";
const NVIDIA_MODELS = ["nvidia/nemotron-3-ultra-550b-a55b", "z-ai/glm-5.3-flash"];
const OPENROUTER_BASE = "https://openrouter.ai/api/v1";

/** The providers that have a key, in the owner's order. */
function providerPlan(keys = {}) {
  const plan = [];
  if (keys.nvidia) plan.push({ id: "nvidia", label: "NVIDIA", key: keys.nvidia, models: NVIDIA_MODELS });
  if (keys.gemini) plan.push({ id: "gemini", label: "Gemini", key: keys.gemini, models: [] });
  if (keys.openrouter) plan.push({ id: "openrouter", label: "OpenRouter", key: keys.openrouter, models: [keys.openrouterModel || "openrouter/auto"] });
  if (keys.openai) plan.push({ id: "openai", label: "OpenAI", key: keys.openai, models: [keys.openaiModel || "gpt-4o-mini"] });
  return plan;
}

/** The chat body both NVIDIA and OpenRouter accept. */
function chatBody(model, prompt, maxTokens = 8192) {
  return {
    model,
    temperature: 0.55,
    max_tokens: maxTokens,
    messages: [
      { role: "system", content: "You write complete web pages. Answer with raw HTML only." },
      { role: "user", content: prompt },
    ],
  };
}

// ---- shared/schema.js ----
// Uplift — structured data for generated customer pages.
// One LocalBusiness block on the home page only, built from facts the visitor
// can see on the page. No ratings, reviews, FAQPage or HowTo.

function schemaText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

/**
 * Turn a visible address string into a PostalAddress with only the parts shown.
 * e.g. "Lindenstraße 14, 04105 Leipzig" -> streetAddress, postalCode, addressLocality.
 * @returns {object|null}
 */
function postalAddress(value) {
  const text = schemaText(value);
  if (!text) return null;
  let streetAddress = "";
  let postalCode = "";
  let addressLocality = "";

  const inline = text.match(/^(.+?\s+\d+[a-zA-Z]?)\s+(\d{4,5})\s+(.+)$/);
  if (inline && !text.includes(",")) {
    streetAddress = schemaText(inline[1]);
    postalCode = inline[2];
    addressLocality = schemaText(inline[3]);
  } else {
    for (const raw of text.split(/\s*,\s*/)) {
      const part = schemaText(raw);
      if (!part) continue;
      if (!postalCode) {
        const postalFirst = part.match(/^(\d{4,5})\s+(.+)$/);
        if (postalFirst) {
          postalCode = postalFirst[1];
          addressLocality = schemaText(postalFirst[2]);
          continue;
        }
        const postcodeOnly = part.match(/^(\d{4,5})$/);
        if (postcodeOnly) {
          postalCode = postcodeOnly[1];
          continue;
        }
        const uk = part.match(/^(.+?)\s+([A-Z]{1,2}\d{1,2}[A-Z]?\s?\d[A-Z]{2})$/i);
        if (uk) {
          addressLocality = schemaText(uk[1]);
          postalCode = uk[2].toUpperCase();
          continue;
        }
        const trailing = part.match(/^(.+?)\s+(\d{4,5})$/);
        if (trailing && !/\d/.test(trailing[1])) {
          addressLocality = addressLocality ? `${addressLocality}, ${schemaText(trailing[1])}` : schemaText(trailing[1]);
          postalCode = trailing[2];
          continue;
        }
      }
      if (!streetAddress && /\d/.test(part)) streetAddress = part;
      else if (!addressLocality) addressLocality = part;
      else if (!streetAddress) streetAddress = part;
    }
  }

  if (!streetAddress && !postalCode) return null;
  const out = { "@type": "PostalAddress" };
  if (streetAddress) out.streetAddress = streetAddress;
  if (postalCode) out.postalCode = postalCode;
  if (addressLocality) out.addressLocality = addressLocality;
  return out;
}

function normaliseHours(value) {
  const lines = (Array.isArray(value) ? value : [value])
    .map(schemaText)
    .filter(Boolean)
    .map((line) => line.replace(/[–—−]/g, "-").replace(/\s*-\s*/g, "-").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (!lines.length) return "";
  return lines.length === 1 ? lines[0] : lines;
}

/** JSON that is safe inside a <script> element: no raw closing tag, quotes stay escaped. */
function scriptJson(value) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/**
 * The single LocalBusiness JSON-LD script for a generated home page.
 * Key order is fixed so output is deterministic.
 */
function localBusinessJsonLd({ name, address, telephone, openingHours, url } = {}) {
  const cleanName = schemaText(name);
  if (!cleanName) return "";
  const data = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: cleanName,
  };
  const addr = typeof address === "object" && address ? postalAddressFromObject(address) : postalAddress(address);
  if (addr) data.address = addr;
  const phone = schemaText(telephone);
  if (phone) data.telephone = phone;
  const hours = normaliseHours(openingHours);
  if (hours) data.openingHours = hours;
  const link = schemaText(url);
  if (/^https?:\/\//i.test(link)) data.url = link;
  return `<script type="application/ld+json">${scriptJson(data)}</script>`;
}

function postalAddressFromObject(address) {
  const out = { "@type": "PostalAddress" };
  const street = schemaText(address.streetAddress);
  const postal = schemaText(address.postalCode);
  const locality = schemaText(address.addressLocality);
  if (street) out.streetAddress = street;
  if (postal) out.postalCode = postal;
  if (locality) out.addressLocality = locality;
  return Object.keys(out).length > 1 ? out : null;
}

// ---- shared/meta.js ----
// Uplift — share metadata for generated customer pages.
// Every value comes from the page's own title, description and visible
// business name. Canonical and og:url appear only when a known absolute URL
// exists; previews and local files get neither.

const SHARE_META_KEYS = new Set([
  "og:title",
  "og:description",
  "og:type",
  "og:site_name",
  "og:url",
  "twitter:card",
  "twitter:title",
  "twitter:description",
]);

function shareMetaEscape(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function shareMetaClean(value) {
  return String(value ?? "").replace(/[\u00a0\s]+/g, " ").trim();
}

function shareMetaDecode(value) {
  return String(value ?? "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** Return a clean absolute http(s) URL, or an empty string. */
function shareMetaUrl(value) {
  const raw = shareMetaClean(value);
  if (!raw) return "";
  try {
    const url = new URL(raw);
    if (!/^https?:$/.test(url.protocol) || !url.hostname) return "";
    return url.href;
  } catch {
    return "";
  }
}

/** The absolute address of one file in a site, from its base address. */
function shareMetaPageUrl(base, file = "index.html") {
  const clean = shareMetaUrl(base);
  if (!clean) return "";
  try {
    const url = new URL(clean);
    url.hash = "";
    url.search = "";
    if (/\.html?$/i.test(url.pathname)) url.pathname = url.pathname.replace(/[^/]+$/, "");
    if (!url.pathname.endsWith("/")) url.pathname += "/";
    const root = url.href;
    if (!file || file === "index.html") return root;
    return new URL(String(file).replace(/^\/+/, ""), root).href;
  } catch {
    return "";
  }
}

/** Stable head block for one generated page. */
function shareMetaTags({ title = "", description = "", siteName = "", url = "" } = {}) {
  const cleanTitle = shareMetaClean(title);
  const cleanDescription = shareMetaClean(description);
  const cleanSiteName = shareMetaClean(siteName);
  const cleanUrl = shareMetaUrl(url);
  const lines = [];
  if (cleanUrl) lines.push(`<link rel="canonical" href="${shareMetaEscape(cleanUrl)}">`);
  if (cleanTitle) lines.push(`<meta property="og:title" content="${shareMetaEscape(cleanTitle)}">`);
  if (cleanDescription) lines.push(`<meta property="og:description" content="${shareMetaEscape(cleanDescription)}">`);
  lines.push(`<meta property="og:type" content="website">`);
  if (cleanSiteName) lines.push(`<meta property="og:site_name" content="${shareMetaEscape(cleanSiteName)}">`);
  if (cleanUrl) lines.push(`<meta property="og:url" content="${shareMetaEscape(cleanUrl)}">`);
  lines.push(`<meta name="twitter:card" content="summary">`);
  if (cleanTitle) lines.push(`<meta name="twitter:title" content="${shareMetaEscape(cleanTitle)}">`);
  if (cleanDescription) lines.push(`<meta name="twitter:description" content="${shareMetaEscape(cleanDescription)}">`);
  return lines.join("\n");
}

function shareMetaAttr(tag, name) {
  const match = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>]+))`, "i").exec(tag);
  return match ? (match[1] ?? match[2] ?? match[3] ?? "") : "";
}

function shareMetaKey(tag) {
  const property = shareMetaAttr(tag, "property").toLowerCase();
  return property || shareMetaAttr(tag, "name").toLowerCase();
}

/** Read one existing share meta value, decoded, from a head. */
function shareMetaValue(html, key) {
  const wanted = String(key || "").toLowerCase();
  for (const tag of String(html ?? "").match(/<meta\b[^>]*>/gi) || []) {
    if (shareMetaKey(tag) === wanted) return shareMetaDecode(shareMetaAttr(tag, "content"));
  }
  return "";
}

/**
 * Replace the share tags this helper owns, so a page never carries duplicates.
 * Existing og:image and twitter:image tags are left exactly as they are.
 */
function shareMetaApply(html, data = {}) {
  let next = String(html ?? "");
  next = next.replace(/[ \t]*<meta\b[^>]*>[ \t]*\r?\n?/gi, (tag) => {
    const key = shareMetaKey(tag);
    return SHARE_META_KEYS.has(key) ? "" : tag;
  });
  next = next.replace(/[ \t]*<link\b[^>]*>[ \t]*\r?\n?/gi, (tag) => {
    const rel = shareMetaAttr(tag, "rel").toLowerCase();
    return rel === "canonical" ? "" : tag;
  });
  const block = shareMetaTags(data);
  if (!block) return next;
  if (/<\/head>/i.test(next)) return next.replace(/<\/head>/i, `${block}\n</head>`);
  return next;
}

// ---- shared/page.js ----
// Uplift — the generated customer page. One HTML file, inline CSS and a small
// inline script. No external fonts, styles or scripts. All content comes from
// the customer's page; the structure and design come from Uplift.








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
function chooseHeroImage(images = [], ogImage = null, logo = null) {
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
function renderPage(plan, page, options = {}) {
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

// ---- shared/copy-guard.js ----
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

const FILLER = [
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
function ownerText(page) {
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
function fillerIn(text) {
  const t = lower(text);
  return FILLER.filter((phrase) => new RegExp(`(^|[^a-z])${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`, "i").test(t));
}

function numbersIn(text) {
  return (String(text || "").match(/\d[\d.,]*/g) || []).map((n) => n.replace(/[.,]+$/, ""));
}

/** True when a sentence makes a claim, or names a number, the page cannot back. */
function unsupportedClaim(sentence, pageText) {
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
function cleanParagraph(text, page, hints = []) {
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
function buildHeadline(page) {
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
function guardPlan(plan, page) {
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

// ---- shared/upgrade-images.js ----
// Uplift — public picture links for one upgrade.
// Link builders only: no picture is fetched, cached or proxied here. Snap is
// the default; Thum.io and screenshotapi.to stay available through the service
// option as fallbacks.
// Pure JS: runs in Deno (edge function) and in Node (tests).


const PICTURE_WIDTH = 600;
const UPLIFT_SITE_ORIGIN = "https://uplift-nro00c.freebuff.site";
const PICTURE_SERVICES = ["thum", "snap", "screenshotapi"];

const PREVIEW_HOST_RE = /^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?$/;

/**
 * One picture link for a public page address, or "" when the address is not
 * safe or the service is unknown. Only http(s) public addresses pass.
 */
function pictureServiceLink(target, service = "snap") {
  const checked = validateTargetUrl(target);
  if (!checked.ok) return "";
  if (!PICTURE_SERVICES.includes(service)) return "";
  const url = checked.url;
  if (service === "snap") return `https://snap.i2dev.com/v1/screenshot?url=${encodeURIComponent(url)}`;
  if (service === "screenshotapi") return `https://screenshotapi.to/api/v1/public/screenshot?url=${encodeURIComponent(url)}`;
  return `https://image.thum.io/get/width/${PICTURE_WIDTH}/${url}`;
}

/** Public Uplift preview address of the upgrade kept for one public host. */
function upgradePreviewAddress(customerUrl) {
  const checked = validateTargetUrl(customerUrl);
  if (!checked.ok) return "";
  let host = "";
  try {
    host = new URL(checked.url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
  if (!host || !PREVIEW_HOST_RE.test(host) || isBlockedHost(host)) return "";
  const preview = `${UPLIFT_SITE_ORIGIN}/upgrade/${encodeURIComponent(host)}`;
  const previewCheck = validateTargetUrl(preview);
  return previewCheck.ok ? previewCheck.url : "";
}

/**
 * Optional beforeImage and afterImage links for a validated upgrade address.
 * Missing or unsafe input yields an empty object, so no field is added.
 */
function buildUpgradeImageLinks(input = {}, service = "snap") {
  const raw = typeof input === "string"
    ? input
    : input && typeof input === "object"
      ? String(input.finalUrl || input.url || "")
      : "";
  const source = validateTargetUrl(raw);
  if (!source.ok) return {};
  const out = {};
  const beforeImage = pictureServiceLink(source.url, service);
  if (beforeImage) out.beforeImage = beforeImage;
  const preview = upgradePreviewAddress(source.url);
  const afterImage = preview ? pictureServiceLink(preview, service) : "";
  if (afterImage) out.afterImage = afterImage;
  return out;
}

/** Add the links only when they exist. Without them the payload is unchanged. */
function attachUpgradeImageLinks(payload, input, service = "snap") {
  if (!payload || typeof payload !== "object") return payload;
  const links = buildUpgradeImageLinks(input, service);
  if (!links.beforeImage && !links.afterImage) return payload;
  return { ...payload, ...links };
}

// ---- shared/upgrade.js ----
// Uplift — the rule-based upgrade builder.
// Takes the HTML of one page and returns a complete, self-contained new page:
// inline CSS, no scripts, no external files, no new images. The words, links,
// form fields and images come from the original page. The design is Uplift's.
//
// Runs in Deno (edge function) and Node (tests). No dependencies.











const MAX_TEXT_CHARS = 12_000;
const MAX_PARAGRAPHS = 18;
const MAX_SECTIONS = 8;
const MAX_LINKS = 12;
const MAX_IMAGES = 8;
const MAX_FIELDS = 6;
const BEFORE_PREVIEW_MAX = 300_000;

const STRINGS = {
  en: {
    links: "Links",
    photos: "Photos",
    contact: "Contact",
    send: "Send",
    original: "Original page",
    rebuilt: "Rebuilt with Uplift",
    image: "Image",
    photo: "Photo",
    field: "Field",
    yourPage: "Your page",
    website: "website",
    tail: "Clear text, larger buttons and a page that fits a phone.",
    cta: "Get in touch",
    skip: "Skip to content",
    about: "About this page",
    more: "More about this page",
    footerNote: "All words, links and pictures come from the original page. Nothing was added or invented.",
  },
  de: {
    links: "Links",
    photos: "Bilder",
    contact: "Kontakt",
    send: "Senden",
    original: "Originalseite",
    rebuilt: "Mit Uplift neu gebaut",
    image: "Bild",
    photo: "Foto",
    field: "Feld",
    yourPage: "Ihre Seite",
    website: "Webseite",
    tail: "Klarer Text, größere Schaltflächen und eine Seite, die aufs Telefon passt.",
    cta: "Kontakt aufnehmen",
    skip: "Zum Inhalt springen",
    about: "Über diese Seite",
    more: "Mehr zur Seite",
    footerNote: "Alle Texte, Links und Bilder stammen von der ursprünglichen Seite. Nichts wurde hinzugefügt oder erfunden.",
  },
};

function strings(lang) {
  return STRINGS[String(lang || "en").slice(0, 2).toLowerCase()] || STRINGS.en;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanText(value) {
  return decodeEntities(String(value ?? ""))
    .replace(/[\u00a0\s]+/g, " ")
    .trim();
}

function hostOf(value) {
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return String(value || "").replace(/^https?:\/\//i, "").split("/")[0] || "";
  }
}

function readMeta(head, key) {
  const tags = String(head).match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const attrs = parseAttributes(tag);
    const name = (attrs.name || attrs.property || "").toLowerCase();
    if (name === key) return attrs.content || "";
  }
  return "";
}

function absoluteUrl(href, base) {
  const raw = String(href || "").trim();
  if (!raw) return "";
  const lower = raw.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("#")) return "";
  try {
    const url = new URL(raw, base || undefined);
    if (["http:", "https:", "mailto:", "tel:"].includes(url.protocol)) return url.toString();
  } catch {
    /* a relative link with no base cannot be kept */
  }
  return "";
}

function humanize(value) {
  return cleanText(String(value || "").replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[-_]+/g, " "));
}

function dialHref(value) {
  const text = cleanText(value);
  const digits = text.replace(/\D+/g, "");
  if (digits.length < 7 || digits.length > 18) return "";
  if (text.startsWith("+")) return `tel:+${digits}`;
  if (digits.startsWith("00")) return `tel:+${digits.slice(2)}`;
  return `tel:${digits}`;
}

function findPhone(source, cleaned) {
  const seen = new Set();
  const list = [];
  const add = (text, href = "") => {
    const display = cleanText(text);
    const digits = display.replace(/\D+/g, "");
    if (digits.length < 7 || digits.length > 18) return;
    if (seen.has(digits)) return;
    seen.add(digits);
    const dial = href && /^tel:/i.test(href) ? href : dialHref(display);
    if (!dial) return;
    list.push({ text: display, href: dial });
  };
  for (const match of String(source).matchAll(/<a\b[^>]*\bhref\s*=\s*(["'])(tel:[^"']+)\1[^>]*>([\s\S]*?)<\/a>/gi)) {
    const href = decodeEntities(match[2]).replace(/\s+/g, "");
    const label = cleanText(stripTags(match[3]));
    let number = /\d/.test(label) ? label : cleanText(href.slice(4));
    try {
      number = cleanText(decodeURIComponent(number));
    } catch {
      /* keep the raw text */
    }
    add(number, href);
  }
  const text = findPhoneNumber(decodeEntities(stripTags(cleaned)));
  if (text) add(text);
  return list;
}

function findReviewProof(source, cleaned, blocks, paragraphs, rawLines) {
  const ratingRe = /(?:\b\d(?:[.,]\d)?\s*(?:\/\s*5|von\s*5|out of\s*5|stars?|sterne?)\b|(?:bewertung|rating|sterne|stars)\D{0,12}\d[.,]\d|\b\d(?:[.,]\d)?\s*[★⭐]|[★⭐]{3,})/i;
  const reviewRe = /\b(?:bewertung|bewertungen|rezension|review|reviews|testimonial|kundenstimme|rating|sterne|stars|trustpilot)\b/i;
  const attributionRe = /(?:[-–—]\s*[\p{L}][\p{L}.'’\- ]{1,40}|\b(?:von|by)\s+[\p{L}][\p{L}.'’\- ]{1,40})\s*$/u;
  const quoteRe = /[„“”"«»]/;
  const candidates = [];
  const seen = new Set();
  const add = (text, name = "", short = false) => {
    const clean = cleanText(text).replace(/^[•·*\-–—]\s*/, "").trim();
    const cleanName = cleanText(name).replace(/^[–—]\s*/, "").trim();
    const min = short && /\d/.test(clean) ? 3 : 6;
    if (clean.length < min || clean.length > 240 || !(/\p{L}/u.test(clean) || /\d/.test(clean))) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push({ text: clean, name: cleanName });
  };
  const src = String(source || "");
  for (const match of src.matchAll(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>(?:\s*<cite\b[^>]*>([\s\S]*?)<\/cite>)?/gi)) {
    const text = cleanText(stripTags(match[1]));
    const name = cleanText(stripTags(match[2] || ""));
    const open = match[0].slice(0, match[0].indexOf(">") + 1);
    const marked = /class\s*=\s*["'][^"']*(?:review|testimonial|rating|stars?|sterne|bewertung|kundenstimme)[^"']*["']/i.test(open);
    if (text && (name || marked || ratingRe.test(text) || reviewRe.test(text) || quoteRe.test(text) || attributionRe.test(text))) add(text, name);
  }
  for (const match of src.matchAll(/<([a-z0-9]+)\b([^>]*\b(?:class|id)\s*=\s*["'][^"']*(?:review|testimonial|rating|stars?|sterne|bewertung|kundenstimme|feedback)[^"']*["'][^>]*)>([\s\S]*?)<\/\1>/gi)) {
    const inner = match[3];
    const cite = inner.match(/<cite\b[^>]*>([\s\S]*?)<\/cite>/i);
    const name = cite ? cleanText(stripTags(cite[1])) : "";
    const text = cleanText(stripTags(inner.replace(/<cite\b[^>]*>[\s\S]*?<\/cite>/gi, " ")));
    if (!text || text.length > 220) continue;
    const headingOnly = /^(?:bewertungen?|reviews?|kundenstimmen|testimonials?|rating|sterne|stars|feedback)$/i.test(text);
    if (headingOnly) continue;
    const ratingMarked = /\b(?:class|id)\s*=\s*["'][^"']*(?:rating|stars?|sterne|bewertung)[^"']*["']/i.test(match[2]);
    const looks = ratingRe.test(text) || quoteRe.test(text) || name || (reviewRe.test(text) && /[.!?]/.test(text) && text.length >= 15) || text.length >= 6;
    if (looks) add(text, name, ratingRe.test(text) || (ratingMarked && /^\s*\d(?:[.,]\d)?(?:\s*\/\s*5)?\s*$/.test(text)));
  }
  const lines = [
    ...(blocks || []).map((block) => block.text),
    ...(paragraphs || []),
    ...(rawLines || []),
    ...String(cleaned || "")
      .replace(/<\/(?:p|div|section|article|li|blockquote|figcaption|h[1-6])>/gi, "\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .split("\n")
      .map((line) => cleanText(stripTags(line))),
  ];
  for (const line of lines) {
    if (!line || line.length < 6 || line.length > 240) continue;
    const isRating = ratingRe.test(line);
    const isReview = reviewRe.test(line) && (/[.!?]/.test(line) || quoteRe.test(line) || attributionRe.test(line)) && line.length >= 15;
    const isQuote = quoteRe.test(line) && (attributionRe.test(line) || /[.!?]/.test(line));
    const namedQuote = /[.!?]/.test(line) && attributionRe.test(line) && line.length <= 180;
    if (isRating || isReview || isQuote || namedQuote) add(line);
  }
  candidates.sort((a, b) => (Number(Boolean(b.name)) - Number(Boolean(a.name))) || (Number(quoteRe.test(b.text)) - Number(quoteRe.test(a.text))));
  return candidates[0] || null;
}

function srcsetCandidates(value, base) {
  const out = [];
  for (const part of String(value || "").split(",")) {
    const bits = part.trim().split(/\s+/).filter(Boolean);
    if (!bits.length) continue;
    const src = absoluteUrl(bits[0], base);
    if (!src) continue;
    const descriptor = /^\d+(?:\.\d+)?[wx]$/i.test(bits[1] || "") ? bits[1] : "";
    out.push({ src, descriptor });
  }
  return out;
}

function imageDimensions(attrs, srcset) {
  let width = Math.round(Number(String(attrs.width || "").replace(/[^\d.]/g, "")) || 0);
  let height = Math.round(Number(String(attrs.height || "").replace(/[^\d.]/g, "")) || 0);
  for (const part of srcset) {
    const match = String(part.descriptor || "").match(/^(\d+)w$/i);
    if (match) width = Math.max(width, Number(match[1]));
  }
  return { width, height };
}

/**
 * Read the useful content out of one page.
 * @returns {{lang: string, title: string, description: string, siteName: string, host: string,
 *   h1: string, intro: string, paragraphs: string[], sections: {heading: string, paragraphs: string[]}[],
 *   links: {href: string, text: string}[], images: {src: string, alt: string, name: string}[],
 *   fields: {label: string, type: string, name: string, placeholder: string, required: boolean, options: {value: string, text: string}[]}[],
 *   form: {action: string, method: string}, scriptTags: number}}
 */
function extractPage(html, url = "", finalUrl = "") {
  const source = String(html ?? "");
  const base = finalUrl || url || "";
  const head = source.match(/<head[^>]*>([\s\S]*?)<\/head>/i)?.[1] || source;
  const htmlTag = source.match(/<html\b[^>]*>/i);
  const langRaw = htmlTag ? parseAttributes(htmlTag[0]).lang || "" : "";
  const lang = /^[a-z]{2}(-[a-z]{2,8})?$/i.test(langRaw.trim())
    ? langRaw.trim().toLowerCase()
    : /^[a-z]{2}\b/i.test(langRaw.trim())
      ? langRaw.trim().slice(0, 2).toLowerCase()
      : "en";

  const title = cleanText((source.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "");
  const description = cleanText(readMeta(head, "description") || readMeta(head, "og:description"));
  const siteName = cleanText(readMeta(head, "og:site_name"));
  const host = hostOf(base);
  const scriptTags = (source.match(/<script\b/gi) || []).length;

  const body = (source.match(/<body[^>]*>([\s\S]*)<\/body>/i) || [])[1] || source;
  const cleaned = body
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<div[^>]*class="[^"]*\bdemo-bar\b[^"]*"[^>]*>[\s\S]*?<\/div>/gi, " ")
    .replace(/<(script|style|noscript|template|svg|iframe|object|embed|canvas)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(script|style|link|meta|base|source|track)\b[^>]*>/gi, " ");

  // Links first: their labels help us drop navigation from the body copy.
  const links = [];
  const seenHref = new Set();
  for (const match of cleaned.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)) {
    const open = match[0].match(/^<a\b[^>]*>/i);
    const attrs = open ? parseAttributes(open[0]) : {};
    const href = absoluteUrl(attrs.href, base);
    const label = cleanText(stripTags(match[1]));
    if (!href || !label || label.length > 80) continue;
    if (seenHref.has(href)) continue;
    seenHref.add(href);
    links.push({ href, text: label });
    if (links.length >= MAX_LINKS) break;
  }

  const images = [];
  const seenSrc = new Set();
  for (const match of cleaned.matchAll(/<img\b[^>]*>/gi)) {
    const attrs = parseAttributes(match[0]);
    if (String(attrs.width) === "1" || String(attrs.height) === "1") continue;
    if (!attrs.src || attrs.src.toLowerCase().startsWith("data:")) continue;
    const src = absoluteUrl(attrs.src, base);
    if (!src || seenSrc.has(src)) continue;
    seenSrc.add(src);
    const name = humanize(src.split("/").pop() || "");
    const altMatch = /\salt\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i.exec(match[0]);
    const provided = Boolean(altMatch);
    const altValue = provided ? decodeEntities(altMatch[1] ?? altMatch[2] ?? altMatch[3] ?? "") : "";
    const srcset = srcsetCandidates(attrs.srcset, base);
    const dims = imageDimensions(attrs, srcset);
    images.push({
      src,
      alt: altValue,
      name,
      hasAlt: provided,
      srcset,
      sizes: cleanText(attrs.sizes) || "",
      width: dims.width,
      height: dims.height,
      className: cleanText(attrs.class) || "",
      id: cleanText(attrs.id) || "",
    });
    if (images.length >= MAX_IMAGES) break;
  }

  const ogImageRaw = readMeta(head, "og:image");
  const ogSrc = ogImageRaw ? absoluteUrl(ogImageRaw, base) : "";
  const ogWidth = Math.round(Number(readMeta(head, "og:image:width")) || 0);
  const ogHeight = Math.round(Number(readMeta(head, "og:image:height")) || 0);
  const ogImage = ogSrc ? {
    src: ogSrc,
    alt: cleanText(readMeta(head, "og:image:alt")),
    name: humanize(ogSrc.split("/").pop() || ""),
    hasAlt: Boolean(readMeta(head, "og:image:alt")),
    srcset: [],
    sizes: "",
    width: ogWidth,
    height: ogHeight,
    className: "",
    id: "",
    og: true,
  } : null;

  const labelsById = new Map();
  const wrappingLabels = [];
  for (const match of cleaned.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/gi)) {
    const open = match[0].match(/^<label\b[^>]*>/i);
    const attrs = open ? parseAttributes(open[0]) : {};
    const text = cleanText(stripTags(match[1]));
    if (attrs.for && text) labelsById.set(attrs.for, text);
    if (text && /<(?:input|select|textarea)\b/i.test(match[1])) {
      wrappingLabels.push({ start: match.index || 0, end: (match.index || 0) + match[0].length, text });
    }
  }

  const fields = [];
  const fieldTags = [
    ...cleaned.matchAll(/<input\b[^>]*>/gi),
    ...cleaned.matchAll(/<textarea\b[^>]*>([\s\S]*?)<\/textarea>/gi),
    ...cleaned.matchAll(/<select\b[^>]*>([\s\S]*?)<\/select>/gi),
  ].sort((a, b) => (a.index || 0) - (b.index || 0));
  for (const match of fieldTags) {
    const attrs = parseAttributes(match[0]);
    const tag = (match[0].match(/^<\s*([a-z]+)/i) || [])[1]?.toLowerCase() || "input";
    const type = tag === "input" ? (attrs.type || "text").toLowerCase() : tag;
    if (["hidden", "submit", "button", "reset", "image", "file"].includes(type)) continue;
    const at = match.index || 0;
    const wrapped = wrappingLabels.find((label) => at > label.start && at < label.end);
    // Only the field's own words count as a label. Never invent one.
    const label =
      labelsById.get(attrs.id) ||
      wrapped?.text ||
      cleanText(attrs["aria-label"]) ||
      cleanText(attrs.title) ||
      cleanText(attrs.placeholder) ||
      cleanText(attrs["aria-placeholder"]) ||
      "";
    const options = [];
    if (tag === "select") {
      for (const option of match[1].matchAll(/<option\b[^>]*>([\s\S]*?)<\/option>/gi)) {
        const optionAttrs = parseAttributes(option[0].match(/^<option\b[^>]*>/i)?.[0] || "");
        options.push({ value: cleanText(optionAttrs.value || cleanText(stripTags(option[1]))), text: cleanText(stripTags(option[1])) });
      }
    }
    fields.push({
      label,
      needsLabel: !label,
      hint: cleanText(attrs.name) || cleanText(attrs.id) || type,
      type: tag === "select" ? "select" : tag === "textarea" ? "textarea" : type,
      name: cleanText(attrs.name) || "",
      placeholder: cleanText(attrs.placeholder) || "",
      required: "required" in attrs,
      options: options.slice(0, 12),
    });
    if (fields.length >= MAX_FIELDS) break;
  }

  const formTag = cleaned.match(/<form\b[^>]*>/i);
  const formAttrs = formTag ? parseAttributes(formTag[0]) : {};
  const form = {
    action: absoluteUrl(formAttrs.action, base),
    method: (formAttrs.method || "get").toLowerCase() === "post" ? "post" : "get",
  };

  // Body blocks, in order.
  const linkLabels = new Set(links.map((link) => link.text.toLowerCase()));
  const blocks = [];
  const seenText = new Set();
  for (const match of cleaned.matchAll(/<(h[1-6]|p|li|blockquote|figcaption|dt|dd)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const level = /^h\d$/i.test(match[1]) ? Number(match[1][1]) : 0;
    const text = cleanText(stripTags(match[2]));
    if (text.length < 3) continue;
    const key = text.toLowerCase();
    if (seenText.has(key) || linkLabels.has(key)) continue;
    const last = blocks[blocks.length - 1];
    if (last && last.text.toLowerCase().includes(key) && text.length < last.text.length) continue;
    seenText.add(key);
    blocks.push({ level, text });
  }

  // Pages made of divs: recover sentences from the leftover text.
  if (blocks.filter((block) => block.level === 0).length < 2) {
    const flat = cleanText(
      cleaned
        .replace(/<\/(p|div|section|article|li|h[1-6]|blockquote|td|tr|dd|dt)>/gi, "\n")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, " "),
    );
    const junk = (sentence) => /©|all rights reserved|\bcookie/i.test(sentence) || sentence.length > 320;
    const sentences = flat
      .split(/(?<=[.!?])\s+/)
      .filter((sentence) => sentence.length > 40 && !junk(sentence));
    for (const chunk of sentences.slice(0, 8)) {
      const key = chunk.toLowerCase();
      if (!seenText.has(key) && ![...seenText].some((seen) => seen.includes(key))) {
        seenText.add(key);
        blocks.push({ level: 0, text: chunk });
      }
    }
  }

  const firstHeading = blocks.find((block) => block.level > 0);
  const h1 = cleanText(firstHeading?.text || title || siteName || host || "");
  const paragraphs = [];
  const sections = [];
  let current = null;
  let headingUsed = false;
  let budget = MAX_TEXT_CHARS;

  for (const block of blocks) {
    if (block.level > 0) {
      if (!headingUsed) {
        headingUsed = true;
        continue;
      }
      if (sections.length >= MAX_SECTIONS) break;
      current = { heading: block.text, paragraphs: [] };
      sections.push(current);
      continue;
    }
    if (block.text.length > 900) block.text = `${block.text.slice(0, 897).trim()}…`;
    if (budget - block.text.length < 0) break;
    budget -= block.text.length;
    if (current) {
      if (current.paragraphs.length < 6) current.paragraphs.push(block.text);
    } else if (paragraphs.length < MAX_PARAGRAPHS) {
      paragraphs.push(block.text);
    }
  }

  // Hours and addresses often sit in spans and divs, not in paragraphs. Read the raw lines too.
  const rawLines = cleaned
    .replace(/<[^>]+>/g, "\n")
    .split("\n")
    .map((line) => cleanText(line))
    .filter((line) => line && line.length < 90);
  const dayWord = /\b(?:mon|tue|wed|thu|fri|sat|sun|mo|di|mi|do|fr|sa|so|daily|every day|open|geöffnet)\b/i;
  const timeRange = /\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?\s*(?:-|–|to|bis)\s*\d{1,2}/i;
  const hoursLines = [];
  for (let index = 0; index < rawLines.length && hoursLines.length < 8; index += 1) {
    const line = rawLines[index];
    if (dayWord.test(line) && timeRange.test(line)) hoursLines.push(line);
    else if (dayWord.test(line) && rawLines[index + 1] && timeRange.test(rawLines[index + 1]) && rawLines[index + 1].length < 40) {
      hoursLines.push(`${line} ${rawLines[index + 1]}`);
      index += 1;
    }
  }
  const addressLines = rawLines
    .filter((line) => /\b[A-Z]{1,2}\d{1,2}[A-Z]?\s?\d[A-Z]{2}\b/.test(line) || /\b\d{1,5}\s+[A-Z][\p{L}.'’\- ]{2,30}\b(?:street|st|road|rd|avenue|ave|lane|drive|way|place|boulevard|blvd)\b/iu.test(line))
    .slice(0, 6);
  const phones = findPhone(source, cleaned);
  const proof = findReviewProof(source, cleaned, blocks, paragraphs, rawLines);

  const media = [];
  for (const match of source.matchAll(/<(audio|video)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const open = match[0].match(/^<[^>]+>/)?.[0] || "";
    const attrs = parseAttributes(open);
    const innerSrc = match[2].match(/<source\b[^>]*src\s*=\s*["']([^"']+)["']/i)?.[1] || "";
    const src = absoluteUrl(attrs.src || innerSrc, base);
    if (src) media.push({ kind: match[1].toLowerCase(), src, poster: absoluteUrl(attrs.poster, base) });
  }
  const embeds = [];
  for (const match of source.matchAll(/<iframe\b[^>]*src\s*=\s*["']([^"']+)["']/gi)) {
    const src = absoluteUrl(match[1], base);
    if (src && /youtube|youtu\.be|vimeo|spotify|soundcloud/i.test(src)) embeds.push({ src });
  }

  return {
    lang,
    title,
    description,
    siteName: siteName || title || host,
    host,
    h1,
    paragraphs,
    sections: sections.filter((section) => section.paragraphs.length > 0 || section.heading),
    links,
    images,
    ogImage,
    fields,
    form,
    scriptTags,
    media,
    embeds,
    hoursLines,
    addressLines,
    phone: phones[0]?.text || "",
    phoneHref: phones[0]?.href || "",
    phones,
    proof,
    savedAnswers: readSavedAnswers(source),
    url: base,
  };
}

function readSavedAnswers(html) {
  const tag = String(html ?? "").match(/<meta\b[^>]*name\s*=\s*["']uplift:answers["'][^>]*>/i)?.[0];
  if (!tag) return null;
  try {
    return JSON.parse(decodeEntities(parseAttributes(tag).content || ""));
  } catch {
    return null;
  }
}

function fitTitle(candidate, page) {
  let title = cleanText(candidate);
  if (!title) title = cleanText(page.h1 || page.siteName || page.host);
  if (!title) title = strings(page.lang).yourPage;
  if (title.length < 15 && page.siteName && !title.toLowerCase().includes(page.siteName.toLowerCase())) {
    title = `${title} — ${page.siteName}`;
  }
  if (title.length < 15 && page.host && !title.toLowerCase().includes(page.host.toLowerCase())) {
    title = `${title} — ${page.host}`;
  }
  if (title.length < 15) title = `${title} — ${strings(page.lang).website}`;
  if (title.length > 60) {
    const cut = title.slice(0, 60);
    const space = cut.lastIndexOf(" ");
    title = (space > 30 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—]+$/, "");
  }
  return title;
}

function fitDescription(candidate, page) {
  const s = strings(page.lang);
  let description = cleanText(candidate);
  if (!description) description = cleanText(page.description || page.paragraphs[0] || page.h1);
  if (description.length < 50) description = cleanText(`${description} ${s.tail}`);
  if (description.length < 50) description = cleanText(`${description} ${page.host}`);
  if (description.length > 160) {
    const cut = description.slice(0, 157);
    const space = cut.lastIndexOf(" ");
    description = `${(space > 90 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—]+$/, "")}…`;
  }
  return description;
}

function altFor(image) {
  // Keep the customer's alt exactly. Empty and missing stay empty; never invent.
  return typeof image?.alt === "string" ? image.alt : "";
}

/* ---------- Brand reading: palette, logo, type ---------- */

function hexOf(value) {
  const raw = String(value || "").trim();
  let m = raw.match(/^#([0-9a-f]{3,8})$/i);
  if (m) {
    let hex = m[1];
    if (hex.length === 3 || hex.length === 4) hex = hex.split("").map((c) => c + c).join("");
    if (hex.length === 6 || hex.length === 8) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
        a: hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1,
      };
    }
    return null;
  }
  m = raw.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    const parts = m[1].split(/[, /]+/).map(Number);
    if (parts.length >= 3 && parts.slice(0, 3).every((n) => Number.isFinite(n))) {
      return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
    }
  }
  return null;
}

function hslToHex(h, s, l) {
  const sat = Math.max(0, Math.min(1, s));
  const light = Math.max(0, Math.min(1, l));
  const k = (n) => (n + h / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n) => light - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const to = (x) => Math.round(255 * x).toString(16).padStart(2, "0");
  return `#${to(f(0))}${to(f(8))}${to(f(4))}`;
}

function hueOf(c) {
  const r = c.r / 255, g = c.g / 255, b = c.b / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

function lumOf(c) {
  const v = [c.r, c.g, c.b].map((x) => {
    const n = x / 255;
    return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}

function contrastOf(a, b) {
  const l1 = Math.max(lumOf(a), lumOf(b));
  const l2 = Math.min(lumOf(a), lumOf(b));
  return (l1 + 0.05) / (l2 + 0.05);
}

function rgbToHsl(c) {
  const r = c.r / 255, g = c.g / 255, b = c.b / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  return { h: hueOf(c), s, l };
}

function readable(accent, bg, lighten, extra = []) {
  let color = hexOf(accent);
  const backs = [bg, ...extra].filter(Boolean).map((back) => (typeof back === "string" ? hexOf(back) : back)).filter(Boolean);
  for (let step = 0; step < 24 && color && backs.some((back) => contrastOf(color, back) < 4.6); step += 1) {
    const hsl = rgbToHsl(color);
    color = hexOf(hslToHex(hsl.h, hsl.s, lighten ? Math.min(1, hsl.l + 0.045) : Math.max(0, hsl.l - 0.045)));
  }
  return color ? `#${[color.r, color.g, color.b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}` : "#ffffff";
}

function colorCandidates(html) {
  const css = [...String(html).matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join(" ");
  const inline = [...String(html).matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)].map((m) => m[1]).join(" ");
  const raw = `${css} ${inline}`;
  const found = [];
  const theme = hexOf(readMeta(html, "theme-color"));
  if (theme && theme.a > 0.5) found.push({ c: theme, weight: 8 });
  for (const match of raw.matchAll(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi)) {
    const c = hexOf(match[0]);
    if (!c || c.a <= 0.5) continue;
    // A colour used on a button, a link or a brand variable is the owner's accent.
    const before = raw.slice(Math.max(0, match.index - 70), match.index).toLowerCase();
    const weight = /background|btn|button|accent|primary|brand|link|hover|--[a-z-]*(?:primary|brand|accent)/.test(before) ? 3 : 1;
    found.push({ c, weight });
  }
  return found;
}

function hashHue(text) {
  let h = 0;
  for (const ch of String(text || "site")) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

function buttonInk(accent) {
  const usual = contrastOf(accent, { r: 255, g: 255, b: 255, a: 1 }) >= contrastOf(accent, { r: 10, g: 10, b: 12, a: 1 }) ? "#ffffff" : "#101114";
  const usualColor = hexOf(usual);
  if (!usualColor || contrastOf(accent, usualColor) >= 4.5) return usual;
  return contrastOf(accent, { r: 255, g: 255, b: 255, a: 1 }) >= contrastOf(accent, { r: 0, g: 0, b: 0, a: 1 }) ? "#ffffff" : "#000000";
}

/** A palette from the customer's own colours. Never Uplift gold and ink. */
function extractBrand(html, page) {
  const candidates = colorCandidates(html);
  const tally = new Map();
  for (const { c, weight } of candidates) {
    const key = `${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)}`;
    const entry = tally.get(key) || { c, weight: 0 };
    entry.weight += weight;
    tally.set(key, entry);
  }
  let best = null;
  let bestScore = -1;
  for (const { c, weight } of tally.values()) {
    const hsl = rgbToHsl(c);
    if (c.r > 248 && c.g > 248 && c.b > 248) continue;
    if (c.r < 8 && c.g < 8 && c.b < 8) continue;
    if (hsl.s < 0.2 || hsl.l < 0.12 || hsl.l > 0.86) continue;
    if (hsl.h > 28 && hsl.h < 58 && hsl.s < 0.45) continue;
    const score = weight * (0.45 + hsl.s) * (1 - Math.abs(hsl.l - 0.5) * 0.5);
    if (score > bestScore) { bestScore = score; best = c; }
  }
  const fallbackHue = hashHue(page.host || page.title || "site");
  const base = best || hexOf(hslToHex(fallbackHue, 0.62, 0.42));
  const accentHsl = rgbToHsl(base);
  const theme = hexOf(readMeta(html, "theme-color"));
  const dark = theme ? lumOf(theme) < 0.3 : accentHsl.l > 0.56;
  const hue = Math.round(accentHsl.h);
  const bg = hexOf(dark ? hslToHex(hue, 0.24, 0.07) : hslToHex(hue, 0.2, 0.97));
  const surface = hexOf(dark ? hslToHex(hue, 0.2, 0.11) : hslToHex(hue, 0.26, 1));
  const ink = hexOf(dark ? hslToHex(hue, 0.1, 0.96) : hslToHex(hue, 0.2, 0.1));
  const muted = hexOf(dark ? hslToHex(hue, 0.12, 0.72) : hslToHex(hue, 0.1, 0.34));
  const accent = hexOf(hslToHex(hue, Math.max(0.5, Math.min(0.88, accentHsl.s)), dark ? Math.max(0.55, accentHsl.l) : Math.max(0.34, Math.min(0.5, accentHsl.l))));
  const accentHex = accent ? `#${[accent.r, accent.g, accent.b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}` : "#3f6bd8";
  const surfaceHex = `#${[surface.r, surface.g, surface.b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
  const accentText = readable(accentHex, bg, dark, [surface]);
  const mutedText = readable(`#${[muted.r, muted.g, muted.b].map((n) => n.toString(16).padStart(2, "0")).join("")}`, bg, dark, [surfaceHex]);
  const accentInk = buttonInk(accent);
  const line = dark ? "rgba(255,255,255,.14)" : "rgba(16,18,24,.12)";
  const scene = `radial-gradient(60% 48% at 82% 0%, ${accentText}26 0%, transparent 70%)`;

  let logo = null;
  const header = String(html).match(/<header\b[\s\S]*?<\/header>/i)?.[0] || "";
  for (const match of (header || String(html)).matchAll(/<img\b[^>]*>/gi)) {
    const attrs = parseAttributes(match[0]);
    if (!attrs.src) continue;
    if (!/logo|brand|mark|wappen/i.test(`${attrs.class || ""} ${attrs.id || ""} ${attrs.alt || ""} ${attrs.src}`)) continue;
    const src = absoluteUrl(attrs.src, page.url);
    if (src) {
      const altMatch = /\salt\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i.exec(match[0]);
      logo = {
        src,
        alt: altMatch ? decodeEntities(altMatch[1] ?? altMatch[2] ?? altMatch[3] ?? "") : "",
        width: Math.round(Number(attrs.width) || 0),
        height: Math.round(Number(attrs.height) || 0),
      };
      break;
    }
  }

  const serif = /font-family\s*:[^;}]*\b(serif|georgia|times|garamond|playfair|merriweather|lora|baskerville)/i.test(html);
  return {
    dark,
    accent: accentHex,
    accentInk,
    accentText,
    bg: `#${[bg.r, bg.g, bg.b].map((n) => n.toString(16).padStart(2, "0")).join("")}`,
    surface: `#${[surface.r, surface.g, surface.b].map((n) => n.toString(16).padStart(2, "0")).join("")}`,
    ink: `#${[ink.r, ink.g, ink.b].map((n) => n.toString(16).padStart(2, "0")).join("")}`,
    muted: mutedText,
    line,
    scene,
    logo,
    serif,
  };
}

function cssHex(color) {
  return color ? `#${[color.r, color.g, color.b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}` : "#3f6bd8";
}

/** A new palette when the owner asks for one. Still one accent, still readable. */
function newBrand(page) {
  const hue = hashHue(`${page.host || ""} ${page.title || ""} new palette`);
  const bg = hexOf(hslToHex(hue, 0.26, 0.08));
  const surface = hexOf(hslToHex(hue, 0.22, 0.12));
  const ink = hexOf(hslToHex(hue, 0.08, 0.96));
  const muted = hexOf(hslToHex(hue, 0.1, 0.72));
  const accent = hexOf(hslToHex((hue + 38) % 360, 0.72, 0.58));
  const accentHex = cssHex(accent);
  const bgHex = cssHex(bg);
  const surfaceHex = cssHex(surface);
  const accentText = readable(accentHex, bg, true, [surfaceHex]);
  const accentInk = buttonInk(accent);
  return {
    dark: true,
    accent: accentHex,
    accentInk,
    accentText,
    bg: bgHex,
    surface: surfaceHex,
    ink: cssHex(ink),
    muted: readable(cssHex(muted), bg, true, [surfaceHex]),
    line: "rgba(255,255,255,.16)",
    scene: `radial-gradient(60% 48% at 82% 0%, ${accentText}2e 0%, transparent 70%)`,
    logo: null,
    serif: false,
  };
}

const STYLE_CSS = `
html[data-style=aurora]{--bg:#061a20;--surface:#0c2a31;--ink:#f2fbfa;--muted:#b9d2d0;--accent:#7ff0d0;--accent-ink:#06231d;--accent-text:#8ef4d8;--line:rgba(210,255,246,.2);--scene:radial-gradient(60% 50% at 80% 0%,rgba(127,240,208,.22),transparent 70%),radial-gradient(50% 40% at 10% 90%,rgba(120,160,255,.18),transparent 72%)}
html[data-style=neon]{--bg:#05060a;--surface:#0d1018;--ink:#f5f3ff;--muted:#bcb7d6;--accent:#ff3df2;--accent-ink:#160016;--accent-text:#ff86f7;--line:#2a2440;--scene:linear-gradient(rgba(255,61,242,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(61,235,255,.07) 1px,transparent 1px),radial-gradient(60% 40% at 80% 0%,rgba(255,61,242,.16),transparent 70%);background-size:48px 48px,48px 48px,auto}
html[data-style=space]{--bg:#070b18;--surface:#101528;--ink:#eef1ff;--muted:#b9c0dd;--accent:#9db4ff;--accent-ink:#081026;--accent-text:#b7c8ff;--line:#232c4a;--scene:radial-gradient(50% 45% at 70% 0%,rgba(120,140,255,.2),transparent 72%)}
html[data-style=solar]{--bg:#170b06;--surface:#24130b;--ink:#fff3e6;--muted:#e0b9a4;--accent:#ffb347;--accent-ink:#241000;--accent-text:#ffc46d;--line:rgba(255,200,150,.22);--scene:radial-gradient(60% 50% at 80% -5%,rgba(255,140,60,.26),transparent 68%),radial-gradient(50% 40% at 5% 90%,rgba(255,80,40,.14),transparent 72%)}
html[data-style=chrome]{--bg:#0b0c0e;--surface:#16181c;--ink:#f4f5f7;--muted:#b9bec7;--accent:#d7dbe2;--accent-ink:#101215;--accent-text:#eef1f5;--line:#30353d;--scene:linear-gradient(135deg,rgba(255,255,255,.09),transparent 45%),radial-gradient(50% 40% at 80% 0%,rgba(180,195,215,.16),transparent 72%)}
html[data-style=hologram]{--bg:#f4f0ff;--surface:#ffffff;--ink:#171226;--muted:#56506b;--accent:#7c4dff;--accent-ink:#ffffff;--accent-text:#5b2fd6;--line:#ddd6f0;--scene:linear-gradient(120deg,rgba(124,77,255,.14),rgba(0,220,255,.12) 45%,rgba(255,120,220,.14) 80%,transparent)}
`;

const PAGE_CSS = `
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%;overflow-x:clip;scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--sans);font-size:clamp(1rem,.96rem + .15vw,1.0625rem);line-height:1.6;-webkit-font-smoothing:antialiased;overflow-x:clip}
body::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:var(--scene)}
img,video,svg,iframe,canvas{max-width:100%;height:auto;display:block}
pre,code{max-width:100%;overflow-x:auto;white-space:pre-wrap}
table{display:block;max-width:100%;overflow-x:auto;border-collapse:collapse}
.wrap,.hero-grid>*,.block,.block-body,.gallery>*,.foot-grid>*,.field,form,.links a,.hero-card{min-width:0}
a{color:var(--accent-text);text-underline-offset:3px}
h1,h2,h3,h4,h5,h6,p,ul,figure{margin:0}
h4{font-family:var(--display);font-weight:var(--display-weight);font-size:clamp(1.15rem,2.1vw,1.45rem);line-height:1.2;letter-spacing:-.01em}
h5,h6{font-size:1rem;line-height:1.35;font-weight:700}
h1,h2,h3,h4,h5,h6,p,li,a,blockquote,figcaption,label,summary,dd,dt,td,th{overflow-wrap:anywhere}
.wrap{width:100%;max-width:1180px;margin-inline:auto;padding-inline:clamp(18px,4vw,40px)}
.skip{position:absolute;left:-9999px;top:8px;z-index:9;background:var(--accent);color:var(--accent-ink);padding:10px 14px;border-radius:8px}
.skip:focus{left:12px}
.site-head{border-bottom:1px solid var(--line)}
.head-row{display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:74px;flex-wrap:wrap;padding-block:8px}
.brand{display:inline-flex;align-items:center;gap:10px;min-height:44px;text-decoration:none;color:var(--ink);font-weight:700;letter-spacing:-.015em;font-size:1.15rem}
.brand img{height:38px;width:auto;max-width:170px;object-fit:contain}
.brand-mark{width:11px;height:11px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 5px color-mix(in srgb,var(--accent) 18%,transparent);flex:none}
.head-nav{display:flex;flex-wrap:wrap;gap:0 2px}
.head-nav a{display:inline-flex;align-items:center;min-height:44px;padding:0 11px;color:var(--muted);text-decoration:none;font-size:.875rem}
.head-nav a:hover{color:var(--ink)}
.hero{padding:clamp(36px,8vw,92px) 0 clamp(30px,5vw,56px)}
.hero-grid{display:grid;gap:clamp(26px,4vw,48px);align-items:center}
.eyebrow{margin:0 0 14px;font-size:.72rem;letter-spacing:.16em;text-transform:uppercase;color:var(--accent-text);font-weight:700}
h1{font-family:var(--display);font-weight:var(--display-weight);font-size:clamp(2.5rem,8.2vw,5.1rem);line-height:.98;letter-spacing:-.035em;margin:0 0 18px;text-wrap:balance;overflow-wrap:break-word}
.hero-lede{font-size:clamp(1.05rem,2.2vw,1.28rem);color:var(--muted);max-width:40ch;margin:0 0 26px}
.hero-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:52px;padding:14px 24px;border-radius:var(--r-pill);background:var(--accent);color:var(--accent-ink);font-weight:650;text-decoration:none;border:1px solid transparent;font-size:1rem}
.btn--ghost{background:transparent;color:var(--ink);border-color:var(--line)}
.hero-media img{width:100%;max-height:500px;object-fit:cover;border-radius:var(--r-lg);border:1px solid var(--line);box-shadow:0 30px 70px -40px rgba(0,0,0,.65)}
.hero-card{display:grid;gap:12px;padding:clamp(20px,3vw,30px);background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg);box-shadow:0 30px 70px -50px rgba(0,0,0,.6)}
.hero-card__name{font-family:var(--display);font-weight:var(--display-weight);font-size:clamp(1.3rem,2.4vw,1.9rem);line-height:1.1;letter-spacing:-.02em}
.hero-card p{color:var(--muted);font-size:.9rem;margin:0}
.hero-card__links{display:grid;gap:2px;margin-top:4px}
.hero-card__links a{display:flex;align-items:center;justify-content:space-between;min-height:44px;border-top:1px solid var(--line);color:var(--ink);text-decoration:none;font-size:.92rem}
.hero-card__links a span:last-child{color:var(--accent-text)}
.blocks{padding-bottom:clamp(34px,6vw,70px);display:grid;gap:clamp(26px,4vw,44px)}
.block{padding-top:clamp(24px,4vw,40px);border-top:1px solid var(--line);display:grid;gap:16px}
.block-head .num{display:block;font-size:.7rem;letter-spacing:.16em;color:var(--accent-text);font-weight:700;margin-bottom:10px}
h2{font-family:var(--display);font-weight:var(--display-weight);font-size:clamp(1.65rem,3.6vw,2.7rem);line-height:1.04;letter-spacing:-.025em;text-wrap:balance}
.block-body p{margin:0 0 15px;color:var(--muted)}
.block-body p:last-child{margin-bottom:0}
.block-body>img{margin-top:16px;border-radius:var(--r-md);border:1px solid var(--line)}
.gallery{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(140px,1fr))}
.gallery figure{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-md);overflow:hidden}
.gallery img{width:100%;aspect-ratio:4/3;object-fit:cover}
.gallery figcaption{padding:10px 12px;font-size:.78rem;color:var(--muted)}
.links{display:grid;gap:8px}
.links a{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;padding:12px 16px;border:1px solid var(--line);border-radius:var(--r-sm);background:var(--surface);color:var(--ink);text-decoration:none;font-weight:550}
.links a span:last-child{color:var(--accent-text)}
form{display:grid;gap:14px;background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg);padding:clamp(18px,3vw,28px)}
.field{display:grid;gap:6px}
label{font-size:.85rem;color:var(--muted)}
input,select,textarea{width:100%;min-height:48px;padding:12px 14px;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:10px;font:inherit;font-size:16px}
textarea{min-height:110px;resize:vertical}
input::placeholder,textarea::placeholder{color:var(--muted);opacity:1}
button{min-height:50px;padding:13px 22px;border:0;border-radius:var(--r-pill);background:var(--accent);color:var(--accent-ink);font:inherit;font-weight:650;cursor:pointer}
.site-foot{border-top:1px solid var(--line);padding:32px 0 40px;background:var(--surface)}
.foot-grid{display:grid;gap:24px}
.foot-brand{font-weight:700;font-size:1.05rem;margin-bottom:8px}
.site-foot p{margin:0 0 8px;color:var(--muted);font-size:.9rem}
.foot-links{display:grid;gap:2px}
.foot-links a,.foot-contact a{display:inline-flex;align-items:center;min-height:44px;color:var(--ink);text-decoration:none;font-size:.9rem}
.small{font-size:.75rem;color:var(--muted);margin-top:14px}
:focus-visible,a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,summary:focus-visible{outline:3px solid var(--accent-text);outline-offset:3px;border-radius:4px}
input:focus:not(:focus-visible),select:focus:not(:focus-visible),textarea:focus:not(:focus-visible){outline:none}
@media (min-width:720px){.foot-grid{grid-template-columns:1.25fr 1fr 1fr}}
@media (min-width:900px){body{font-size:1.0625rem}.hero-grid{grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr)}.block{grid-template-columns:minmax(0,.82fr) minmax(0,1.18fr);gap:clamp(28px,5vw,60px);align-items:start}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
`;

function buildRulesPlan(page) {
  const paragraphs = page.paragraphs.slice();
  const intro = paragraphs.shift() || page.description || "";
  return {
    h1: page.h1 || page.title || page.siteName || page.host || strings(page.lang).yourPage,
    intro,
    paragraphs,
    sections: page.sections.map((section) => ({ heading: section.heading, paragraphs: section.paragraphs.slice() })),
    cta: "",
  };
}

function isValidPlan(plan) {
  if (!plan || typeof plan !== "object") return false;
  const h1 = cleanText(plan.h1);
  if (h1.length < 3 || h1.length > 140) return false;
  const intro = typeof plan.intro === "string" ? cleanText(plan.intro) : "";
  const sections = Array.isArray(plan.sections) ? plan.sections : [];
  if (!intro && sections.length === 0) return false;
  for (const section of sections) {
    if (!section || typeof section.heading !== "string") return false;
    if (section.heading.length > 120) return false;
    if (!Array.isArray(section.paragraphs)) return false;
    if (section.paragraphs.length > 6) return false;
    for (const paragraph of section.paragraphs) {
      if (typeof paragraph !== "string" || paragraph.length > 1200) return false;
    }
  }
  return sections.length <= 8;
}

function planFromModel(modelPlan, page) {
  const rules = buildRulesPlan(page);
  if (!isValidPlan(modelPlan)) return rules;
  const sections = (modelPlan.sections || [])
    .map((section) => ({
      heading: cleanText(section.heading),
      paragraphs: (section.paragraphs || []).map(cleanText).filter((text) => text.length > 1),
    }))
    .filter((section) => section.heading && (section.paragraphs.length > 0 || section.heading));
  const intro = cleanText(modelPlan.intro);
  if (!intro && sections.length === 0) return rules;
  return {
    h1: cleanText(modelPlan.h1),
    intro: intro || rules.intro,
    paragraphs: [],
    sections: sections.slice(0, MAX_SECTIONS),
    cta: cleanText(modelPlan.cta || ""),
  };
}

function shortBrandName(page) {
  const raw = cleanText(page.siteName || page.title || page.host || "Website");
  const first = raw.split(/\s+[—–|·]\s+|\s+-\s+/)[0].trim();
  if (first.length >= 3 && first.length <= 48) return first;
  return raw.length > 48 ? `${raw.slice(0, 47).trim()}…` : raw;
}

function buildSections(plan, page, stringsTable) {
  const list = (plan.sections || []).map((section) => ({ heading: section.heading, paragraphs: section.paragraphs.slice(), kind: "text" }));
  if (list.length && plan.paragraphs && plan.paragraphs.length) list[0].paragraphs = [...plan.paragraphs, ...list[0].paragraphs];
  const extra = list.slice(3);
  if (extra.length) list[2].paragraphs.push(...extra.flatMap((section) => section.paragraphs));
  if (!list.length && plan.paragraphs?.length) list.push({ heading: stringsTable.about, paragraphs: plan.paragraphs.slice(), kind: "text" });
  const sections = list.slice(0, 3);
  const images = page.images || [];
  if (images.length > 1) sections.push({ heading: stringsTable.photos, paragraphs: [], kind: "gallery", images: images.slice(1) });
  if (page.fields?.length) sections.push({ heading: stringsTable.contact, paragraphs: [], kind: "form" });
  else if ((page.links || []).some((link) => /^(mailto:|tel:)/i.test(link.href))) sections.push({ heading: stringsTable.contact, paragraphs: [], kind: "contact" });
  if (page.links?.length) sections.push({ heading: stringsTable.links, paragraphs: [], kind: "links" });
  if (sections.length < 3) {
    const hasAbout = sections.some((section) => section.heading.toLowerCase() === stringsTable.about.toLowerCase());
    sections.push({ heading: hasAbout ? stringsTable.more : stringsTable.about, paragraphs: [plan.intro || page.description || stringsTable.tail], kind: "text" });
  }
  return sections.slice(0, 5);
}

function heroAction(page, stringsTable) {
  if (page.fields?.length) return { href: "#contact", text: stringsTable.cta };
  const links = page.links || [];
  const preferred = links.find((link) => /kontakt|contact|termin|buchen|book|anfrage|request|preis|price|leistung|service|shop/i.test(link.text));
  if (preferred) return { href: preferred.href, text: preferred.text };
  const direct = links.find((link) => /^(tel|mailto):/i.test(link.href));
  if (direct) return { href: direct.href, text: direct.text };
  if (links[0]) return { href: links[0].href, text: links[0].text };
  return { href: "#contact", text: stringsTable.cta };
}

/** Render the new page: colours, type, logo and words come from the customer. */
function renderUpgrade(plan, page, options = {}) {
  const s = strings(page.lang);
  const brand = options.brand || extractBrand(options.html || "", page);
  const headline = cleanText(plan.h1) || s.yourPage;
  const title = fitTitle(page.title || headline, page);
  const description = fitDescription(page.description || plan.intro, page);
  const canonicalUrl = shareMetaUrl(options.canonicalUrl || options.canonical || options.siteUrl || options.publicUrl || "");
  const images = (page.images || []).map((image) => ({ ...image, alt: altFor(image) }));
  const links = page.links.slice();
  const fields = page.fields.slice();
  const brandName = shortBrandName(page);
  const logo = brand.logo;
  const heroImage = images[0] || null;
  const action = heroAction(page, s);
  const sections = buildSections(plan, page, s);
  const display = brand.serif
    ? `ui-serif, "Iowan Old Style", "Palatino Linotype", Georgia, serif`
    : `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const root = `:root{--bg:${brand.bg};--surface:${brand.surface};--ink:${brand.ink};--muted:${brand.muted};--accent:${brand.accent};--accent-ink:${brand.accentInk};--accent-text:${brand.accentText};--line:${brand.line};--scene:${brand.scene};--display:${display};--display-weight:${brand.serif ? 500 : 750};--sans:system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;--r-sm:10px;--r-md:16px;--r-lg:24px;--r-pill:999px}`;

  const head = [`<header class="site-head"><div class="wrap head-row">`];
  head.push(`<a class="brand" href="${escapeHtml(page.url || "#main")}">${logo ? `<img src="${escapeHtml(logo.src)}" alt="${escapeHtml(logo.alt)}">` : `<span class="brand-mark" aria-hidden="true"></span>`}<span>${escapeHtml(brandName)}</span></a>`);
  if (links.length) {
    head.push(`<nav class="head-nav" aria-label="${escapeHtml(s.links)}">`);
    head.push(links.slice(0, 4).map((link) => `<a href="${escapeHtml(link.href)}">${escapeHtml(link.text)}</a>`).join(""));
    head.push(`</nav>`);
  }
  head.push(`</div></header>`);

  const hero = [`<section class="hero"><div class="wrap hero-grid"><div>`];
  hero.push(`<p class="eyebrow">${escapeHtml(page.host || brandName)}</p>`);
  hero.push(`<h1>${escapeHtml(headline)}</h1>`);
  if (plan.intro) hero.push(`<p class="hero-lede">${escapeHtml(plan.intro)}</p>`);
  hero.push(`<div class="hero-actions"><a class="btn" href="${escapeHtml(action.href)}">${escapeHtml(action.text)}</a></div>`);
  hero.push(`</div>`);
  if (heroImage) {
    hero.push(`<div class="hero-media"><img src="${escapeHtml(heroImage.src)}" alt="${escapeHtml(heroImage.alt)}" decoding="async"></div>`);
  } else if (links.length) {
    hero.push(`<aside class="hero-card"><p class="hero-card__name">${escapeHtml(brandName)}</p><p>${escapeHtml(page.host || "")}</p><div class="hero-card__links">`);
    hero.push(links.slice(0, 3).map((link) => `<a href="${escapeHtml(link.href)}"><span>${escapeHtml(link.text)}</span><span aria-hidden="true">→</span></a>`).join(""));
    hero.push(`</div></aside>`);
  }
  hero.push(`</div></section>`);

  const blocks = [];
  sections.forEach((section, index) => {
    blocks.push(`<section class="block${section.kind === "form" ? ' id="contact"' : ""}">`);
    blocks.push(`<div class="block-head"><span class="num" aria-hidden="true">${String(index + 1).padStart(2, "0")}</span><h2>${escapeHtml(section.heading)}</h2></div>`);
    blocks.push(`<div class="block-body">`);
    if (section.paragraphs?.length) blocks.push(section.paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join(""));
    if (section.kind === "gallery") {
      blocks.push(`<div class="gallery">`);
      for (const image of section.images || []) {
        blocks.push(`<figure><img src="${escapeHtml(image.src)}" alt="${escapeHtml(image.alt)}" loading="lazy" decoding="async">${image.alt ? `<figcaption>${escapeHtml(image.alt)}</figcaption>` : ""}</figure>`);
      }
      blocks.push(`</div>`);
    }
    if (section.kind === "links") {
      blocks.push(`<nav class="links" aria-label="${escapeHtml(s.links)}">`);
      blocks.push(links.map((link) => `<a href="${escapeHtml(link.href)}"><span>${escapeHtml(link.text)}</span><span aria-hidden="true">→</span></a>`).join(""));
      blocks.push(`</nav>`);
    }
    if (section.kind === "form") {
      blocks.push(`<form${page.form.action ? ` action="${escapeHtml(page.form.action)}" method="${escapeHtml(page.form.method)}"` : ""}>`);
      fields.forEach((field, fieldIndex) => {
        const id = `f${fieldIndex + 1}`;
        const required = field.required ? " required" : "";
        const clearLabel = cleanText(field.label);
        blocks.push(`<div class="field">${clearLabel ? `<label for="${id}">${escapeHtml(clearLabel)}</label>` : ""}`);
        if (field.type === "select") {
          blocks.push(`<select id="${id}"${field.name ? ` name="${escapeHtml(field.name)}"` : ""}${required}>`);
          if (!field.options.length && clearLabel) blocks.push(`<option value="">${escapeHtml(clearLabel)}</option>`);
          for (const option of field.options) blocks.push(`<option value="${escapeHtml(option.value)}">${escapeHtml(option.text || option.value)}</option>`);
          blocks.push(`</select>`);
        } else if (field.type === "textarea") {
          blocks.push(`<textarea id="${id}"${field.name ? ` name="${escapeHtml(field.name)}"` : ""}${field.placeholder ? ` placeholder="${escapeHtml(field.placeholder)}"` : ""}${required}></textarea>`);
        } else {
          const type = ["email", "tel", "number", "date", "search", "url", "password", "text"].includes(field.type) ? field.type : "text";
          blocks.push(`<input id="${id}" type="${type}"${field.name ? ` name="${escapeHtml(field.name)}"` : ""}${field.placeholder ? ` placeholder="${escapeHtml(field.placeholder)}"` : ""}${required}>`);
        }
        blocks.push(`</div>`);
      });
      blocks.push(`<button type="submit">${escapeHtml(s.send)}</button></form>`);
    }
    if (section.kind === "contact") {
      const contact = links.filter((link) => /^(tel|mailto):/i.test(link.href));
      blocks.push(`<div class="links">${contact.map((link) => `<a href="${escapeHtml(link.href)}"><span>${escapeHtml(link.text)}</span><span aria-hidden="true">→</span></a>`).join("")}</div>`);
    }
    blocks.push(`</div></section>`);
  });

  const footer = [`<footer class="site-foot"><div class="wrap"><div class="foot-grid">`];
  footer.push(`<div><p class="foot-brand">${escapeHtml(brandName)}</p><p>${escapeHtml(description)}</p></div>`);
  footer.push(`<div class="foot-links"><p>${escapeHtml(s.links)}</p>${links.slice(0, 6).map((link) => `<a href="${escapeHtml(link.href)}">${escapeHtml(link.text)}</a>`).join("")}</div>`);
  footer.push(`<div class="foot-contact"><p>${escapeHtml(s.contact)}</p>${links.filter((link) => /^(tel|mailto):/i.test(link.href)).map((link) => `<a href="${escapeHtml(link.href)}">${escapeHtml(link.text)}</a>`).join("")}${page.url ? `<a href="${escapeHtml(page.url)}">${escapeHtml(s.original)}</a>` : ""}</div>`);
  footer.push(`</div><p class="small">${escapeHtml(s.footerNote)} · ${escapeHtml(s.rebuilt)}</p></div></footer>`);

  const rawHtml = `<!doctype html>
<html lang="${escapeHtml(page.lang)}" data-style="brand">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
${shareMetaTags({ title, description, siteName: brandName, url: canonicalUrl })}
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark light">
<meta name="generator" content="Uplift ${escapeHtml(options.version || UPLIFT_VERSION)}">
<style>${root}${STYLE_CSS}${PAGE_CSS}</style>
</head>
<body>
<a class="skip" href="#main">${escapeHtml(s.skip)}</a>
${head.join("")}
<main id="main">${hero.join("")}<div class="wrap blocks">${blocks.join("")}</div></main>
${footer.join("")}
</body>
</html>`;

  const dims = new Map();
  if (options.imageDimensions) {
    const entries = options.imageDimensions instanceof Map ? options.imageDimensions.entries() : Object.entries(options.imageDimensions);
    for (const [src, value] of entries) dims.set(src, value);
  }
  for (const item of [brand.logo, ...(page.images || [])]) {
    if (item?.src && item.width && item.height && !dims.has(item.src)) dims.set(item.src, { width: item.width, height: item.height });
  }
  const imageReport = {};
  const html = normalizeImagesHtml(normalizeHeadingsHtml(rawHtml), { baseUrl: page.url || "", dimensions: dims, report: imageReport });
  return { html, title, description, engine: options.engine || "rules", brand: { ...brand, name: brandName }, imageReport };
}

/**
 * Build the changes list from the real before/after findings.
 */
function buildChanges(page, before, after, options = {}) {
  const s = strings(page.lang);
  const beforeIds = new Set(before.findings.map((finding) => finding.id));
  const afterIds = new Set(after.findings.map((finding) => finding.id));
  const changes = [];
  const fixed = (id) => beforeIds.has(id) && !afterIds.has(id);

  if (beforeIds.has("title-missing") || beforeIds.has("title-short") || beforeIds.has("title-long")) {
    changes.push({
      id: "title",
      what: `New page title: ${after.metrics.title}`,
      why: "It shows in the tab and in search results, and it names the page in plain words.",
    });
  }
  if (beforeIds.has("description-missing") || beforeIds.has("description-short") || beforeIds.has("description-long")) {
    changes.push({
      id: "description",
      what: `New meta description of ${after.metrics.descriptionLength} characters`,
      why: "Search engines show this line under the link, so people know what they will find.",
    });
  }
  if (beforeIds.has("viewport-missing") || beforeIds.has("viewport-fixed")) {
    changes.push({
      id: "viewport",
      what: "A phone-first layout",
      why: "The page fits the screen, so nobody needs to pinch or scroll sideways.",
    });
  }
  if (beforeIds.has("lang-missing")) {
    changes.push({
      id: "lang",
      what: `The page now says its language (${page.lang})`,
      why: "Screen readers use the right voice and search engines know the market.",
    });
  }
  if (beforeIds.has("h1-missing") || beforeIds.has("h1-multiple")) {
    changes.push({
      id: "h1",
      what: "One clear main heading",
      why: "Visitors see what the page is about in one look, and the page has one topic for search.",
    });
  }
  if (beforeIds.has("headings-skip")) {
    changes.push({
      id: "headings",
      what: "Headings in a clean order",
      why: "Screen readers can follow the outline without jumps.",
    });
  }
  if (beforeIds.has("images-no-alt")) {
    const described = page.images.filter((image) => image.hasAlt && image.alt).length;
    changes.push({
      id: "alt",
      what: described ? `Your alt text kept on ${described} ${described === 1 ? "image" : "images"}` : `Empty alt on ${after.metrics.images} ${after.metrics.images === 1 ? "image" : "images"} without words`,
      why: "Uplift keeps your alt text exactly and never invents a description.",
    });
  }
  if (beforeIds.has("inputs-no-label")) {
    const unclear = page.fields.filter((field) => field.needsLabel || !cleanText(field.label)).length;
    if (unclear) {
      changes.push({
        id: "labels",
        what: `${unclear} form ${unclear === 1 ? "field was" : "fields were"} left unlabelled for you`,
        why: "The original gave no clear words for the field, so Uplift did not guess. Add a real label before you publish.",
      });
    } else {
      changes.push({
        id: "labels",
        what: `Your form ${page.fields.length === 1 ? "label" : "labels"} kept on ${page.fields.length} ${page.fields.length === 1 ? "field" : "fields"}`,
        why: "Everyone can tell what to type, with a screen reader or by voice.",
      });
    }
  }
  if (page.scriptTags > 0) {
    changes.push({
      id: "scripts",
      what: "No third-party scripts and no trackers",
      why: "The new page is one HTML file with inline CSS and a little inline motion. It sends nothing to another service.",
    });
  }

  // The finding-based list stays short; the promises below always show.
  changes.splice(5);

  if (options.engine === "model") {
    changes.push({
      id: "model",
      what: "Copy rewritten with a language model",
      why: "The words are shorter and easier to read, and they keep the meaning of your page.",
    });
  }

  const linksKept = page.links.length;
  const imagesKept = page.images.length;
  const kept = [
    linksKept ? `${linksKept} ${linksKept === 1 ? "link" : "links"}` : "",
    imagesKept ? `${imagesKept} ${imagesKept === 1 ? "image" : "images"}` : "",
  ].filter(Boolean);
  changes.push({
    id: "kept",
    what: kept.length ? `Your words, ${kept.join(" and ")} kept` : "Your words kept",
    why: "Uplift changes the design. It does not invent offers, prices or opening hours.",
  });

  changes.push({
    id: "contrast",
    what: "Readable contrast and 44 px tap targets",
    why: "Text is easy to read in daylight, and every link and button is easy to hit with a thumb.",
  });

  if (options.answers?.colours === "new") {
    changes.push({ id: "palette", what: "A new palette you chose", why: "The page uses one new accent and keeps the text readable on every screen." });
  }
  if (options.answers?.visuals === "new") {
    changes.push({ id: "visuals", what: "New visuals instead of the old photos", why: "The page uses CSS art and your words, so no old picture is stretched or cropped." });
  }
  if (options.features?.total) {
    changes.push({
      id: "features",
      what: `${options.features.kept} of ${options.features.total} old functions kept`,
      why: "Every working part from the old page is checked on the new page, not silently dropped.",
    });
  }
  changes.push({ id: "full", what: "A full page, not a quarter", why: "The first screen fills the phone, and every section has real content or a clear starting point." });

  return changes.slice(0, 8);
}

const SUMMARY_PRICE = /(?:€|eur\b|chf\b|\$|£)\s*\d|\d[\d.,]*\s*(?:€|eur\b|chf\b|\$|£)/i;

function firstScreenMarkup(html, limit = 1200) {
  const raw = String(html || "");
  const body = raw.match(/<body\b[^>]*>([\s\S]*)/i)?.[1] ?? raw;
  return body
    .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
}

function firstScreenChanged(beforeHtml, afterHtml) {
  const before = firstScreenMarkup(beforeHtml);
  const after = firstScreenMarkup(afterHtml);
  if (!before || !after || before.toLowerCase() === after.toLowerCase()) return false;
  if ((after.match(/<h1\b/gi) || []).length !== 1) return false;
  const top = firstScreenMarkup(afterHtml, 4200);
  if (!/<h1\b/i.test(top)) return false;
  for (const match of top.matchAll(/<(?:a|button)\b[^>]*>/gi)) {
    const tag = match[0];
    if (/class\s*=\s*["'][^"']*(?:btn|cta|button|call)/i.test(tag)) return true;
    if (/href\s*=\s*["'](?:tel:|mailto:|#)/i.test(tag)) return true;
    if (/^<button\b/i.test(tag)) return true;
  }
  return false;
}

function hasTelLink(html) {
  return /href\s*=\s*["']tel:/i.test(String(html || ""));
}

function hasPriceList(html) {
  const source = String(html || "");
  return SUMMARY_PRICE.test(source) && /<(?:ul|ol|table|dl)\b/i.test(source);
}

function hasHoursList(html) {
  const source = String(html || "");
  return /\b(?:mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\b/i.test(source)
    && /\b\d{1,2}[:.]\d{2}\b/.test(source)
    && /<(?:table|dl|ul|ol)\b/i.test(source);
}

function hasLargeHeadline(html) {
  const css = [...String(html || "").matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]).join(" ");
  return /h1\s*\{[^}]*font-size\s*:\s*(?:clamp\([^)]*(?:[3-9](?:\.\d+)?rem|[4-9]\dpx)|[3-9](?:\.\d+)?rem|[5-9]\dpx)/i.test(css);
}

function hasPhoneViewport(html) {
  const source = String(html || "");
  for (const match of source.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    if (/name\s*=\s*["']viewport/i.test(tag) && /width\s*=\s*device-width/i.test(tag)) return true;
  }
  return false;
}

/** True when the built page really uses the owner's own brand colours. */
function paletteKeptIn(brand, html) {
  if (!brand) return false;
  const source = String(html || "").toLowerCase();
  const hexes = [brand.accent, brand.accentText, brand.bg, brand.surface, brand.ink]
    .map((value) => String(value || "").toLowerCase())
    .filter((value) => /^#[0-9a-f]{6}$/.test(value));
  return hexes.length > 0 && hexes.some((hex) => source.includes(hex));
}

/**
 * The plain proof block under the before/after preview. Only counts verified
 * against the built page and only changes the built page really shows.
 */
function buildUpgradeSummary(input = {}) {
  const before = String(input.beforeHtml || "");
  const after = String(input.afterHtml || "");
  const count = (value) => {
    if (value === null || value === undefined || value === "") return null;
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
  };
  const sectionsAdded = count(input.sectionsAdded) ?? 0;
  const firstScreen = firstScreenChanged(before, after);
  const changes = [];
  if (sectionsAdded > 0) changes.push("sections");
  if (hasTelLink(after) && !hasTelLink(before)) changes.push("tapToCall");
  if (firstScreen) changes.push("firstScreen");
  if (hasPriceList(after) && !hasPriceList(before)) changes.push("prices");
  if (hasHoursList(after) && !hasHoursList(before)) changes.push("hours");
  if (hasLargeHeadline(after) && !hasLargeHeadline(before)) changes.push("headline");
  if (hasPhoneViewport(after) && !hasPhoneViewport(before)) changes.push("phoneLayout");
  return {
    factsKept: count(input.factsKept),
    factsTotal: count(input.factsTotal),
    picturesKept: count(input.picturesKept),
    picturesTotal: count(input.picturesTotal),
    sectionsAdded,
    firstScreenChanged: firstScreen,
    brandPaletteKept: Boolean(input.brandPaletteKept),
    changes,
  };
}

/**
 * Full report: old score, new page, new score, and the changes.
 */
function applyImageDimensions(page, brand, dimensions, base = "") {
  if (!dimensions) return;
  const keys = (src) => {
    const list = [src];
    try { list.push(new URL(src, base || undefined).href); } catch { /* relative source */ }
    return list;
  };
  const lookup = (src) => {
    for (const key of keys(src)) {
      const value = dimensions instanceof Map ? (dimensions.has(key) ? dimensions.get(key) : null) : dimensions[key];
      if (value && typeof value === "object") {
        const width = Math.round(Number(value.width) || 0);
        const height = Math.round(Number(value.height) || 0);
        if (width > 0 && height > 0) return { width, height };
      }
    }
    return null;
  };
  const apply = (image) => {
    if (!image?.src || (image.width && image.height)) return;
    const dims = lookup(image.src);
    if (dims) { image.width = dims.width; image.height = dims.height; }
  };
  for (const image of page.images || []) apply(image);
  apply(page.ogImage);
  if (brand?.logo) apply(brand.logo);
}

function buildUpgradeReport({ html, url = "", finalUrl = "", plan = null, engine = "rules", version = UPLIFT_VERSION, answers = null, imageDimensions = null, canonicalUrl = "", canonical = "", siteUrl = "", publicUrl = "", accessibilityCheck = checkAccessibility }) {
  const page = extractPage(html, url, finalUrl);
  const merged = normalizeAnswers({ ...(page.savedAnswers || {}), ...(answers || {}) }, page);
  const rulesPlan = buildRulesPlan(page);
  // The words: headline built from the owner's own text, filler and unsupported claims dropped.
  const usedPlan = guardPlan(plan ? planFromModel(plan, page) : rulesPlan, page);
  const ownerBrand = extractBrand(html, page);
  const brand = merged.colours === "new"
    ? { ...newBrand(page), logo: merged.visuals === "new" ? null : ownerBrand.logo }
    : ownerBrand;
  applyImageDimensions(page, brand, imageDimensions, finalUrl || url);
  const beforeFeatures = detectFeatures(html, finalUrl || url);
  const knownUrl = shareMetaUrl(canonicalUrl || canonical || siteUrl || publicUrl || "");
  const imageReport = {};
  const rawBuilt = renderPage(usedPlan, page, { engine, version, brand, answers: merged, features: beforeFeatures, imageDimensions, canonicalUrl: knownUrl, imageReport });
  const built = { ...rawBuilt, html: normalizeImagesHtml(rawBuilt.html, { baseUrl: finalUrl || url, dimensions: imageDimensions }) };
  const afterFeatures = detectFeatures(built.html, finalUrl || url);
  const featureCheck = verifyFeatures(beforeFeatures, built.html);
  const before = analyzeHtml(html, { url, finalUrl });
  const after = analyzeHtml(built.html, { url, finalUrl });
  const imagesTotal = page.images.length;
  const imagesKept = Math.min(imagesTotal, (built.html.match(/<img\b/gi) || []).length);
  const keptText = `${featureCheck.kept} of ${featureCheck.total} old functions kept`;
  const ownerFixes = (page.fields || [])
    .filter((field) => field.needsLabel || !cleanText(field.label))
    .map((field, index) => ({
      index: index + 1,
      name: cleanText(field.hint || field.name || field.placeholder) || `field ${index + 1}`,
      type: field.type,
      placeholder: field.placeholder || "",
    }));
  const basics = generatedBasics(built.html, { sourceHtml: html, ownerFixes });
  const accessibility = accessibilityReport(html, built.html, accessibilityCheck);
  const summary = buildUpgradeSummary({
    beforeHtml: html,
    afterHtml: built.html,
    picturesKept: imagesKept,
    picturesTotal: imagesTotal,
    sectionsAdded: 0,
    brandPaletteKept: merged.colours !== "new" && paletteKeptIn(built.brand, built.html),
  });
  return {
    html: built.html,
    changes: buildChanges(page, before, after, { engine, answers: merged, features: featureCheck }),
    scoreBefore: before.score,
    scoreAfter: after.score,
    brand: built.brand,
    page,
    before,
    after,
    answers: merged,
    features: { before: beforeFeatures, after: afterFeatures, ...featureCheck },
    kept: { kept: featureCheck.kept, total: featureCheck.total, keptText, imagesTotal },
    keptText,
    imagesKept,
    imagesTotal,
    summary,
    ownerFixes,
    basics,
    generatedChecks: basics,
    accessibility,
    imageReport,
  };
}

/**
 * A safe "before" preview for a sandboxed iframe: no scripts, no frames, base
 * added so styles and images still resolve. Capped so the payload stays small.
 */
function buildBeforePreview(html, finalUrl) {
  let out = String(html ?? "").slice(0, BEFORE_PREVIEW_MAX);
  out = out
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, "")
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  if (finalUrl && !/<base\b/i.test(out)) {
    out = out.replace(/<head([^>]*)>/i, `<head$1><base href="${escapeHtml(finalUrl)}">`);
  }
  return out;
}

const STYLE_LINKS_MAX = 3;
const STYLE_FILE_MAX = 300_000;
const STYLE_TOTAL_CHARS = 400_000;
const STYLE_TIMEOUT_MS = 4_000;
const STYLE_CACHE_MAX = 24;
const STYLE_CACHE_TTL_MS = 10 * 60 * 1000;
const styleCache = new Map();

/** Clear the small same-origin stylesheet cache. Tests call this when needed. */
function clearStyleCache() {
  styleCache.clear();
}

/**
 * Read the page's own stylesheets so the palette and fonts are real. Same
 * origin only, at most three files, fetched at the same time so three slow
 * sheets cost one timeout, not three. A failure is silent: a missing sheet
 * must never stop an upgrade. A small isolate cache keeps repeated jobs from
 * downloading the same sheet again.
 */
async function inlinePageStyles(html, base, fetchImpl = fetch, options = {}) {
  const { cache = true, timeoutMs = STYLE_TIMEOUT_MS } = options;
  let origin = "";
  try {
    origin = new URL(base).origin;
  } catch {
    return html;
  }
  const urls = [];
  const seen = new Set();
  for (const tag of String(html || "").match(/<link\b[^>]*>/gi) || []) {
    const attrs = parseAttributes(tag);
    if (!/stylesheet/i.test(attrs.rel || "") || !attrs.href) continue;
    let url;
    try {
      url = new URL(attrs.href, base);
    } catch {
      continue;
    }
    if (url.origin !== origin || !/^https?:$/.test(url.protocol)) continue;
    const href = url.toString();
    if (seen.has(href)) continue;
    seen.add(href);
    urls.push(href);
    if (urls.length >= STYLE_LINKS_MAX) break;
  }
  if (!urls.length) return html;
  const now = Date.now();
  const texts = await Promise.all(urls.map(async (url) => {
    if (cache) {
      const hit = styleCache.get(url);
      if (hit && hit.expires > now) {
        styleCache.delete(url);
        styleCache.set(url, hit);
        return hit.text;
      }
    }
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : 0;
    try {
      const response = await fetchImpl(url, {
        signal: controller?.signal,
        redirect: "follow",
        headers: { "user-agent": "Mozilla/5.0 (compatible; Uplift/1.17)" },
      });
      if (!response.ok) return "";
      const text = (await response.text()).slice(0, STYLE_FILE_MAX);
      if (cache) {
        styleCache.delete(url);
        styleCache.set(url, { text, expires: Date.now() + STYLE_CACHE_TTL_MS });
        while (styleCache.size > STYLE_CACHE_MAX) {
          const oldest = styleCache.keys().next().value;
          if (oldest === undefined) break;
          styleCache.delete(oldest);
        }
      }
      return text;
    } catch {
      return "";
    } finally {
      if (timer) clearTimeout(timer);
    }
  }));
  const css = texts.filter(Boolean).join("\n");
  if (!css.trim()) return html;
  const block = `<style data-uplift-source>${css.slice(0, STYLE_TOTAL_CHARS)}</style>`;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${block}</head>`) : `${block}${html}`;
}

// ---- shared/sections.js ----
// Uplift — AI-written sections. The model returns JSON only; this file checks
// it against the customer's facts and renders it with the upgrade page's own
// section classes, so the style, colours and fonts stay from the page.



const SECTION_TYPES = ["services", "hours", "steps", "reviews", "location", "cta"];
const SECTION_LIMIT = 6;
const MAX_LINES = 6;
const SECTION_TIMEOUT_MS = 20_000;
const FALLBACK_NOTE =
  "New sections were skipped: the AI step did not return usable text, so this page is the style rebuild only.";
const NOTHING_NEW_NOTE =
  "No new sections this time: the AI found nothing it could add without making facts up, so the page keeps its current content.";

const TYPE_LABEL = {
  services: "Services and prices",
  hours: "Opening hours",
  steps: "How it works",
  reviews: "Reviews",
  location: "Location and route",
  cta: "Contact band",
};

const EN_STOP = /\b(the|and|your|our|we|with|from|this|that|are|is|you|for|have|will)\b/gi;

function clean(value, max) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function secCompact(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/\beur\b/g, "€")
    .replace(/[^a-z0-9äöüß€$£]/gi, "");
}

function normHeading(value) {
  return secCompact(value).replace(/^(unsere|unser|the|our)/, "");
}

function parseJson(raw) {
  const body = String(raw ?? "").replace(/```(?:json)?/gi, "").trim();
  const start = body.search(/[[{]/);
  const end = Math.max(body.lastIndexOf("}"), body.lastIndexOf("]"));
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
}

function factsText(facts) {
  return [
    ...(facts.prices || []),
    ...(facts.hours || []),
    ...(facts.addresses || []),
    ...(facts.paragraphs || []),
    ...(facts.headings || []).map((heading) => heading.text),
    facts.title,
    facts.description,
  ].join(" \n ");
}

function allTimes(text) {
  const out = [];
  for (const match of String(text).matchAll(/\b(\d{1,2})[:.](\d{2})\b/g)) out.push(`${Number(match[1])}:${match[2]}`);
  return out;
}

function allPrices(text) {
  const out = [];
  for (const match of String(text).matchAll(/(?:€|eur|chf|\$|£)\s*\d[\d.,]*|\d[\d.,]*\s*(?:€|eur|chf|\$|£)/gi)) {
    out.push(secCompact(match[0]));
  }
  return out;
}

function hasAddressShape(line) {
  return /\b[\p{Lu}][\p{L}.'-]+(?:straße|strasse|str\.|weg|gasse|platz|allee|ring|ufer|hof)\s*\d+[a-z]?\b/iu.test(line)
    || /\b\d{4,5}\s+[\p{Lu}][\p{L}.'-]+/u.test(line);
}

function englishOnGerman(line) {
  const english = (line.match(EN_STOP) || []).length;
  const umlaut = /[äöüß]/i.test(line);
  return english >= 2 && !umlaut;
}

function reviewFacts(facts) {
  const text = factsText(facts).toLowerCase();
  return /bewertung|rezension|review|testimonial|kundenstimme|sterne|google reviews|trustpilot/.test(text);
}

function typeSupported(type, facts) {
  if (type === "hours") return (facts.hours || []).length > 0;
  if (type === "location") return (facts.addresses || []).length > 0;
  if (type === "services") return (facts.prices || []).length > 0;
  if (type === "reviews") return reviewFacts(facts);
  if (type === "cta") return Boolean((facts.phones || []).length || (facts.emails || []).length || facts.form || (facts.links || []).length);
  if (type === "steps") return true;
  return false;
}

/** Drop a line with a price, time or address that the facts do not contain. */
function lineIsTrue(line, facts, lang = "en") {
  const text = String(line ?? "");
  if (!text.trim()) return false;
  if (/^(skip|zum inhalt|zur (haupt)?navigation|navigation überspringen|bildergalerie überspringen|menu|menü|cookie|login|logout)/i.test(text)) return false;
  if (/^©|copyright|alle rechte/i.test(text)) return false;
  if (String(lang).toLowerCase().startsWith("de") && englishOnGerman(text)) return false;
  const source = factsText(facts);
  const sourcePrices = allPrices(source);
  const sourceTimes = new Set(allTimes((facts.hours || []).join(" ")));
  const sourceAddress = secCompact((facts.addresses || []).join(" "));
  for (const price of allPrices(text)) if (!sourcePrices.includes(price)) return false;
  for (const time of allTimes(text)) if (!sourceTimes.has(time)) return false;
  if (hasAddressShape(text)) {
    const street = text.match(/\b[\p{Lu}][\p{L}.'-]+(?:straße|strasse|str\.|weg|gasse|platz|allee|ring|ufer|hof)\s*\d+[a-z]?\b/iu)?.[0]
      || text.match(/\b\d{4,5}\s+[\p{Lu}][\p{L}.'-]+/u)?.[0]
      || "";
    if (!street || !sourceAddress.includes(secCompact(street))) return false;
  }
  return true;
}

function repeatOfPage(heading, facts) {
  const key = normHeading(heading);
  if (!key) return true;
  return (facts.headings || []).some((item) => {
    const other = normHeading(item.text);
    return other && (other === key || other.includes(key) || key.includes(other));
  }) || normHeading(facts.title).includes(key);
}

function typeOnPage(type, facts) {
  const headings = (facts.headings || []).map((item) => item.text.toLowerCase());
  if (type === "hours") return headings.some((text) => /öffnungs|oeffnungs|opening hours|hours|zeiten/.test(text));
  if (type === "location") return headings.some((text) => /anfahrt|location|find us|so finden|kontakt|contact/.test(text));
  if (type === "reviews") return headings.some((text) => /bewertung|review|kundenstimme|testimonial/.test(text));
  return false;
}

/**
 * Strict check. Unknown types, empty sections, repeats and invented facts go.
 * @returns {{sections: Array, dropped: Array}}
 */
function validateSections(raw, { facts = {}, lang = "en", existing = [] } = {}) {
  const parsed = typeof raw === "string" ? parseJson(raw) : raw;
  const list = Array.isArray(parsed?.sections) ? parsed.sections : Array.isArray(parsed) ? parsed : [];
  const dropped = [];
  const sections = [];
  const seenHeadings = new Set((existing || []).map(normHeading).filter(Boolean));
  for (const item of list.slice(0, SECTION_LIMIT * 4)) {
    const type = clean(item?.type, 20).toLowerCase();
    if (!SECTION_TYPES.includes(type)) {
      dropped.push({ type, reason: "unknown-type" });
      continue;
    }
    if (!typeSupported(type, facts)) {
      dropped.push({ type, reason: "not-in-facts" });
      continue;
    }
    const headline = clean(item?.headline, 90);
    const label = clean(item?.label, 40);
    if (String(lang).toLowerCase().startsWith("de") && englishOnGerman(`${headline} ${label}`)) {
      dropped.push({ type, reason: "language" });
      continue;
    }
    if (headline.length < 3) {
      dropped.push({ type, reason: "empty" });
      continue;
    }
    const key = normHeading(headline);
    if (repeatOfPage(headline, facts) || seenHeadings.has(key) || typeOnPage(type, facts)) {
      dropped.push({ type, reason: "duplicate" });
      continue;
    }
    const lines = (Array.isArray(item?.lines) ? item.lines : [])
      .map((line) => clean(line, 180))
      .filter((line) => line.length > 1 && lineIsTrue(line, facts, lang))
      .filter((line) => type !== "services" || (!line.startsWith("(") && /\p{L}{4}/u.test(line)))
      .filter((line) => type !== "hours" || (/\b(Mo|Di|Mi|Do|Fr|Sa|So)\b/i.test(line) && /\d{1,2}[:.]\d{2}/.test(line)))
      .filter((line) => type !== "location" || (/\b(straße|str\.?|weg|platz|gasse|allee|ring|damm)\b/i.test(line) || /\b\d{5}\b/.test(line)))
      .filter((line) => type !== "steps" || (/[.!?]$/.test(line) && line.trim().split(/\s+/).length >= 4))
      .slice(0, MAX_LINES);
    if (!lines.length) {
      dropped.push({ type, reason: "empty" });
      continue;
    }
    seenHeadings.add(key);
    sections.push({ type, label, headline, lines });
    if (sections.length >= SECTION_LIMIT) break;
  }
  return { sections, dropped };
}

/** Stable cache prefix: same bytes for every page and every language. */
const SECTIONS_STABLE_PROMPT = [
  MODEL_PROMPT_PREFIX,
  "",
  "You write small business web sections. Answer with JSON only. No markdown, no HTML.",
  "Use ONLY the facts in TRUTH. Never invent a price, a time, an address, a person, a review, an award or a claim.",
  "Write every word in the page's language from TRUTH. Never use English on a German page.",
  "Choose at most 6 section types the facts support. Do not repeat a heading that is already on the page.",
  "Allowed types and what each line means:",
  "- services: one line is a service and, only when TRUTH has it, its price (\"Hausbrot — 4,20 €\").",
  "- hours: one line is a day and its real time (\"Mo–Fr 07:00–18:00\").",
  "- steps: how it works, one short step per line. Use only steps the facts describe.",
  "- reviews: only when TRUTH already has a review or testimonial. Never write a new one.",
  "- location: the real address, route notes that are in TRUTH, and one public transport line only if stated.",
  "- cta: one short action line and the real phone, mail or contact way.",
  "",
  "Return exactly this shape:",
  '{"sections":[{"type":"services","label":"short small label","headline":"short headline","lines":["line 1","line 2"]}]}',
  "A label is optional. A section with no true line is left out. An empty list is a correct answer.",
].join("\n");

/** The JSON request. Facts in, structured sections out. Per-visit data last. */
function buildSectionsPrompt(facts, options = {}) {
  const lang = String(facts.lang || "en").slice(0, 2);
  const existing = (facts.headings || []).slice(0, 24).map((heading) => heading.text);
  const truth = {
    lang,
    host: facts.host,
    title: facts.title,
    headings: existing,
    paragraphs: (facts.paragraphs || []).slice(0, 16),
    prices: (facts.prices || []).slice(0, 20),
    hours: (facts.hours || []).slice(0, 12),
    addresses: (facts.addresses || []).slice(0, 4),
    phones: (facts.phones || []).slice(0, 3),
    emails: (facts.emails || []).slice(0, 2),
    menu: (facts.menu || []).slice(0, 12),
  };
  return [
    SECTIONS_STABLE_PROMPT,
    "",
    `LANGUAGE: ${lang}`,
    "TRUTH:",
    JSON.stringify(truth),
  ].join("\n");
}

function linkFor(facts) {
  const links = facts.links || [];
  const contact = links.find((link) => /^(tel|mailto):/i.test(link.href));
  if (contact) return contact.href;
  if (facts.form?.action) return facts.form.action;
  return "#contact";
}

function rows(lines) {
  return lines.map((line) => {
    const split = String(line).match(/^(.+?)\s+[—–-]\s+(.+)$/);
    if (!split) return `<li><span>${escapeHtml(line)}</span></li>`;
    return `<li><b>${escapeHtml(split[1])}</b><span>${escapeHtml(split[2])}</span></li>`;
  }).join("");
}

function bodyFor(section, facts) {
  if (section.type === "hours" || section.type === "services") return `<ul class="u-ai__rows">${rows(section.lines)}</ul>`;
  if (section.type === "steps") {
    return `<ol class="u-ai__steps">${section.lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ol>`;
  }
  if (section.type === "reviews") {
    return section.lines.map((line) => `<blockquote>${escapeHtml(line)}</blockquote>`).join("");
  }
  if (section.type === "location") {
    return `<p>${section.lines.map(escapeHtml).join("<br>")}</p>`;
  }
  if (section.type === "cta") {
    return `<p>${escapeHtml(section.lines[0] || "")}</p><a class="u-ai__btn" href="${escapeHtml(linkFor(facts))}">${escapeHtml(section.lines[1] || section.lines[0] || "")}</a>`;
  }
  return `<p>${section.lines.map(escapeHtml).join("</p><p>")}</p>`;
}

const SECTION_STYLE = `.u-ai{display:grid;gap:18px}.u-ai__sec{display:grid;gap:10px;padding:clamp(18px,3vw,28px);border:1px solid var(--line,rgba(127,127,127,.25));border-radius:var(--r-lg,18px);background:color-mix(in srgb,var(--surface,transparent) 88%,var(--ink,currentColor) 4%)}.u-ai__label{margin:0;font-size:.68rem;letter-spacing:.12em;text-transform:uppercase;color:var(--accent-text,var(--accent,currentColor))}.u-ai__sec h2{margin:0;font-family:var(--display,inherit);font-weight:var(--display-weight,600);font-size:clamp(1.3rem,3vw,2rem);letter-spacing:-.02em}.u-ai__rows{list-style:none;margin:0;padding:0;display:grid;gap:8px}.u-ai__rows li{display:flex;justify-content:space-between;gap:12px;padding-bottom:7px;border-bottom:1px solid var(--line,rgba(127,127,127,.22))}.u-ai__rows li:last-child{border-bottom:0;padding-bottom:0}.u-ai__rows b{font-weight:650}.u-ai__rows span{white-space:nowrap;font-variant-numeric:tabular-nums}.u-ai__steps{margin:0;padding-left:1.3em;display:grid;gap:6px}.u-ai blockquote{margin:0;padding-left:14px;border-left:3px solid var(--accent,currentColor)}.u-ai p{margin:0}.u-ai__btn{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:12px 20px;border-radius:var(--r-pill,999px);background:var(--accent,currentColor);color:var(--accent-ink,#fff);text-decoration:none;font-weight:650;justify-self:start}@media (max-width:560px){.u-ai__rows li{flex-direction:column;gap:2px}.u-ai__rows span{white-space:normal}}`;

/** Render validated sections with the upgrade page's own look. */
function renderSections(sections, facts) {
  if (!Array.isArray(sections) || !sections.length) return "";
  const blocks = sections.map((section) => [
    `<section class="u-ai__sec" data-uplift-ai-section="${escapeHtml(section.type)}">`,
    section.label ? `<p class="u-ai__label">${escapeHtml(section.label)}</p>` : "",
    `<h2>${escapeHtml(section.headline)}</h2>`,
    bodyFor(section, facts),
    `</section>`,
  ].join("")).join("");
  return `<style data-uplift-ai-sections>${SECTION_STYLE}</style><section class="u-ai" data-uplift-ai-sections aria-label="New sections">${blocks}</section>`;
}

/** Put the rendered sections before </main>, once. */
function applySections(html, sections, facts) {
  if (!html || !sections?.length) return html;
  const page = String(html)
    .replace(/<style\b[^>]*data-uplift-ai-sections[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<section\b[^>]*data-uplift-ai-sections[^>]*>[\s\S]*?<\/section>/gi, "");
  const block = renderSections(sections, facts);
  if (!block) return page;
  if (/<\/main>/i.test(page)) return page.replace(/<\/main>/i, `${block}</main>`);
  if (/<\/body>/i.test(page)) return page.replace(/<\/body>/i, `${block}</body>`);
  return `${page}${block}`;
}

/** Change-list lines: one per added section, labelled like a fix. */
function sectionChanges(sections) {
  return (sections || []).map((section) => ({
    id: `ai-section-${section.type}`,
    what: `${TYPE_LABEL[section.type] || section.type}: “${section.headline}”`,
    why: "This block is new, written by AI from your own facts and set in your page's style.",
  }));
}

function sectionsNote(sections, failed = false) {
  if (!sections?.length) return failed ? FALLBACK_NOTE : NOTHING_NEW_NOTE;
  const names = sections.map((section) => TYPE_LABEL[section.type] || section.type);
  return `AI wrote ${sections.length} new section${sections.length === 1 ? "" : "s"}: ${names.join(", ")}.`;
}

// ---- shared/identity.js ----
// Uplift — the customer's own look.
//
// Read the real palette, fonts and logo from their page (styles, variables and
// markup), then make the written page use them. Their colours win over the
// style seed; the seed only decides layout, spacing and the type scale.
//
// Pure JS: no fetch, no DOM. Runs in Node tests and in the Deno function.

const HEX = /#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})\b/gi;

const SYSTEM_FONT = /^(sans-serif|serif|monospace|cursive|fantasy|system-ui|ui-[\w-]+|inherit|initial|unset|revert|-apple-system|blinkmacsystemfont|segoe ui|arial|helvetica|helvetica neue|times|times new roman|courier|courier new|verdana|tahoma|trebuchet ms)$/i;

const DEFAULT_BODY = 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
const DEFAULT_SERIF = 'Georgia, "Times New Roman", serif';

function normalizeHex(value) {
  const raw = String(value ?? "").trim().replace(/^#/, "");
  if (!/^[0-9a-f]{3,8}$/i.test(raw)) return "";
  if (raw.length === 3) return `#${raw.split("").map((c) => c + c).join("").toLowerCase()}`;
  if (raw.length === 4) return `#${raw.slice(0, 3).split("").map((c) => c + c).join("").toLowerCase()}`;
  if (raw.length === 6) return `#${raw.toLowerCase()}`;
  if (raw.length === 8) return `#${raw.slice(0, 6).toLowerCase()}`;
  return "";
}

function hexToRgb(hex) {
  const value = normalizeHex(hex) || "#000000";
  const n = parseInt(value.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHex({ r, g, b }) {
  const part = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

function luminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const channel = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Contrast ratio, 1 to 21. */
function contrastRatio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return Math.round(((light + 0.05) / (dark + 0.05)) * 100) / 100;
}

function mixColor(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex({
    r: ca.r + (cb.r - ca.r) * t,
    g: ca.g + (cb.g - ca.g) * t,
    b: ca.b + (cb.b - ca.b) * t,
  });
}

/**
 * Move a colour toward black or white until it passes the target ratio.
 * @returns {{hex: string, ratio: number, adjusted: boolean}}
 */
function ensureContrast(fg, bg, target = 4.5) {
  const start = normalizeHex(fg) || "#000000";
  const back = normalizeHex(bg) || "#ffffff";
  const ratio = contrastRatio(start, back);
  if (ratio >= target) return { hex: start, ratio, adjusted: false };
  const toward = contrastRatio("#000000", back) >= contrastRatio("#ffffff", back) ? "#000000" : "#ffffff";
  for (let step = 1; step <= 20; step += 1) {
    const next = mixColor(start, toward, step / 20);
    const nextRatio = contrastRatio(next, back);
    if (nextRatio >= target) return { hex: next, ratio: nextRatio, adjusted: true };
  }
  return { hex: toward, ratio: contrastRatio(toward, back), adjusted: true };
}

function isDark(hex) {
  return luminance(hex) < 0.42;
}

function splitRules(css) {
  const source = String(css ?? "").replace(/\/\*[\s\S]*?\*\//g, " ");
  const rules = [];
  let buffer = "";
  let selector = "";
  let depth = 0;
  for (let index = 0; index < source.length; index += 1) {
    const ch = source[index];
    if (ch === "{") {
      if (depth === 0) {
        selector = buffer.trim();
        buffer = "";
      } else {
        buffer += ch;
      }
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth <= 0) {
        depth = 0;
        if (selector && !selector.startsWith("@")) rules.push({ selector, body: buffer });
        buffer = "";
        selector = "";
      } else {
        buffer += ch;
      }
    } else {
      buffer += ch;
    }
  }
  return rules;
}

function declarations(body) {
  const out = {};
  for (const part of String(body ?? "").split(";")) {
    const at = part.indexOf(":");
    if (at <= 0) continue;
    const name = part.slice(0, at).trim().toLowerCase();
    const value = part.slice(at + 1).trim();
    if (name && !name.startsWith("--")) out[name] = value;
  }
  return out;
}

function cssVars(css) {
  const vars = {};
  for (const match of String(css ?? "").matchAll(/(--[a-z0-9-]+)\s*:\s*([^;}]+)/gi)) {
    const hex = normalizeHex(match[2].match(HEX)?.[0] || "");
    if (hex) vars[match[1]] = hex;
  }
  return vars;
}

function rawVars(css) {
  const vars = {};
  for (const match of String(css ?? "").matchAll(/(--[a-z0-9-]+)\s*:\s*([^;}]+)/gi)) {
    const value = match[2].trim().replace(/!important/i, "").trim();
    if (value) vars[match[1]] = value;
  }
  return vars;
}

function resolveRaw(value, vars) {
  return String(value ?? "").replace(/var\(\s*(--[a-z0-9-]+)\s*(?:,\s*([^)]+))?\)/gi, (match, name, fallback) => {
    if (vars[name]) return vars[name];
    if (fallback) return fallback;
    return "";
  }).replace(/var\([^)]*\)/gi, "");
}

function resolveVars(value, vars) {
  return String(value ?? "").replace(/var\(\s*(--[a-z0-9-]+)\s*(?:,\s*([^)]+))?\)/gi, (match, name, fallback) => {
    if (vars[name]) return vars[name];
    const hex = normalizeHex(String(fallback || "").match(HEX)?.[0] || "");
    return hex || match;
  });
}

function firstHex(value) {
  const match = String(value ?? "").match(HEX);
  return match ? normalizeHex(match[0]) : "";
}

function saturation(hex) {
  const { r, g, b } = hexToRgb(hex);
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === min) return 0;
  const l = (max + min) / 2;
  return l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min);
}

function parseFontFamilies(value) {
  const names = [];
  for (const part of String(value ?? "").split(",")) {
    const name = part.trim().replace(/^["']|["']$/g, "").replace(/;+$/, "").trim();
    if (!name || /var\(/i.test(name)) continue;
    names.push(name);
  }
  return names;
}

function fontStack(names, serif) {
  const fallback = serif ? DEFAULT_SERIF : DEFAULT_BODY;
  const fallbackNames = new Set(parseFontFamilies(fallback).map((name) => name.toLowerCase()));
  const usable = names.filter((name) => !SYSTEM_FONT.test(name) && !fallbackNames.has(name.toLowerCase())).slice(0, 2);
  if (!usable.length) return fallback;
  const quoted = usable.map((name) => (/^[a-z0-9-]+$/i.test(name) ? `"${name}"` : name));
  return `${quoted.join(", ")}, ${fallback}`;
}

function looksSerif(names) {
  return names.filter((name) => !SYSTEM_FONT.test(name)).some((name) => /\b(serif|georgia|times|garamond|playfair|merriweather|lora|baskerville|palatino|iowan|didot|bodoni)\b/i.test(name));
}

function findLogo(html, facts, base) {
  if (facts?.logo?.src) {
    return {
      src: facts.logo.src,
      alt: facts.logo.alt || `${facts.siteName || facts.host || "Site"} logo`,
      width: facts.logo.width || 0,
      height: facts.logo.height || 0,
    };
  }
  const header = String(html).match(/<header\b[\s\S]*?<\/header>/i)?.[0] || String(html);
  for (const match of header.matchAll(/<img\b[^>]*>/gi)) {
    const attrs = {};
    for (const attr of match[0].matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) attrs[attr[1].toLowerCase()] = attr[2];
    const hay = `${attrs.class || ""} ${attrs.id || ""} ${attrs.alt || ""} ${attrs.src || ""}`;
    if (!/logo|brand|mark|wappen/i.test(hay) || !attrs.src) continue;
    let src = attrs.src;
    try {
      src = new URL(attrs.src, base || undefined).toString();
    } catch {
      continue;
    }
    return {
      src,
      alt: attrs.alt || "",
      width: Math.round(Number(attrs.width) || 0),
      height: Math.round(Number(attrs.height) || 0),
    };
  }
  return null;
}

/**
 * Read the customer's real palette, fonts and logo.
 * @param {string} html the original page
 * @param {object} facts facts from extractFacts (logo, siteName)
 * @param {string} base final page address, for relative logo URLs
 * @param {{bg?: string, ink?: string, accent?: string, link?: string}} fallback
 */
function extractIdentity(html, facts = {}, base = "", fallback = {}) {
  const source = String(html ?? "");
  const styles = [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]).join("\n");
  const bodyTag = source.match(/<body\b[^>]*>/i)?.[0] || "";
  const bodyInline = bodyTag.match(/style\s*=\s*"([^"]*)"/i)?.[1] || "";
  const css = `${styles}\n${bodyInline}`;
  const vars = cssVars(css);
  const counts = new Map();

  const add = (hex, role) => {
    const value = normalizeHex(hex);
    if (!value) return;
    const entry = counts.get(value) || { hex: value, count: 0, roles: new Set() };
    entry.count += 1;
    entry.roles.add(role);
    counts.set(value, entry);
  };

  const byRole = { bg: new Map(), ink: new Map(), accent: new Map(), link: new Map(), bodyBg: new Map(), bodyInk: new Map() };
  const bump = (role, hex) => {
    const value = normalizeHex(hex);
    if (!value) return;
    byRole[role].set(value, (byRole[role].get(value) || 0) + 1);
  };

  for (const rule of splitRules(css)) {
    const selectors = rule.selector.split(",").map((part) => part.trim().toLowerCase());
    const isBody = selectors.some((sel) => /^(html|body|:root)$/.test(sel));
    const isLink = selectors.some((sel) => /^a$/.test(sel) || /^a[:\[]/.test(sel));
    const isAction = selectors.some((sel) => /(button|\.btn\b|\.button\b|\.cta\b|\.call\b|\.accent\b|\.primary\b|input\[type=["']?submit)/.test(sel));
    const decls = declarations(rule.body);
    for (const [name, raw] of Object.entries(decls)) {
      const value = resolveVars(raw, vars);
      const hexes = [...value.matchAll(HEX)].map((match) => normalizeHex(match[0])).filter(Boolean);
      if (!hexes.length) continue;
      if (name === "background" || name === "background-color") {
        const hex = hexes[0];
        add(hex, isAction ? "accent" : isBody ? "bg" : "surface");
        if (isAction) bump("accent", hex);
        else if (isBody) bump("bg", hex);
        if (isBody) bump("bodyBg", hex);
      } else if (name === "color") {
        const hex = hexes[0];
        add(hex, isLink ? "link" : isBody ? "ink" : isAction ? "accentText" : "ink");
        if (isLink) bump("link", hex);
        else if (isBody) bump("ink", hex);
        else if (isAction) bump("accent", hex);
        if (isBody) bump("bodyInk", hex);
      }
    }
  }

  // The page's theme colour is a real signal, never a guess.
  const theme = normalizeHex(source.match(/<meta\b[^>]*name\s*=\s*["']theme-color["'][^>]*content\s*=\s*["'](#[0-9a-f]{3,8})/i)?.[1] || "");
  if (theme) add(theme, "theme");

  const best = (role) => {
    let winner = "";
    let top = 0;
    for (const [hex, count] of byRole[role]) {
      if (count > top) {
        top = count;
        winner = hex;
      }
    }
    return winner;
  };

  const all = [...counts.values()].sort((a, b) => b.count - a.count);
  const bg = best("bodyBg") || best("bg") || (isDark(theme || "#ffffff") ? "#101114" : "#ffffff");
  let ink = best("bodyInk") || best("ink") || (isDark(bg) ? "#f4f3ef" : "#1b1b1f");
  // A brand accent is a real colour, not a white card or a grey border.
  const neutral = (hex) => {
    const l = luminance(hex);
    return saturation(hex) < 0.24 || l > 0.9 || l < 0.06;
  };
  const accentCandidates = [...byRole.accent.entries()].filter(([hex]) => !neutral(hex));
  const accent = (accentCandidates.length
    ? accentCandidates.sort((a, b) => b[1] + saturation(b[0]) * 6 - (a[1] + saturation(a[0]) * 6))[0][0]
    : "") || best("accent") || best("link") || all
    .filter((entry) => entry.hex !== bg && entry.hex !== ink && !neutral(entry.hex))
    .sort((a, b) => saturation(b.hex) - saturation(a.hex))[0]?.hex || normalizeHex(fallback.accent) || "#b4532a";
  let link = best("link") || accent;

  const inkFit = ensureContrast(ink, bg, 4.5);
  ink = inkFit.hex;
  // The applied link colour is the readable one; the palette keeps the real hex.
  const inkRatio = inkFit.ratio;

  const accentInk = ensureContrast(contrastRatio(accent, "#ffffff") >= contrastRatio(accent, "#101114") ? "#ffffff" : "#101114", accent, 4.5);
  // Links sit on cards that are a shade away from the page, so keep a margin.
  const linkFit = ensureContrast(link, bg, 5);
  link = linkFit.hex;

  const fonts = { body: { names: [], stack: DEFAULT_BODY }, heading: { names: [], stack: DEFAULT_BODY } };
  const familyVars = rawVars(styles);
  const bodyNames = [];
  const headingNames = [];
  const familyCount = new Map();
  for (const rule of splitRules(styles)) {
    const decl = declarations(rule.body);
    if (!decl["font-family"]) continue;
    const value = resolveRaw(decl["font-family"], familyVars);
    const names = parseFontFamilies(value);
    if (!names.length) continue;
    for (const name of names) {
      if (SYSTEM_FONT.test(name)) continue;
      familyCount.set(name, (familyCount.get(name) || 0) + 1);
    }
    const selectors = rule.selector.split(",").map((part) => part.trim().toLowerCase());
    if (selectors.some((sel) => /^(html|body)$/.test(sel)) && !bodyNames.length) bodyNames.push(...names);
    if (selectors.some((sel) => /^h[1-3]$/.test(sel)) && !headingNames.length) headingNames.push(...names);
  }
  if (!bodyNames.length) {
    const common = [...familyCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (common) bodyNames.push(common);
  }
  if (!headingNames.length) headingNames.push(...bodyNames);
  const serifBody = looksSerif(bodyNames);
  const serifHeading = looksSerif(headingNames) || serifBody;
  fonts.body = { names: bodyNames.filter((name) => !SYSTEM_FONT.test(name)), stack: fontStack(bodyNames, serifBody) };
  fonts.heading = { names: headingNames.filter((name) => !SYSTEM_FONT.test(name)), stack: fontStack(headingNames, serifHeading) };

  const palette = all.slice(0, 8).map((entry) => ({
    hex: entry.hex,
    count: entry.count,
    role:
      entry.hex === bg ? "background"
        : entry.hex === ink ? "text"
          : entry.hex === accent ? "accent"
            : entry.hex === link ? "link"
              : [...entry.roles][0] || "extra",
  }));

  return {
    bg,
    ink,
    accent,
    link,
    accentInk: accentInk.hex,
    dark: isDark(bg),
    palette,
    fonts,
    logo: findLogo(source, facts, base),
    contrast: {
      inkBg: inkRatio,
      linkBg: linkFit.ratio,
      accentText: accentInk.ratio,
      aa: inkRatio >= 4.5 && linkFit.ratio >= 5 && accentInk.ratio >= 4.5,
      adjusted: inkFit.adjusted || linkFit.adjusted || accentInk.adjusted,
    },
  };
}

/** The small, plain report the result page shows. */
function identityReport(identity) {
  if (!identity) return null;
  return {
    bg: identity.bg,
    ink: identity.ink,
    accent: identity.accent,
    link: identity.link,
    accentInk: identity.accentInk,
    dark: identity.dark,
    palette: identity.palette,
    fonts: {
      body: identity.fonts.body.names[0] || "",
      heading: identity.fonts.heading.names[0] || "",
      bodyStack: identity.fonts.body.stack,
      headingStack: identity.fonts.heading.stack,
    },
    logo: identity.logo ? { src: identity.logo.src, width: identity.logo.width, height: identity.logo.height, alt: identity.logo.alt } : null,
    contrast: identity.contrast,
  };
}

/**
 * Put the customer's colours and fonts above the model's CSS.
 * The seed still decides layout, spacing and the type scale.
 */
function applyIdentity(html, identity) {
  if (!identity || !html) return html;
  const page = String(html);
  const rgba = (hex, alpha) => {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r},${g},${b},${alpha})`;
  };
  const css = `
:root{--u-bg:${identity.bg};--u-ink:${identity.ink};--u-accent:${identity.accent};--u-accent-ink:${identity.accentInk};--u-link:${identity.link};--u-line:${rgba(identity.ink, 0.14)}}
html{background:var(--u-bg)}
body{background-color:var(--u-bg)!important;color:var(--u-ink)!important;font-family:${identity.fonts.body.stack}}
h1,h2,h3,h4,.hero__title{font-family:${identity.fonts.heading.stack}}
a{color:var(--u-link)}
a:hover,a:focus-visible{color:var(--u-link)}
button,.btn,.button,[class*="btn-"],[class*="cta"],input[type="submit"]{background-color:var(--u-accent);color:var(--u-accent-ink);border-color:var(--u-accent)}
::selection{background:var(--u-accent);color:var(--u-accent-ink)}
`.trim();
  const block = `<style data-uplift-brand>${css}</style>`;
  let pageHtml = page.replace(/<style\b[^>]*data-uplift-brand[^>]*>[\s\S]*?<\/style>/gi, "");
  if (/<\/head>/i.test(pageHtml)) pageHtml = pageHtml.replace(/<\/head>/i, `${block}</head>`);
  else pageHtml = `${block}${pageHtml}`;
  return pageHtml;
}

// ---- shared/life.js ----
// Uplift — a little life in the upgraded page, with hard limits.
//
// One canvas behind the top of the page, 30 frames per second at most, paused
// when the tab is hidden, and no motion at all when the system asks for less.
// Reveals, glass and glow are CSS only; with JavaScript off the page is still
// complete and still readable.


const MOTION_FPS = 30;
const MARK = "data-uplift-life";

function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

function lifeCss(identity) {
  const bg = identity?.bg || "#f6f4ef";
  const ink = identity?.ink || "#1b1b1f";
  const accent = identity?.accent || "#b4532a";
  const link = identity?.link || accent;
  const dark = identity?.dark ?? false;
  const glass = dark ? rgba(identity?.bg || "#0d1117", 0.8) : rgba("#ffffff", 0.55);
  const edge = rgba(ink, dark ? 0.22 : 0.12);
  const glow = rgba(accent, 0.38);
  return `
:root{--u-glow:${glow}}
body::before{content:"";position:fixed;inset:0;z-index:0;pointer-events:none;background:
 radial-gradient(58% 46% at 16% -4%,${rgba(accent, 0.18)} 0%,transparent 68%),
 radial-gradient(46% 40% at 96% 12%,${rgba(link, 0.14)} 0%,transparent 70%),
 linear-gradient(180deg,${rgba(accent, 0.06)} 0%,transparent 42%)}
[data-uplift-canvas]{position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;opacity:.62}
header,main,footer{position:relative;z-index:1}
main .card,main [class*="card"],main form,main blockquote{background-color:${glass};border:1px solid ${edge};box-shadow:inset 0 1px 0 ${rgba("#ffffff", dark ? 0.14 : 0.7)};backdrop-filter:blur(14px) saturate(1.12);-webkit-backdrop-filter:blur(14px) saturate(1.12)}
main .card,main [class*="card"]{border-radius:max(14px,0.9em)}
@media (max-width:640px){
 header{padding-block:10px}
 header nav{display:flex;flex-wrap:wrap;gap:2px 8px;font-size:.78rem;line-height:1.25}
 header nav a{min-height:34px;padding:4px 6px}
 header img[data-logo]{max-height:52px;width:auto;height:min(52px,attr(height px))}
 header a[href^="tel:"]{white-space:nowrap}
 main>:first-child,main>section:first-child,.hero{padding-top:clamp(10px,3vw,28px)}
}
@media (prefers-reduced-motion: no-preference){
 html.u-motion [data-u-reveal]{opacity:0;filter:blur(9px);transform:translateY(18px);transition:opacity .65s cubic-bezier(.2,.7,.2,1),filter .65s cubic-bezier(.2,.7,.2,1),transform .65s cubic-bezier(.2,.7,.2,1)}
 html.u-motion [data-u-reveal].is-in{opacity:1;filter:none;transform:none}
 html.u-ready header{animation:u-drop .6s cubic-bezier(.2,.7,.2,1) both}
 html.u-ready main h1,html.u-ready .hero h1{animation:u-rise .8s cubic-bezier(.2,.7,.2,1) both}
 html.u-ready main h1{animation-delay:.06s}
 button,.btn,.button,[class*="btn-"],a[href^="tel:"]{transition:transform .18s ease,box-shadow .25s ease,background-color .2s ease}
 button:hover,.btn:hover,.button:hover,[class*="btn-"]:hover,a[href^="tel:"]:hover{transform:translateY(-2px);box-shadow:0 0 0 1px ${rgba(accent, 0.5)},0 12px 40px ${glow}}
 button:active,.btn:active,.button:active,[class*="btn-"]:active,a[href^="tel:"]:active{transform:scale(.98)}
 a:focus-visible,button:focus-visible{outline:2px solid ${accent};outline-offset:3px}
}
@media (prefers-reduced-motion: reduce){
 [data-u-reveal]{opacity:1!important;filter:none!important;transform:none!important}
 [data-uplift-canvas]{display:none}
 button:hover,.btn:hover,button:active,.btn:active{transform:none;box-shadow:none}
}
@keyframes u-rise{from{opacity:0;transform:translateY(26px);filter:blur(6px)}to{opacity:1;transform:none;filter:none}}
@keyframes u-drop{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:none}}
`.trim();
}

/** The canvas drawing and the reveal. One copy, marker-guarded. */
function lifeScript(identity) {
  const accent = identity?.accent || "#b4532a";
  const link = identity?.link || accent;
  const bg = identity?.bg || "#f6f4ef";
  return `(function(){try{
var m=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)");
if(m&&m.matches)return;
var root=document.documentElement,body=document.body;
if(!root||!body)return;
root.classList.add("u-motion");
var items=[].slice.call(document.querySelectorAll("main section,main article,main .card")).slice(0,36);
items.forEach(function(el){el.setAttribute("data-u-reveal","")});
if("IntersectionObserver" in window){
var io=new IntersectionObserver(function(list){list.forEach(function(entry){if(!entry.isIntersecting)return;entry.target.classList.add("is-in");io.unobserve(entry.target)})},{rootMargin:"0px 0px -8% 0px",threshold:0.05});
items.forEach(function(el){io.observe(el)});
}else{items.forEach(function(el){el.classList.add("is-in")})}
requestAnimationFrame(function(){root.classList.add("u-ready")});
var c=document.querySelector("[data-uplift-canvas]");
if(!c||!c.getContext)return;
var ctx=c.getContext("2d");
if(!ctx)return;
var dpr=Math.min(1.5,window.devicePixelRatio||1),W=0,H=0,vis=!document.hidden,raf=0,last=0,scrollY0=0,px=0,py=0;
var pal=${JSON.stringify([accent, link, bg])};
function size(){W=c.clientWidth||window.innerWidth;H=c.clientHeight||window.innerHeight;c.width=Math.max(1,Math.round(W*dpr));c.height=Math.max(1,Math.round(H*dpr))}
function tint(hex,a){var n=parseInt(hex.slice(1),16);return "rgba("+((n>>16)&255)+","+((n>>8)&255)+","+(n&255)+","+a+")"}
// One small sprite per colour: a full-screen radial gradient every frame is a
// long task, a scaled sprite is cheap.
var sprites=pal.map(function(hex){var s=document.createElement("canvas");s.width=s.height=256;var sc=s.getContext("2d");var g=sc.createRadialGradient(128,128,0,128,128,128);g.addColorStop(0,tint(hex,0.62));g.addColorStop(1,tint(hex,0));sc.fillStyle=g;sc.fillRect(0,0,256,256);return s});
function blob(x,y,r,sprite,a){ctx.globalAlpha=a;ctx.drawImage(sprite,x-r,y-r,r*2,r*2);ctx.globalAlpha=1}
function draw(t){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);var s=(t||0)/1000;px+=(scrollY0-px)*0.06;py+=((window.scrollY||0)-py)*0.06;
blob(W*0.18+Math.sin(s*0.23)*W*0.05+py*0.04,H*0.22+Math.cos(s*0.19)*H*0.05+px*0.03,Math.min(W,H)*0.42,sprites[0],0.2);
blob(W*0.82+Math.cos(s*0.17)*W*0.05,H*0.14+Math.sin(s*0.21)*H*0.04,Math.min(W,H)*0.36,sprites[1],0.16);
blob(W*0.55+Math.sin(s*0.13+2)*W*0.06,H*0.62+Math.cos(s*0.15)*H*0.05,Math.min(W,H)*0.4,sprites[2],0.1)}
function loop(ts){raf=0;if(!vis)return;if(ts-last<1000/30){raf=requestAnimationFrame(loop);return}last=ts;draw(ts);raf=requestAnimationFrame(loop)}
function start(){if(!raf&&vis)raf=requestAnimationFrame(loop)}
window.addEventListener("pointermove",function(e){scrollY0=(e.clientY/window.innerHeight-0.5)*40},{passive:true});
window.addEventListener("touchmove",function(e){if(e.touches[0])scrollY0=(e.touches[0].clientY/window.innerHeight-0.5)*40},{passive:true});
window.addEventListener("scroll",function(){scrollY0=window.scrollY||0},{passive:true});
window.addEventListener("resize",function(){size();draw(performance.now())});
document.addEventListener("visibilitychange",function(){vis=!document.hidden;if(vis)start()});
size();draw(performance.now());start();
}catch(e){}})();`.trim();
}

/** Add the canvas, the CSS and the one script. Safe to call twice. */
function addLife(html, identity) {
  if (!identity || !html) return html;
  let page = String(html);
  page = page.replace(/<canvas\b[^>]*data-uplift-canvas[^>]*>\s*<\/canvas>/gi, "");
  page = page.replace(new RegExp(`<script\\b[^>]*${MARK}[^>]*>[\\s\\S]*?<\\/script>`, "gi"), "");
  page = page.replace(new RegExp(`<style\\b[^>]*${MARK}[^>]*>[\\s\\S]*?<\\/style>`, "gi"), "");
  const css = `<style ${MARK}>${lifeCss(identity)}</style>`;
  const script = `<script ${MARK}>${lifeScript(identity)}</script>`;
  const canvas = '<canvas data-uplift-canvas aria-hidden="true"></canvas>';
  if (/<\/head>/i.test(page)) page = page.replace(/<\/head>/i, `${css}</head>`);
  else page = `${css}${page}`;
  if (/<body\b[^>]*>/i.test(page)) page = page.replace(/<body\b([^>]*)>/i, `<body$1>${canvas}`);
  else if (/<html\b[^>]*>/i.test(page)) page = page.replace(/<\/html>/i, `${canvas}</html>`);
  if (/<\/body>/i.test(page)) page = page.replace(/<\/body>/i, `${script}</body>`);
  else page = `${page}${script}`;
  return page;
}

// ---- shared/widgets.js ----
// Uplift — small shop blocks for the upgraded page.
//
// Hours, a map card, a price list, a gallery and a contact block, built only
// from facts the page already has. The page picks the blocks that fit: a block
// is added only when the page does not already show that content in that form.
// Nothing is invented: no team, no reviews, no offers.


const LABELS = {
  de: {
    title: "Auf einen Blick",
    hours: "Öffnungszeiten",
    prices: "Preise",
    map: "So finden Sie uns",
    gallery: "Bilder",
    contact: "Kontakt",
    call: "Anrufen",
    mail: "Schreiben",
    open: "In der Karte öffnen",
    form: "Nachricht senden",
  },
  en: {
    title: "At a glance",
    hours: "Opening hours",
    prices: "Prices",
    map: "Find us",
    gallery: "Pictures",
    contact: "Contact",
    call: "Call",
    mail: "Write",
    open: "Open in the map",
    form: "Send a message",
  },
};

function labels(lang) {
  return LABELS[String(lang || "en").slice(0, 2).toLowerCase()] || LABELS.en;
}

function splitHours(line) {
  const match = String(line).match(/^(.*?)(\d{1,2}[:.]\d{2}.*)$/);
  if (!match || !match[1].trim()) return { day: "", time: line };
  return { day: match[1].trim(), time: match[2].trim() };
}

function splitPrice(line) {
  const match = String(line).match(/^(.*?)((?:€|EUR|CHF|\$|£)\s*[\d.,]+|[\d.,]+\s*(?:€|EUR|CHF|\$|£))$/i);
  if (!match || !match[1].trim()) return { name: line, price: "" };
  return { name: match[1].trim(), price: match[2].trim() };
}

function hoursBlock(facts, t) {
  const rows = facts.hours.slice(0, 10).map((line) => {
    const { day, time } = splitHours(line);
    return day
      ? `<li><b>${escapeHtml(day)}</b><span>${escapeHtml(time)}</span></li>`
      : `<li><span>${escapeHtml(line)}</span></li>`;
  }).join("");
  return `<div class="u-w u-w--hours"><h3>${t.hours}</h3><ul>${rows}</ul></div>`;
}

function pricesBlock(facts, t) {
  const rows = facts.prices.slice(0, 12).map((line) => {
    const { name, price } = splitPrice(line);
    return `<li><b>${escapeHtml(name)}</b>${price ? `<span>${escapeHtml(price)}</span>` : ""}</li>`;
  }).join("");
  return `<div class="u-w u-w--prices"><h3>${t.prices}</h3><ul>${rows}</ul></div>`;
}

function mapBlock(facts, t) {
  const address = facts.addresses.slice(0, 2).join(", ");
  const href = `https://www.openstreetmap.org/search?query=${encodeURIComponent(address)}`;
  return `<div class="u-w u-w--map"><h3>${t.map}</h3><div class="u-w__map" aria-hidden="true"><span class="u-w__pin"></span></div><p>${escapeHtml(address)}</p><a href="${escapeHtml(href)}" target="_blank" rel="noopener">${t.open}</a></div>`;
}

function galleryBlock(facts, t) {
  const images = facts.images.slice(0, 6).map((image) => {
    const size = image.width && image.height ? ` width="${image.width}" height="${image.height}"` : "";
    return `<img src="${escapeHtml(image.src)}" alt="${escapeHtml(image.alt || "")}"${size} loading="lazy" decoding="async">`;
  }).join("");
  return `<div class="u-w u-w--gallery"><h3>${t.gallery}</h3><div class="u-w__gallery">${images}</div></div>`;
}

function contactBlock(facts, t) {
  const actions = [];
  const phone = facts.phones.find((value) => /[\s()]/.test(value)) || facts.phones[0];
  if (phone) actions.push(`<a class="u-w__btn" href="tel:${escapeHtml(phone.replace(/[^\d+]/g, ""))}"><span>${t.call}</span><b>${escapeHtml(phone)}</b></a>`);
  if (facts.emails[0]) actions.push(`<a class="u-w__btn" href="mailto:${escapeHtml(facts.emails[0])}"><span>${t.mail}</span><b>${escapeHtml(facts.emails[0])}</b></a>`);
  return `<div class="u-w u-w--contact"><h3>${t.contact}</h3><div class="u-w__actions">${actions.join("")}</div></div>`;
}

function formBlock(facts, t) {
  const fields = (facts.fields || []).slice(0, 5).map((field) => {
    const name = escapeHtml(field.name || field.label || "field");
    const label = escapeHtml(field.label || field.name || "Field");
    if (field.type === "textarea") return `<label>${label}<textarea name="${name}" rows="3"></textarea></label>`;
    if (field.type === "select" && field.options?.length) {
      const options = field.options.map((option) => `<option value="${escapeHtml(option.value)}">${escapeHtml(option.text)}</option>`).join("");
      return `<label>${label}<select name="${name}">${options}</select></label>`;
    }
    return `<label>${label}<input type="${escapeHtml(field.type || "text")}" name="${name}"></label>`;
  }).join("");
  const action = facts.form?.action ? ` action="${escapeHtml(facts.form.action)}"` : "";
  const method = facts.form?.method === "post" ? "post" : "get";
  return `<div class="u-w u-w--form"><h3>${t.contact}</h3><form${action} method="${method}">${fields}<button type="submit">${t.form}</button></form></div>`;
}

const STYLE = `
.u-widgets{margin:clamp(36px,6vw,80px) auto 0;max-width:1100px;padding:0 clamp(16px,4vw,32px)}
.u-widgets__title{font-size:clamp(1.4rem,3vw,2rem);margin:0 0 16px}
.u-widgets__grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(250px,1fr))}
.u-w{background:color-mix(in srgb,var(--u-bg,#fff) 84%,var(--u-ink,#111) 5%);border:1px solid var(--u-line,rgba(0,0,0,.14));border-radius:18px;padding:20px;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:inset 0 1px 0 rgba(255,255,255,.16)}
.u-w h3{font-size:1.02rem;margin:0 0 12px;letter-spacing:.01em}
.u-w ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.u-w li{display:flex;justify-content:space-between;gap:12px;padding-bottom:8px;border-bottom:1px solid var(--u-line,rgba(0,0,0,.12))}
.u-w li:last-child{border-bottom:0;padding-bottom:0}
.u-w li b{font-weight:600}
.u-w li span{white-space:nowrap;font-variant-numeric:tabular-nums}
.u-w p{margin:0 0 10px}
.u-w a{color:var(--u-link,currentColor)}
.u-w__map{height:110px;border-radius:12px;margin-bottom:12px;position:relative;overflow:hidden;background:
 linear-gradient(90deg,transparent 0 46%,var(--u-line,rgba(0,0,0,.12)) 46% 47%,transparent 47%),
 linear-gradient(0deg,transparent 0 58%,var(--u-line,rgba(0,0,0,.12)) 58% 59%,transparent 59%),
 radial-gradient(70% 60% at 30% 30%,color-mix(in srgb,var(--u-accent,#b4532a) 18%,transparent),transparent 70%)}
.u-w__pin{position:absolute;left:52%;top:44%;width:14px;height:14px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:var(--u-accent,#b4532a);box-shadow:0 0 0 6px color-mix(in srgb,var(--u-accent,#b4532a) 22%,transparent)}
.u-w__gallery{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.u-w__gallery img{width:100%;height:auto;border-radius:10px;display:block}
.u-w__actions{display:grid;gap:8px}
.u-w__btn{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:44px;padding:9px 14px;border-radius:14px;background:var(--u-accent,#b4532a);color:var(--u-accent-ink,#fff);text-decoration:none;font-weight:600;line-height:1.25;overflow-wrap:anywhere;text-align:left}
.u-w__btn span{font-size:.72rem;letter-spacing:.08em;text-transform:uppercase;opacity:.85}
.u-w__btn b{font-weight:600;font-size:.92em}
.u-w form{display:grid;gap:10px}
.u-w label{display:grid;gap:4px;font-size:.86rem}
.u-w input,.u-w select,.u-w textarea{width:100%;padding:10px 12px;border:1px solid var(--u-line,rgba(0,0,0,.2));border-radius:10px;background:transparent;color:inherit;font:inherit}
.u-w button{min-height:44px;border:0;border-radius:999px;background:var(--u-accent,#b4532a);color:var(--u-accent-ink,#fff);font-weight:600;cursor:pointer}
@media (max-width:600px){.u-w__gallery{grid-template-columns:repeat(2,minmax(0,1fr))}}
`.trim();

/** Which blocks fit this page, and the HTML for them. */
function pickWidgets(facts, html) {
  const source = String(html ?? "");
  const t = labels(facts.lang);
  const blocks = [];
  const hasHoursTable = /<table[\s\S]{0,5000}?\d{1,2}[:.]\d{2}/i.test(source);
  const hasPriceList = /<(ul|ol|table)[\s\S]{0,8000}?(?:€|EUR|CHF|\$|£)/i.test(source);
  const hasMapLink = /openstreetmap|google\.[a-z.]+\/maps|maps\.app/i.test(source);
  const hasForm = /<form\b/i.test(source);
  const imageCount = (source.match(/<img\b/gi) || []).length;

  if (facts.hours?.length && !hasHoursTable) blocks.push({ kind: "hours", html: hoursBlock(facts, t) });
  if (facts.prices?.length && !hasPriceList) blocks.push({ kind: "prices", html: pricesBlock(facts, t) });
  if (facts.addresses?.length && !hasMapLink) blocks.push({ kind: "map", html: mapBlock(facts, t) });
  if ((facts.images?.length || 0) >= 3 && !/<figure\b|class="[^"]*gallery/i.test(source)) blocks.push({ kind: "gallery", html: galleryBlock(facts, t) });
  if (facts.form?.action && !hasForm) blocks.push({ kind: "form", html: formBlock(facts, t) });
  else if ((facts.phones?.length || facts.emails?.length) && !hasForm) blocks.push({ kind: "contact", html: contactBlock(facts, t) });

  return { kinds: blocks.map((block) => block.kind), html: blocks.map((block) => block.html).join("") };
}

/** Add the blocks to the page, once. */
function addWidgets(html, facts) {
  if (!html || !facts) return html;
  let page = String(html).replace(/<section\b[^>]*data-uplift-widgets[^>]*>[\s\S]*?<\/section>/gi, "");
  page = page.replace(/<style\b[^>]*data-uplift-widgets[^>]*>[\s\S]*?<\/style>/gi, "");
  const picked = pickWidgets(facts, page);
  if (!picked.kinds.length) return page;
  const t = labels(facts.lang);
  const block = `<style data-uplift-widgets>${STYLE}</style><section class="u-widgets" data-uplift-widgets aria-label="${escapeHtml(t.title)}"><h2 class="u-widgets__title">${escapeHtml(t.title)}</h2><div class="u-widgets__grid">${picked.html}</div></section>`;
  if (/<\/main>/i.test(page)) page = page.replace(/<\/main>/i, `${block}</main>`);
  else if (/<\/body>/i.test(page)) page = page.replace(/<\/body>/i, `${block}</body>`);
  else page = `${page}${block}`;
  return page;
}

// ---- shared/template-fixes.js ----
// Uplift — the four safe fixes the upgrade makes to the customer's own CSS.
//
// They come from the Template look checks. Each one changes the page's own
// stylesheet only. Every other property stays as it is. If a rule cannot be
// changed safely, it is skipped and the change list says why.
//
// Plain JavaScript on purpose: the Deno function and the Node tests both use it.

const SPACING_PROPS = [
  "padding", "padding-top", "padding-right", "padding-bottom", "padding-left",
  "margin", "margin-top", "margin-right", "margin-bottom", "margin-left",
  "gap", "row-gap", "column-gap",
];

const ANIMATABLE = ["color", "background-color", "border-color", "box-shadow", "transform", "opacity", "filter", "text-decoration-color"];
const ALIAS = { background: "background-color", "border": "border-color" };

/* ---------- colour helpers ---------- */

function tplHex(value) {
  const m = /#([0-9a-f]{3}|[0-9a-f]{6})\b/i.exec(String(value || ""));
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return { hex: "#" + h.toLowerCase(), r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
}

function tplLuminance({ r, g, b }) {
  const channel = (v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function tplContrast(a, b) {
  if (!a || !b) return null;
  const hi = Math.max(tplLuminance(a), tplLuminance(b));
  const lo = Math.min(tplLuminance(a), tplLuminance(b));
  return (hi + 0.05) / (lo + 0.05);
}

/* ---------- css reading ---------- */

function tplRules(css) {
  const out = [];
  const pattern = /([^{}]+)\{([^{}]*)\}/g;
  let match;
  while ((match = pattern.exec(css))) {
    out.push({ selector: match[1].trim(), body: match[2], start: match.index, end: match.index + match[0].length, raw: match[0] });
  }
  return out;
}

function tplDecls(body) {
  const map = new Map();
  for (const part of body.split(";")) {
    const cut = part.indexOf(":");
    if (cut < 1) continue;
    const prop = part.slice(0, cut).trim().toLowerCase();
    if (!prop) continue;
    map.set(prop, part.slice(cut + 1).trim());
  }
  return map;
}

function tplBody(body, map) {
  const order = [];
  for (const part of body.split(";")) {
    const cut = part.indexOf(":");
    if (cut < 1) continue;
    const prop = part.slice(0, cut).trim().toLowerCase();
    if (prop && map.has(prop) && !order.includes(prop)) order.push(prop);
  }
  for (const prop of map.keys()) if (!order.includes(prop)) order.push(prop);
  return "\n  " + order.map((prop) => `${prop}: ${map.get(prop)};`).join("\n  ") + "\n";
}

/* ---------- the fixes ---------- */

function fixGradientText(rule, map, options) {
  const clip = `${map.get("background-clip") || ""} ${map.get("-webkit-background-clip") || ""}`;
  if (!/\btext\b/.test(clip)) return null;

  const source = `${map.get("background-image") || ""} ${map.get("background") || ""}`;
  const stops = (source.match(/#[0-9a-f]{3,6}\b/gi) || []).map(tplHex).filter(Boolean);
  const background = tplHex(options.background || "#ffffff") || { hex: "#ffffff", r: 255, g: 255, b: 255 };
  // Keep the tplContrast the page already had: the stop that reads best on the
  // page background wins, and it must still reach 4.5 to 1.
  let best = null;
  for (const stop of stops.length ? stops : [background]) {
    const ratio = tplContrast(stop, background);
    if (ratio === null) continue;
    if (!best || ratio > best.ratio) best = { ...stop, ratio };
  }
  if (!best) {
    return { skipped: true, reason: "the gradient names no colour, so a solid text colour cannot be chosen" };
  }
  if (best.ratio < 4.5) {
    return { skipped: true, reason: `the best gradient colour gives ${best.ratio.toFixed(2)} to 1 on this background, under 4.5 to 1` };
  }

  map.delete("background-clip");
  map.delete("-webkit-background-clip");
  map.delete("-webkit-text-fill-color");
  if (/transparent|currentcolor/i.test(map.get("color") || "") || !map.get("color")) map.set("color", best.hex);
  else map.set("color", best.hex);
  return {
    what: `${rule.selector}: gradient text becomes solid ${best.hex} text (${best.ratio.toFixed(1)} to 1)`,
    why: "Solid text keeps the same look on every screen, and the tplContrast stays readable.",
  };
}

function fixSmallText(rule, map) {
  const size = /^(\d*\.?\d+)px$/.exec(String(map.get("font-size") || "").trim());
  if (!size) return null;
  const old = Number(size[1]);
  if (!(old > 0) || old >= 12) return null;

  map.set("font-size", "16px");
  const weight = 16 / old;
  const lineHeight = map.get("line-height");
  let lineNote = "";
  if (lineHeight) {
    const value = String(lineHeight).trim();
    if (/^\d*\.?\d+$/.test(value)) {
      const next = Math.round(Number(value) * weight * 100) / 100;
      if (next >= 1.3) {
        map.set("line-height", String(next));
        lineNote = `, line-height ${value} becomes ${next}`;
      } else {
        map.set("line-height", "1.5");
        lineNote = `, line-height ${value} becomes 1.5`;
      }
    } else if (/^\d*\.?\d+px$/.test(value)) {
      const next = Math.round(Number(value.replace("px", "")) * weight);
      map.set("line-height", `${next}px`);
      lineNote = `, line-height ${value} becomes ${next}px`;
    } else {
      map.set("line-height", "1.5");
      lineNote = `, line-height ${value} becomes 1.5`;
    }
  }
  return {
    what: `${rule.selector}: text ${old}px becomes 16px${lineNote}`,
    why: "Sixteen pixels is the size phone makers treat as the readable default, so nobody has to pinch.",
  };
}

function fixSpacing(rule, map, allRules, context = {}) {
  if (context.spacingOff === false) {
    // One line for the whole page, not one per rule.
    if (context.spacingNoted) return null;
    context.spacingNoted = true;
    return { skipped: true, reason: "the page already steps in its own rhythm, so its spacing is left as it is" };
  }
  const done = [];
  const skipped = [];
  for (const prop of SPACING_PROPS) {
    const value = map.get(prop);
    if (!value) continue;
    if (!/px|^0\b/.test(String(value)) && /(em|rem|%|vw|vh|ch|ex)\b/.test(String(value))) {
      skipped.push(`${prop}: ${value}`);
      continue;
    }
    let changed = false;
    const next = String(value).replace(/(-?\d*\.?\d+)px/g, (whole, number) => {
      const px = Number(number);
      if (px === 0) return whole;
      // Hairlines and negative nudges are not spacing steps.
      if (px < 6 || px < 0) return whole;
      const rounded = Math.round(px / 4) * 4;
      if (px === rounded) return whole;
      if (Math.abs(rounded - px) > 2) {
        skipped.push(`${prop}: ${px}px`);
        return whole;
      }
      changed = true;
      done.push(`${prop} ${px}px becomes ${rounded}px`);
      return `${rounded}px`;
    });
    if (changed) map.set(prop, next);
  }
  if (!done.length) {
    if (skipped.length) return { skipped: true, reason: `${skipped.join(", ")} is written in another unit or sits more than 2 px from a step of 4` };
    return null;
  }
  return {
    what: `${rule.selector}: ${done.join(", ")}`,
    why: "Every step sits on a 4 px grid, so the page lines up with itself.",
  };
}

function fixTransitionAll(rule, map, allRules) {
  const transition = map.get("transition");
  const propList = map.get("transition-property");
  const target = transition && /\ball\b/.test(transition) ? "transition" : propList && /\ball\b/.test(propList) ? "transition-property" : null;
  if (!target) return null;

  const base = rule.selector;
  const changed = [];
  for (const other of allRules) {
    if (!/:(hover|focus|focus-visible|active)\b/.test(other.selector)) continue;
    const plain = other.selector.replace(/:(hover|focus|focus-visible|active)\b/g, "").trim();
    if (plain !== base) continue;
    for (const prop of tplDecls(other.body).keys()) changed.push(ALIAS[prop] || prop);
  }
  const names = [...new Set(changed)].filter((prop) => ANIMATABLE.includes(prop));
  if (!names.length) {
    return { skipped: true, reason: "the page has no hover or focus rule for this selector, so the changing properties cannot be named" };
  }

  const value = target === "transition" ? String(transition) : String(propList);
  const timing = value.replace(/\ball\b/, "").trim();
  const replacement = `${names.join(", ")}${timing ? " " + timing.replace(/^,?\s*/, "") : ""}`.trim();
  map.set(target, replacement);
  return {
    what: `${base}: transition all becomes ${replacement}`,
    why: "Only the properties that change are animated, so the page moves less and stays faster.",
  };
}

/** How often each px spacing value appears on the page. */
function tplSpacing(css) {
  const values = new Map();
  const add = (n) => values.set(n, (values.get(n) || 0) + 1);
  for (const rule of tplRules(css)) {
    const map = tplDecls(rule.body);
    for (const prop of SPACING_PROPS) {
      const value = map.get(prop);
      if (!value) continue;
      for (const px of String(value).match(/-?\d*\.?\d+px/gi) || []) {
        const n = Math.abs(Number(px.replace("px", "")));
        if (n >= 3 && n <= 160) add(Math.round(n));
      }
    }
  }
  const list = [...values.entries()].sort((a, b) => b[1] - a[1]);
  const repeated = list.filter(([, count]) => count >= 2).map(([value]) => value);
  return repeated.length >= 3 ? repeated : list.map(([value]) => value);
}

function tplGcd(list) {
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  return list.reduce((acc, value) => gcd(acc, value), list[0] || 0);
}

const FIXES = [
  { id: "gradient-text", run: fixGradientText },
  { id: "small-text", run: fixSmallText },
  { id: "spacing-grid", run: fixSpacing },
  { id: "transition-all", run: (rule, map, all) => fixTransitionAll(rule, map, all) },
];

/**
 * Fix one stylesheet.
 * @param {string} css
 * @param {{ background?: string }} [options]
 * @returns {{ css: string, changes: object[] }}
 */
function fixTemplateCss(css, options = {}) {
  const source = String(css ?? "");
  const rules = tplRules(source);
  const spacing = tplSpacing(source);
  // A page that already steps in its own rhythm (5, 15, 30 …) keeps it.
  const top = spacing.slice(0, 8);
  const ownScale = top.length >= 3 && tplGcd(top) >= 3;
  const context = { ...options, spacingOff: !ownScale };
  const changes = [];
  if (!rules.length) return { css: source, changes };

  let out = "";
  let cursor = 0;
  for (const rule of rules) {
    out += source.slice(cursor, rule.start);
    let map = tplDecls(rule.body);
    const before = JSON.stringify([...map]);
    for (const fix of FIXES) {
      let result = null;
      try {
        result = fix.run(rule, map, rules, context);
      } catch {
        result = null;
      }
      if (!result) continue;
      if (result.skipped) {
        changes.push({ id: fix.id, selector: rule.selector, status: "skipped", what: `${rule.selector}: not changed`, why: result.reason });
      } else {
        changes.push({ id: fix.id, selector: rule.selector, status: "applied", what: result.what, why: result.why });
      }
    }
    const after = JSON.stringify([...map]);
    out += before === after ? rule.raw : `${rule.selector}{${tplBody(rule.body, map)}}`;
    cursor = rule.end;
  }
  out += source.slice(cursor);
  return { css: out, changes };
}

/**
 * Keep the headings in one clean order: one h1, then no skipped levels.
 * The words, attributes, ids and anchors inside stay exactly as they are.
 */
function normalizeHeadingsHtml(html) {
  const source = String(html ?? "");
  const matchRe = /<h([1-6])(\b[^>]*)>([\s\S]*?)<\/h\1>/gi;
  const found = [];
  let match;
  while ((match = matchRe.exec(source))) {
    found.push({ level: Number(match[1]), attrs: match[2], inner: match[3] });
  }
  if (!found.length) {
    // A page with no heading at all gets one from its own title words.
    const title = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(source);
    const words = title ? title[1].replace(/\.\s*$/, "").trim() : "";
    if (!words) return source;
    const heading = `<h1>${words}</h1>`;
    if (/<main\b[^>]*>/i.test(source)) return source.replace(/<main\b[^>]*>/i, (open) => `${open}${heading}`);
    if (/<body\b[^>]*>/i.test(source)) return source.replace(/<body\b[^>]*>/i, (open) => `${open}${heading}`);
    return source.replace(/<html\b[^>]*>/i, (open) => `${open}${heading}`);
  }
  const firstH1 = found.findIndex((item) => item.level === 1);
  const mainIndex = firstH1 === -1 ? 0 : firstH1;
  let previous = 0;
  const levels = found.map((item, index) => {
    let next;
    if (index === mainIndex) next = 1;
    else if (index < mainIndex) {
      next = Math.max(2, Math.min(6, item.level));
      if (previous && next > previous + 1) next = previous + 1;
      next = Math.max(2, next);
    } else {
      const wanted = item.level === 1 ? 2 : Math.max(2, item.level);
      next = Math.min(6, previous ? Math.min(wanted, previous + 1) : Math.min(wanted, 2));
      if (next < 2) next = 2;
    }
    previous = next;
    return next;
  });
  let index = 0;
  return source.replace(/<h([1-6])(\b[^>]*)>([\s\S]*?)<\/h\1>/gi, (whole, _level, attrs, inner) => {
    const next = levels[index++];
    return `<h${next}${attrs}>${inner}</h${next}>`;
  });
}

function tfDecode(value) {
  return String(value ?? "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'").replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function tfAttrs(tag) {
  const attrs = {};
  const body = String(tag).replace(/^<\s*[a-z0-9-]+/i, "").replace(/\/?>$/, "");
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match;
  while ((match = re.exec(body))) {
    const name = match[1].toLowerCase();
    if (name in attrs) continue;
    const raw = match[3] ?? match[4] ?? match[5];
    attrs[name] = raw === undefined ? "" : tfDecode(raw);
  }
  return attrs;
}

function tfHeadings(html) {
  const levels = [];
  const re = /<h([1-6])\b[^>]*>/gi;
  let match;
  while ((match = re.exec(String(html ?? "")))) levels.push(Number(match[1]));
  const h1 = levels.filter((level) => level === 1).length;
  let skipped = 0;
  for (let index = 1; index < levels.length; index += 1) {
    if (levels[index] - levels[index - 1] > 1) skipped += 1;
  }
  return { count: levels.length, h1, skipped };
}

function tfImages(html) {
  const out = [];
  for (const match of String(html ?? "").matchAll(/<img\b[^>]*>/gi)) {
    const attrs = tfAttrs(match[0]);
    out.push({ tag: match[0], src: attrs.src || "", hasAlt: Object.prototype.hasOwnProperty.call(attrs, "alt"), alt: attrs.alt ?? "" });
  }
  return out;
}

/* ---------- image loading and dimensions ---------- */

const TF_VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);

/** Read pixel dimensions from PNG, JPEG, WebP or GIF header bytes only. */
function readImageDimensions(input) {
  let bytes = null;
  if (typeof input === "string") {
    const raw = input.replace(/^data:[^;]+;base64,/i, "").replace(/\s+/g, "");
    if (!raw || /^data:/i.test(input) && !/;base64,/i.test(input)) return null;
    try {
      const binary = atob(raw);
      bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    } catch {
      return null;
    }
  } else if (input instanceof ArrayBuffer) {
    bytes = new Uint8Array(input);
  } else if (ArrayBuffer.isView(input)) {
    bytes = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  if (!bytes || bytes.length < 10) return null;
  const ascii = (start, end) => String.fromCharCode(...bytes.slice(start, end));

  // PNG: IHDR width and height are big-endian 32-bit at offsets 16 and 20.
  if (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) {
    const width = ((bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19]) >>> 0;
    const height = ((bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23]) >>> 0;
    return width > 0 && height > 0 ? { width, height } : null;
  }

  // GIF: logical screen width and height are little-endian 16-bit at 6 and 8.
  const sig = ascii(0, 6);
  if ((sig === "GIF87a" || sig === "GIF89a") && bytes.length >= 10) {
    const width = bytes[6] | (bytes[7] << 8);
    const height = bytes[8] | (bytes[9] << 8);
    return width > 0 && height > 0 ? { width, height } : null;
  }

  // WebP: VP8X, VP8 (lossy) and VP8L (lossless) carry the frame size.
  if (bytes.length >= 16 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") {
    const kind = ascii(12, 16);
    if (kind === "VP8X" && bytes.length >= 30) {
      const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
      return width > 0 && height > 0 ? { width, height } : null;
    }
    if (kind === "VP8 " && bytes.length >= 30 && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      const width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
      const height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;
      return width > 0 && height > 0 ? { width, height } : null;
    }
    if (kind === "VP8L" && bytes.length >= 25 && bytes[20] === 0x2f) {
      const bits = (bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24)) >>> 0;
      const width = (bits & 0x3fff) + 1;
      const height = ((bits >> 14) & 0x3fff) + 1;
      return width > 0 && height > 0 ? { width, height } : null;
    }
    return null;
  }

  // JPEG: walk markers to the first SOF frame and read its width and height.
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let pos = 2;
    while (pos + 4 <= bytes.length) {
      if (bytes[pos] !== 0xff) { pos += 1; continue; }
      while (pos < bytes.length && bytes[pos] === 0xff) pos += 1;
      const marker = bytes[pos]; pos += 1;
      if (marker === undefined) break;
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (marker === 0xd9 || marker === 0xda) break;
      if (pos + 2 > bytes.length) break;
      const length = (bytes[pos] << 8) | bytes[pos + 1];
      if (length < 2 || pos + length > bytes.length) break;
      const isSof = (marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf);
      if (isSof) {
        if (pos + 7 > bytes.length) break;
        const height = (bytes[pos + 3] << 8) | bytes[pos + 4];
        const width = (bytes[pos + 5] << 8) | bytes[pos + 6];
        return width > 0 && height > 0 ? { width, height } : null;
      }
      pos += length;
    }
  }
  return null;
}

async function tfReadResponseDimensions(response, maxBytes) {
  if (!response) return null;
  if (response.body && typeof response.body.getReader === "function") {
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    let result = null;
    try {
      while (total < maxBytes) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
        chunks.push(chunk);
        total += chunk.length;
        const merged = new Uint8Array(total);
        let offset = 0;
        for (const part of chunks) { merged.set(part, offset); offset += part.length; }
        result = readImageDimensions(merged);
        if (result) break;
      }
    } finally {
      try { await reader.cancel(); } catch { /* stream already closed */ }
      try { reader.releaseLock?.(); } catch { /* nothing to release */ }
    }
    return result;
  }
  if (typeof response.arrayBuffer === "function") {
    const buffer = await response.arrayBuffer();
    return readImageDimensions(new Uint8Array(buffer, 0, Math.min(buffer.byteLength, maxBytes)));
  }
  return null;
}

/**
 * Fetch real image dimensions within one short, shared budget. Cache by URL
 * per build so repeated images cost nothing. Failures stay silent.
 */
async function fetchImageDimensions(urls, options = {}) {
  const base = options.base || options.baseUrl || options.url || "";
  const fetchImpl = options.fetchImpl === undefined ? (typeof fetch === "function" ? fetch : null) : options.fetchImpl;
  const cache = options.cache instanceof Map ? options.cache : new Map();
  const timeoutMs = Math.max(50, Number(options.timeoutMs) || 700);
  const budgetMs = Math.max(1, Number(options.budgetMs) || 1500);
  const maxBytes = Math.max(1024, Number(options.maxBytes) || 262144);
  const out = new Map();
  const list = Array.isArray(urls) ? urls : urls instanceof Set ? [...urls] : [urls];
  const unique = [...new Set(list.map((value) => String(value || "").trim()).filter(Boolean))];
  const started = Date.now();
  const work = unique.map(async (raw) => {
    if (/^data:image\//i.test(raw)) {
      const dims = readImageDimensions(raw);
      if (dims) out.set(raw, dims);
      return;
    }
    let resolved;
    try {
      resolved = new URL(raw, base || undefined).href;
    } catch {
      return;
    }
    if (!/^https?:/i.test(resolved)) return;
    if (cache.has(resolved)) {
      const hit = cache.get(resolved);
      if (hit) { out.set(raw, hit); if (resolved !== raw) out.set(resolved, hit); }
      return;
    }
    if (typeof fetchImpl !== "function") return;
    const remaining = budgetMs - (Date.now() - started);
    if (remaining <= 0) return;
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    let timer = 0;
    let timedOut = false;
    const timeout = Math.min(timeoutMs, remaining);
    const timerPromise = new Promise((resolve) => {
      timer = setTimeout(() => {
        timedOut = true;
        try { controller?.abort(); } catch { /* no abort needed */ }
        resolve(null);
      }, timeout);
    });
    try {
      const request = Promise.resolve().then(() => fetchImpl(resolved, {
        signal: controller?.signal,
        redirect: "follow",
        headers: { accept: "image/*" },
      }));
      const response = await Promise.race([request, timerPromise]);
      if (!response || !response.ok) throw new Error("image response is not usable");
      const dims = await Promise.race([tfReadResponseDimensions(response, maxBytes), timerPromise]);
      if (dims) {
        cache.set(resolved, dims);
        out.set(raw, dims);
        if (resolved !== raw) out.set(resolved, dims);
      } else if (!timedOut) {
        cache.set(resolved, null);
      }
    } catch {
      if (!timedOut) cache.set(resolved, null);
    } finally {
      clearTimeout(timer);
    }
  });
  await Promise.all(work);
  return out;
}

function tfAttrsOfTag(tag) {
  return tfAttrs(tag);
}

function tfImageItems(html) {
  const source = String(html ?? "");
  const items = [];
  const stack = [];
  const tagRe = /<\s*(\/?)\s*([a-z][a-z0-9:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
  let match;
  while ((match = tagRe.exec(source))) {
    const closing = match[1] === "/";
    const name = match[2].toLowerCase();
    const full = match[0];
    if (!closing && (name === "script" || name === "style" || name === "template")) {
      const closeRe = new RegExp(`<\\/\\s*${name}\\s*>`, "ig");
      closeRe.lastIndex = tagRe.lastIndex;
      const close = closeRe.exec(source);
      if (close) tagRe.lastIndex = close.index + close[0].length;
      continue;
    }
    if (closing) {
      for (let index = stack.length - 1; index >= 0; index -= 1) {
        if (stack[index].name === name) { stack.length = index; break; }
      }
      continue;
    }
    if (name === "img") {
      items.push({
        tag: full,
        start: match.index,
        end: match.index + full.length,
        attrs: tfAttrs(full),
        ancestors: stack.map((item) => item.full),
        inHeader: stack.some((item) => item.name === "header"),
        inMain: stack.some((item) => item.name === "main"),
        order: items.length,
      });
    }
    if (!TF_VOID_TAGS.has(name) && !/\/\s*>$/.test(full)) stack.push({ name, full });
  }
  return items;
}

function tfPositiveNumber(value) {
  const number = Math.round(Number(String(value ?? "").replace(/px$/i, "")));
  return Number.isFinite(number) && number > 0 ? Math.min(12000, number) : 0;
}

function tfLookupDimensions(dimensions, src, baseUrl) {
  if (!dimensions || !src) return null;
  const keys = [src];
  try { keys.push(new URL(src).href); } catch { /* relative URL */ }
  if (baseUrl) {
    try { keys.push(new URL(src, baseUrl).href); } catch { /* unusable base */ }
  }
  for (const key of keys) {
    const value = dimensions instanceof Map
      ? (dimensions.has(key) ? dimensions.get(key) : null)
      : (Object.prototype.hasOwnProperty.call(dimensions, key) ? dimensions[key] : null);
    if (value && typeof value === "object") {
      const width = tfPositiveNumber(value.width ?? value.w);
      const height = tfPositiveNumber(value.height ?? value.h);
      if (width && height) return { width, height };
    }
  }
  return null;
}

function tfDimensionsFor(item, options = {}) {
  const attrs = item.attrs || {};
  const width = tfPositiveNumber(attrs.width);
  const height = tfPositiveNumber(attrs.height);
  if (width && height) return { width, height };
  const src = String(attrs.src || "").trim();
  let found = null;
  if (/^data:image\//i.test(src) && /;base64,/i.test(src)) found = readImageDimensions(src);
  if (!found) {
    const dimensions = options.dimensions || options.imageDimensions || null;
    found = tfLookupDimensions(dimensions, src, options.baseUrl || options.base || options.url || "");
  }
  if (found) {
    const fw = tfPositiveNumber(found.width);
    const fh = tfPositiveNumber(found.height);
    if (fw && fh) return { width: width || fw, height: height || fh };
  }
  return null;
}

function tfIsSvgItem(item) {
  const src = String(item.attrs?.src || "").trim().toLowerCase();
  return /^data:image\/svg\+xml/i.test(src) || /\.svg(?:[?#\s]|$)/i.test(src);
}

function tfIsLogoish(item) {
  const attrs = item.attrs || {};
  if (Object.prototype.hasOwnProperty.call(attrs, "data-logo")) return true;
  const text = `${attrs.src || ""} ${attrs.alt || ""} ${attrs.class || ""} ${attrs.id || ""} ${item.ancestors.join(" ")}`.toLowerCase();
  if (/(?:^|[\s._/-])(?:logo|logotype|wordmark|brand-?mark|favicon|sprite|avatar|icons?)(?:[\s._/-]|$)/.test(text)) return true;
  if (item.inHeader && !/hero|banner|masthead|cover|splash/.test(text)) return true;
  return false;
}

function tfGalleryish(item) {
  const attrs = item.attrs || {};
  if (Object.prototype.hasOwnProperty.call(attrs, "data-gallery-img")) return true;
  const own = `${attrs.class || ""} ${attrs.id || ""}`;
  if (/gallery|carousel|slider|lightbox|thumbnail/i.test(own)) return true;
  return item.ancestors.some((tag) => /(?:class|id|data-[a-z-]+)\s*=\s*["'][^"']*(?:gallery|carousel|slider|lightbox|thumbnail)/i.test(tag));
}

function tfHeroIndex(items, options = {}) {
  if (!items.length) return -1;
  const info = items.map((item) => {
    const attrs = item.attrs || {};
    const own = `${attrs.class || ""} ${attrs.id || ""} ${Object.prototype.hasOwnProperty.call(attrs, "data-hero") || Object.prototype.hasOwnProperty.call(attrs, "data-hero-img") ? " data-hero-img" : ""}`;
    const context = `${item.ancestors.join(" ")} ${own}`;
    const explicit = /hero|banner|masthead|cover|splash/i.test(context) || Object.prototype.hasOwnProperty.call(attrs, "data-hero") || Object.prototype.hasOwnProperty.call(attrs, "data-hero-img");
    const dims = tfDimensionsFor(item, options);
    const area = dims ? dims.width * dims.height : 0;
    let score = 0;
    if (Object.prototype.hasOwnProperty.call(attrs, "data-hero-img") || Object.prototype.hasOwnProperty.call(attrs, "data-hero")) score += 100;
    if (/hero|banner|masthead|cover|splash/i.test(own)) score += 50;
    if (/hero|banner|masthead|cover|splash/i.test(item.ancestors.join(" "))) score += 20;
    if (String(attrs.fetchpriority || "").toLowerCase() === "high") score += 8;
    if (String(attrs.loading || "").toLowerCase() === "eager") score += 2;
    if (item.inMain) score += 3;
    const galleryish = tfGalleryish(item);
    const svgish = tfIsSvgItem(item);
    const logoish = ((!options.ignoreLogo && tfIsLogoish(item)) || svgish) && !galleryish;
    return { item, attrs, explicit, logoish, galleryish, svgish, photo: !logoish && !svgish, dims, area, score };
  });
  const explicit = info.filter((entry) => entry.explicit && entry.photo);
  if (explicit.length) {
    return explicit
      .sort((a, b) => (b.score - a.score) || (b.area - a.area) || (a.item.order - b.item.order))[0].item.order;
  }
  const source = String(options.sourceHtml || "");
  const textBefore = (item) => {
    if (!source) return 0;
    return source.slice(0, item.start)
      .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim().length;
  };
  const content = info.filter((entry) => entry.photo && !entry.galleryish);
  if (!content.length) return -1;
  const firstScreen = content.filter((entry) => textBefore(entry.item) <= 500);
  const poolBase = firstScreen.length ? firstScreen : content;
  const large = poolBase.filter((entry) => !entry.dims || entry.dims.width >= 400 || entry.dims.height >= 300 || entry.area >= 180000);
  const pool = large.length ? large : poolBase;
  return pool.sort((a, b) => a.item.order - b.item.order)[0].item.order;
}

function tfHasResponsiveImageCss(html) {
  const source = String(html ?? "");
  const css = [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]).join("\n");
  if (!css) return false;
  for (const rule of tplRules(css)) {
    if (!/\bimg\b/i.test(rule.selector)) continue;
    const map = tplDecls(rule.body);
    const maxWidth = String(map.get("max-width") || "").replace(/\s+/g, "");
    const height = String(map.get("height") || "").replace(/\s+/g, "");
    if (maxWidth === "100%" && height === "auto") return true;
  }
  return /img[^{}]*\{[^{}]*(?:max-width\s*:\s*100%[^{}]*height\s*:\s*auto|height\s*:\s*auto[^{}]*max-width\s*:\s*100%)/i.test(css);
}

function tfSetAttr(tag, name, value) {
  const clean = String(value).replace(/"/g, "&quot;");
  const withValue = new RegExp(`(\\s+${name}\\s*=\\s*)(?:"[^"]*"|'[^']*'|[^\\s"'=<>\`]+)`, "i");
  if (withValue.test(tag)) return tag.replace(withValue, (whole, lead) => `${lead}"${clean}"`);
  const bare = new RegExp(`\\s+${name}(?=\\s|/?>|$)`, "i");
  if (bare.test(tag)) return tag.replace(bare, ` ${name}="${clean}"`);
  return tag.replace(/\s*(\/?)>\s*$/, (whole, slash) => ` ${name}="${clean}"${slash ? " />" : ">"}`);
}

function tfRemoveAttr(tag, name) {
  const re = new RegExp(`\\s+${name}(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s"'=<>\`]+))?(?=\\s|/?>|$)`, "i");
  return tag.replace(re, "");
}

/**
 * Normalize customer images on a page: add real width and height, async
 * decoding everywhere, one eager high-priority photo hero, and lazy loading
 * only below the first screen. SVG logos, icons and tags that already carry
 * explicit width and height stay untouched. Never adds srcset or variant URLs.
 */
function tfExplicitImageHero(items) {
  return items.some((item) => {
    const attrs = item.attrs || {};
    if (Object.prototype.hasOwnProperty.call(attrs, "data-hero") || Object.prototype.hasOwnProperty.call(attrs, "data-hero-img")) return true;
    if (/hero|banner|masthead|cover|splash/i.test(`${attrs.class || ""} ${attrs.id || ""}`)) return true;
    return item.ancestors.some((tag) => /(?:class|id)\s*=\s*["'][^"']*(?:hero|banner|masthead|cover|splash)/i.test(tag));
  });
}

function tfImageReport() {
  return {
    total: 0,
    fixed: 0,
    skipped: 0,
    skippedReasons: {},
    unreadable: 0,
    unreadableImages: [],
    dimensionsAdded: 0,
    loadingLazy: 0,
    highPriority: 0,
    cssBackgroundHero: false,
    hero: { type: "none", src: "" },
  };
}

function tfNormalizeImages(html, options = {}) {
  const source = String(html ?? "");
  const report = tfImageReport();
  const items = tfImageItems(source);
  report.total = items.length;
  const cssBackgroundHero = tfHasHeroBackgroundCss(source) && !tfExplicitImageHero(items);
  report.cssBackgroundHero = cssBackgroundHero;
  if (cssBackgroundHero) report.hero = { type: "css-background", src: "" };
  if (!items.length) return { html: source, report };
  let heroOrder = Number.isInteger(options.heroIndex) ? options.heroIndex : tfHeroIndex(items, { ...options, sourceHtml: source });
  if (options.heroIndex === undefined && cssBackgroundHero) heroOrder = -1;
  if (heroOrder >= 0 && items[heroOrder]) report.hero = { type: "img", src: String(items[heroOrder].attrs?.src || "") };
  const skipSized = options.skipSized !== false;
  let out = source;
  for (let index = items.length - 1; index >= 0; index -= 1) {
    const item = items[index];
    const attrs = item.attrs || {};
    const isHero = item.order === heroOrder;
    let skipReason = "";
    if (tfIsSvgItem(item)) skipReason = "svg";
    else if (!options.ignoreLogo && tfIsLogoish(item)) skipReason = "logo-or-icon";
    const width = tfPositiveNumber(attrs.width);
    const height = tfPositiveNumber(attrs.height);
    if (!skipReason && skipSized && width && height) skipReason = "already-sized";
    if (skipReason) {
      report.skipped += 1;
      report.skippedReasons[skipReason] = (report.skippedReasons[skipReason] || 0) + 1;
      continue;
    }
    let tag = item.tag;
    let dims = width && height ? { width, height } : tfDimensionsFor(item, options);
    if (!dims?.width || !dims?.height) {
      report.unreadable += 1;
      report.unreadableImages.push(String(attrs.src || ""));
      dims = null;
    }
    if (dims) {
      if (!width) {
        tag = tfSetAttr(tag, "width", String(dims.width));
        report.dimensionsAdded += 1;
      }
      if (!height) {
        tag = tfSetAttr(tag, "height", String(dims.height));
        report.dimensionsAdded += 1;
      }
    }
    if (isHero) {
      tag = tfSetAttr(tag, "loading", "eager");
      tag = tfSetAttr(tag, "fetchpriority", "high");
      tag = tfSetAttr(tag, "decoding", "async");
      report.highPriority += 1;
    } else {
      if (String(attrs.loading || "").trim().toLowerCase() !== "eager") {
        if (String(attrs.loading || "").trim().toLowerCase() !== "lazy") report.loadingLazy += 1;
        tag = tfSetAttr(tag, "loading", "lazy");
      }
      tag = tfSetAttr(tag, "decoding", "async");
      if (String(attrs.fetchpriority || "").trim().toLowerCase() === "high") tag = tfRemoveAttr(tag, "fetchpriority");
    }
    if (dims) report.fixed += 1;
    if (tag !== item.tag) out = out.slice(0, item.start) + tag + out.slice(item.end);
  }
  if (options.ensureCss !== false && !tfHasResponsiveImageCss(out)) {
    const rule = "img{max-width:100%;height:auto}";
    out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `<style>${rule}</style></head>`) : `${out}<style>${rule}</style>`;
  }
  return { html: out, report };
}

function imageLoadingReport(html, options = {}) {
  return tfNormalizeImages(html, { ...options, ensureCss: false }).report;
}

function normalizeImagesHtml(html, options = {}) {
  const result = tfNormalizeImages(html, options);
  if (options.report && typeof options.report === "object") Object.assign(options.report, result.report);
  return result.html;
}

/** Fetch dimensions for every img in one page using the build's fetch. */
async function fetchHtmlImageDimensions(html, base = "", options = {}) {
  const items = tfImageItems(html);
  const urls = items.map((item) => item.attrs?.src).filter((src) => src && !/^data:/i.test(src));
  return fetchImageDimensions(urls, { ...options, base: base || options.base || options.baseUrl || "" });
}

/** Async template fix: fetch image dimensions first, then fix as usual. */
async function fixTemplateHtmlAsync(html, options = {}) {
  const dims = options.dimensions || await fetchHtmlImageDimensions(html, options.baseUrl || options.base || options.url || "", options);
  return fixTemplateHtml(html, { ...options, dimensions: dims });
}

function tfHasHeroBackgroundCss(html) {
  const source = String(html ?? "");
  const css = [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]).join("\n");
  if (/(?:hero|banner|masthead|cover|splash)[^{}]*\{[^{}]*(?:background(?:-image)?\s*:[^{}]*url\s*\()/i.test(css)) return true;
  if (/class\s*=\s*["'][^"']*(?:hero|banner|masthead|cover|splash)[^"']*["'][^>]*style\s*=\s*["'][^"']*background[^"']*url\s*\(/i.test(source)) return true;
  if (/style\s*=\s*["'][^"']*background[^"']*url\s*\([^"']*["'][^>]*class\s*=\s*["'][^"']*(?:hero|banner|masthead|cover|splash)/i.test(source)) return true;
  return false;
}

function tfHeroCheck(html) {
  const items = tfImageItems(html);
  if (tfHasHeroBackgroundCss(html) && !tfExplicitImageHero(items)) {
    return {
      status: "cannot-tell",
      detail: "The hero may be a CSS background image. Image loading attributes cannot change it.",
    };
  }
  if (!items.length) return { status: "cannot-tell", detail: "No image was found to check." };
  const heroIndex = tfHeroIndex(items, { sourceHtml: html });
  if (heroIndex < 0) return { status: "cannot-tell", detail: "No content photo was found for the hero." };
  const hero = items.find((item) => item.order === heroIndex);
  if (!hero) return { status: "cannot-tell", detail: "No content photo was found for the hero." };
  const attrs = hero.attrs || {};
  const loading = String(attrs.loading || "").trim().toLowerCase();
  const priority = String(attrs.fetchpriority || "").trim().toLowerCase();
  const decoding = String(attrs.decoding || "").trim().toLowerCase();
  if (loading !== "eager" || priority !== "high" || decoding !== "async") {
    return {
      status: "fail",
      detail: loading === "lazy"
        ? "The hero image uses loading=\"lazy\". It should be eager and high priority."
        : "The hero image should use loading=\"eager\", fetchpriority=\"high\" and decoding=\"async\".",
    };
  }
  return { status: "pass", detail: "The hero image is eager, high priority and decoded async." };
}

function tfLabelText(html) {
  return String(html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function tfUnlabeledFields(html) {
  const source = String(html ?? "");
  const labelled = new Set();
  for (const match of source.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/gi)) {
    const open = match[0].match(/^<label\b[^>]*>/i)?.[0] || "";
    const attrs = tfAttrs(open);
    if (attrs.for) labelled.add(attrs.for);
    for (const field of match[1].matchAll(/<(?:input|select|textarea)\b[^>]*>/gi)) {
      const fieldAttrs = tfAttrs(field[0]);
      if (fieldAttrs.id) labelled.add(fieldAttrs.id);
    }
  }
  const out = [];
  for (const match of source.matchAll(/<(input|select|textarea)\b[^>]*>/gi)) {
    const tag = match[0];
    const attrs = tfAttrs(tag);
    const type = (attrs.type || (match[1].toLowerCase() === "input" ? "text" : match[1].toLowerCase())).toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(type)) continue;
    if (attrs["aria-label"] || attrs["aria-labelledby"] || attrs.title) continue;
    if (attrs.id && labelled.has(attrs.id)) continue;
    out.push({ tag: match[1].toLowerCase(), name: attrs.name || "", id: attrs.id || "", type, placeholder: attrs.placeholder || "" });
  }
  return out;
}

/**
 * A plain report of the cheap basics in one generated page. It says what was
 * checked, not that the page is certified. Layout at 320 px needs a browser,
 * so the phone row stays cannot-tell here and never changes any score.
 */
function generatedBasics(html, options = {}) {
  const source = String(html ?? "");
  const sourceHtml = options.sourceHtml === undefined ? null : String(options.sourceHtml);
  const ownerFixes = Array.isArray(options.ownerFixes) ? options.ownerFixes.slice(0, 8) : [];
  if (!source.trim()) {
    return { checked: false, certified: false, status: "cannot-tell", ownerFixes, checks: [] };
  }
  const heading = tfHeadings(source);
  const images = tfImages(source);
  const missingAlt = images.filter((image) => !image.hasAlt);
  const checks = [];

  checks.push({
    id: "h1",
    title: "Exactly one h1",
    status: heading.h1 === 1 ? "pass" : "fail",
    detail: heading.h1 === 1 ? "The page has one h1." : `The page has ${heading.h1} h1 headings.`,
  });
  checks.push({
    id: "heading-order",
    title: "Heading order with no skipped levels",
    status: heading.skipped === 0 ? "pass" : "fail",
    detail: heading.skipped === 0 ? "Every heading step goes up by one level at most." : `${heading.skipped} heading ${heading.skipped === 1 ? "jump skips" : "jumps skip"} a level.`,
  });
  checks.push({
    id: "image-alt",
    title: "Every image has an alt attribute",
    status: missingAlt.length === 0 ? "pass" : "fail",
    detail: missingAlt.length === 0 ? `${images.length} ${images.length === 1 ? "image has" : "images have"} an alt attribute. Empty alt stays empty.` : `${missingAlt.length} ${missingAlt.length === 1 ? "image has" : "images have"} no alt attribute.`,
  });

  const hero = tfHeroCheck(source);
  checks.push({ id: "hero-image", title: "Hero image loads first", status: hero.status, detail: hero.detail });

  if (sourceHtml === null) {
    checks.push({ id: "alt-preserved", title: "Original alt text kept exactly", status: "cannot-tell", detail: "The original page was not passed in, so this cannot be judged here." });
  } else {
    const original = tfImages(sourceHtml);
    const bySrc = new Map(original.map((image) => [image.src, image]));
    const changed = [];
    for (const image of images) {
      const before = bySrc.get(image.src);
      if (!before) continue;
      if (before.hasAlt !== image.hasAlt || before.alt !== image.alt) changed.push(image.src);
    }
    checks.push({
      id: "alt-preserved",
      title: "Original alt text kept exactly",
      status: changed.length === 0 ? "pass" : "fail",
      detail: changed.length === 0 ? "Images in the new page keep the customer's alt text, including empty alt." : `${changed.length} ${changed.length === 1 ? "image has" : "images have"} different alt text.`,
    });
  }

  const focus = /:focus-visible\b/.test(source);
  checks.push({
    id: "focus-visible",
    title: "A visible keyboard focus ring",
    status: focus ? "pass" : "fail",
    detail: focus ? "A :focus-visible rule is present." : "No :focus-visible rule was found.",
  });

  const unlabeled = tfUnlabeledFields(source);
  const labelList = unlabeled.map((field) => field.name || field.placeholder || field.type || "field");
  const fieldFixes = [...ownerFixes.map((item) => item.name || item.placeholder || item.type || "field")];
  for (const item of labelList) if (!fieldFixes.includes(item)) fieldFixes.push(item);
  checks.push({
    id: "form-labels",
    title: "Form fields have clear labels",
    status: fieldFixes.length === 0 ? "pass" : "fail",
    detail: fieldFixes.length === 0 ? "Every form field has a label or aria-label." : `${fieldFixes.length} ${fieldFixes.length === 1 ? "field needs" : "fields need"} a label from the owner: ${fieldFixes.join(", ")}.`,
  });
  checks.push({
    id: "phone-320",
    title: "No sideways scroll at 320 px",
    status: "cannot-tell",
    detail: "This needs a browser at 320 px. It is checked in the browser test matrix, not from HTML.",
  });

  return {
    checked: true,
    certified: false,
    status: checks.some((check) => check.status === "fail") ? "fail" : "pass",
    ownerFixes: fieldFixes.map((name) => ({ name })),
    checks,
  };
}

/** Fix the stylesheets and inline styles in one page. */
function fixTemplateHtml(html, options = {}) {
  const source = String(html ?? "");
  const changes = [];
  let out = source.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (whole, attrs, css) => {
    const fixed = fixTemplateCss(css, options);
    changes.push(...fixed.changes);
    return `<style${attrs}>${fixed.css}</style>`;
  });
  out = out.replace(/(\sstyle\s*=\s*")([^"]*)(")/gi, (whole, open, css, close) => {
    const fixed = fixTemplateCss(`x{${css}}`, options);
    const inner = fixed.css.slice(fixed.css.indexOf("{") + 1, fixed.css.lastIndexOf("}"));
    changes.push(...fixed.changes.map((change) => ({ ...change, what: `inline style, ${change.what.replace(/^[^:]+: /, "")}` })));
    return `${open}${inner.trim()}${close}`;
  });
  out = out.replace(/(\sstyle\s*=\s*')([^']*)(')/gi, (whole, open, css, close) => {
    const fixed = fixTemplateCss(`x{${css}}`, options);
    const inner = fixed.css.slice(fixed.css.indexOf("{") + 1, fixed.css.lastIndexOf("}"));
    changes.push(...fixed.changes.map((change) => ({ ...change, what: `inline style, ${change.what.replace(/^[^:]+: /, "")}` })));
    return `${open}${inner.trim()}${close}`;
  });
  const headed = normalizeImagesHtml(normalizeHeadingsHtml(out), { ...options, ensureCss: false });
  const changed = headed !== out || changes.length > 0;
  out = headed;
  const needsFocus = !/:focus-visible/.test(out);
  const needsImageCss = /<img\b/i.test(out) && !tfHasResponsiveImageCss(out);
  if (changed && (needsFocus || needsImageCss)) {
    const safe = needsFocus
      ? "img,svg,video{max-width:100%;height:auto}body{overflow-wrap:break-word}pre,code{max-width:100%;overflow-x:auto;white-space:pre-wrap}table{display:block;max-width:100%;overflow-x:auto}td,th{overflow-wrap:anywhere}:focus-visible{outline:3px solid #111;outline-offset:2px;box-shadow:0 0 0 5px #fff}"
      : "img{max-width:100%;height:auto}";
    const block = `<style>${safe}</style>`;
    out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `${block}</head>`) : `${block}${out}`;
  }
  return { html: out, changes };
}

/** The page's own body background, read from its CSS. Used for tplContrast. */
function pageBackground(html) {
  const source = String(html ?? "");
  const rules = tplRules([...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n"));
  for (const rule of rules) {
    if (!/(^|,)\s*(body|html)\s*(,|$)/i.test(rule.selector)) continue;
    const map = tplDecls(rule.body);
    const value = map.get("background-color") || map.get("background") || "";
    const hex = tplHex(value);
    if (hex) return hex.hex;
  }
  return "#ffffff";
}

// ---- shared/site-details.js ----
// Uplift — small, safe detail answer for the bot's ?details=1 request.
// Only the four named fields leave the server. Never put the brief, the legal
// details or a key in this object.

function wantsDetails(source) {
  let url = null;
  if (source && typeof source.url === "string") {
    try {
      url = new URL(source.url);
    } catch {
      return false;
    }
  } else if (source && typeof source.searchParams?.get === "function") {
    url = source;
  } else if (typeof source === "string") {
    try {
      url = new URL(source);
    } catch {
      return false;
    }
  }
  if (!url) return false;
  const value = url.searchParams.get("details");
  return value !== null && value !== "0" && value !== "false";
}

function rhythmPhrase(rhythm, language = "en") {
  const lang = String(language || "").toLowerCase().startsWith("de") ? "de" : "en";
  const report = rhythm && typeof rhythm === "object"
    ? (rhythm.report && typeof rhythm.report === "object" ? rhythm.report : rhythm)
    : null;
  if (!report) return "";
  const candidates = lang === "de"
    ? [report.de, report.plainDe, report.plain, report.en]
    : [report.en, report.plain, report.plainEn, report.de];
  for (const value of candidates) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function legalLinksInHtml(html) {
  const text = String(html || "");
  const link = (pattern) => new RegExp(`href\\s*=\\s*["'][^"']*(?:${pattern})[^"']*["']`, "i").test(text);
  return link("impressum\\.html|impressum|imprint\\.html|imprint")
    && link("datenschutz\\.html|datenschutz|privacy\\.html|privacy");
}

function hasLegalPages(source) {
  if (typeof source === "string") return legalLinksInHtml(source);
  if (!source || typeof source !== "object") return false;
  const has = (name) => typeof source[name] === "string" && source[name].trim().length > 0;
  return has("impressum.html") && has("datenschutz.html");
}

function thirdPartyReplaced(report) {
  const list = Array.isArray(report)
    ? report
    : Array.isArray(report?.actions)
      ? report.actions
      : Array.isArray(report?.findings)
        ? report.findings
        : [];
  return list.some((item) => item && (item.action === "replaced" || item.action === "removed"));
}

function siteDetails({ files = null, html = "", rhythm = null, language = "en", thirdParty = null, searchPack = false } = {}) {
  const legalPages = files && typeof files === "object" ? hasLegalPages(files) : hasLegalPages(html);
  return {
    rhythmPhrase: rhythmPhrase(rhythm, language),
    legalPages,
    searchPack: searchPack === true,
    thirdPartyReplaced: thirdPartyReplaced(thirdParty),
  };
}

// ---- shared/ai.js ----
// Uplift — the real AI upgrade. Two steps, one page:
//
//   1. READ: extract the customer's own facts from the page as it is today —
//      headings in order, body text, menus, hours, prices, phone, address,
//      mail, every image with its URL and size, and the logo. The original
//      HTML, CSS and inline styles stay in memory for the before view.
//   2. WRITE: a language model writes real HTML and CSS for the same page.
//      It may change structure, hierarchy, marketing wording, type, colour,
//      spacing, layout and motion. It may not change a fact, translate the
//      page or invent a business.
//
// A keep-check proves every fact is still on the new page. Missing facts get
// at most two repair calls. After that the safe template page is used and the
// result says plainly how many blocks could not be kept.
//
// This file is pure JS: no fetch, no Deno, no keys. The caller passes a model
// function, so the whole path is testable in Node.













const MAX_FACT_TEXT_CHARS = 120_000;
const MAX_FACT_IMAGES = 12;
const MAX_AI_PAGE_BYTES = 380_000;
const MAX_MODEL_REPAIRS = 2;
const AI_VERSION = UPLIFT_VERSION;

// Repeated calls for the same page in one isolate (steps, retries, style
// seeds) read the facts, page and before score once. Bounded, exact-match.
const PREP_CACHE_MAX = 6;
const PREP_CACHE_MAX_SOURCE = 400_000;
const preparedCache = new Map();

/** Clear the small isolate cache. Tests call this between unrelated pages. */
function clearUpgradeCache() {
  preparedCache.clear();
}

function sourceHash(value) {
  let a = 0x811c9dc5;
  let b = 0x9e3779b9;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    a = Math.imul(a ^ code, 0x01000193);
    b = Math.imul(b ^ (code + i), 0x85ebca6b);
  }
  return `${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
}

function prepareUpgradeSource(source, url, base) {
  const cacheable = source.length <= PREP_CACHE_MAX_SOURCE;
  const key = cacheable ? `${url}\u0000${base}\u0000${source.length}\u0000${sourceHash(source)}` : "";
  if (cacheable) {
    const hit = preparedCache.get(key);
    if (hit && hit.source === source) {
      preparedCache.delete(key);
      preparedCache.set(key, hit);
      return { value: hit.value, cached: true };
    }
  }
  const page = extractPage(source, url, base);
  const facts = extractFacts(source, url, base, page);
  const value = {
    facts,
    page,
    ownerBrand: extractBrand(source, page),
    beforeFeatures: facts.features || detectFeatures(source, base),
    before: analyzeHtml(source, { url: url || base, finalUrl: base }),
  };
  if (cacheable) {
    preparedCache.set(key, { source, value });
    while (preparedCache.size > PREP_CACHE_MAX) {
      const oldest = preparedCache.keys().next().value;
      if (oldest === undefined) break;
      preparedCache.delete(oldest);
    }
  }
  return { value, cached: false };
}

const STYLE_SEEDS = {
  brand: { name: "Brand", note: "The customer's own colours, cleaned up." },
  aurora: { name: "Aurora glass", note: "Deep teal, soft mint light, glass panels." },
  neon: { name: "Neon grid", note: "Near black, magenta and cyan, a thin grid." },
  space: { name: "Deep space", note: "Navy night, dusty blue light." },
  solar: { name: "Solar flare", note: "Dark amber, warm orange light." },
  chrome: { name: "Chrome", note: "Graphite and silver, high contrast." },
  hologram: { name: "Hologram", note: "Light violet, soft iridescent light." },
  liquidaurora: { name: "Liquid Aurora", note: "Black-teal, flowing mint light." },
  prism: { name: "Prism", note: "Dark plum, one rainbow edge." },
  neonliquid: { name: "Neon Liquid", note: "Black, acid lime and pink glow." },
  obsidian: { name: "Obsidian Gold", note: "Near black, warm gold, quiet luxury." },
  velvet: { name: "Velvet Noir", note: "Near black plum, warm apricot light, deep glass and soft serif type." },
  linen: { name: "Warm Linen", note: "Oat cream, toasted terracotta, soft paper glass and gentle serif type." },
};

const DAY_WORDS = {
  mo: ["mo", "montag", "monday", "mon"],
  di: ["di", "dienstag", "tuesday", "tue", "tues"],
  mi: ["mi", "mittwoch", "wednesday", "wed"],
  do: ["do", "donnerstag", "thursday", "thu", "thur", "thurs"],
  fr: ["fr", "freitag", "friday", "fri"],
  sa: ["sa", "samstag", "saturday", "sat"],
  so: ["so", "sonntag", "sunday", "sun"],
};

function aiClean(value) {
  return decodeEntities(String(value ?? ""))
    .replace(/[\u00a0\u202f\s]+/g, " ")
    .trim();
}

function compact(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/\beur\b/g, "€")
    .replace(/\bchf\b/g, "chf")
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[^\p{L}\p{N}€$£]/gu, "");
}

function digitsOf(value) {
  return String(value ?? "").replace(/\D+/g, "");
}

function numberWord(value) {
  const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
  const n = Math.max(0, Math.min(12, Math.round(Number(value) || 0)));
  return words[n];
}

function aiHost(value) {
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return String(value || "").replace(/^https?:\/\//i, "").split("/")[0] || "";
  }
}

function aiUrl(href, base) {
  const raw = String(href || "").trim();
  if (!raw) return "";
  const lower = raw.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("#")) return "";
  try {
    const url = new URL(raw, base || undefined);
    if (["http:", "https:", "mailto:", "tel:"].includes(url.protocol)) return url.toString();
  } catch {
    /* a relative link with no base cannot be kept */
  }
  return "";
}

function metaOf(html, key) {
  for (const match of String(html).matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = parseAttributes(match[0]);
    if ((attrs.name || attrs.property || "").toLowerCase() === key) return aiClean(attrs.content);
  }
  return "";
}

function aiPlainText(html) {
  return String(html ?? "")
    .replace(/<(script|style|noscript|template|svg|iframe|object|embed|canvas)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|section|article|li|h[1-6]|blockquote|td|th|tr|dt|dd|figcaption|header|footer|nav)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .split("\n")
    .map((line) => aiClean(line))
    .filter(Boolean)
    .join("\n");
}

function textLines(html) {
  const body = String(html ?? "").match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] || String(html ?? "");
  return aiPlainText(body)
    .split(/\n+/)
    .map((line) => aiClean(line))
    .filter((line) => line.length >= 2);
}

function timesIn(value) {
  const out = [];
  for (const match of String(value ?? "").matchAll(/\b(\d{1,2})[:.](\d{2})\b/g)) {
    out.push(`${Number(match[1])}:${match[2]}`);
  }
  for (const match of String(value ?? "").matchAll(/\b(\d{1,2})\s*[-–—]\s*(\d{1,2})\s*(?:uhr|h)\b/gi)) {
    out.push(`${Number(match[1])}:00`, `${Number(match[2])}:00`);
  }
  return out;
}

function isHoursLine(line) {
  if (line.length > 140) return false;
  const days = /\b(mo|di|mi|do|fr|sa|so|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\b/i.test(line);
  const times = timesIn(line).length > 0;
  if (days && times) return true;
  return times && /täglich|taeglich|daily|geöffnet|geoeffnet|opening hours|öffnungszeiten|hours/i.test(line);
}

function isPriceLine(line) {
  if (line.length > 140) return false;
  return /(?:€|eur\b|chf\b|\$|£)\s*\d|\d[\d.,]*\s*(?:€|eur\b|chf\b|\$|£)/i.test(line);
}

function isAddressLine(line) {
  if (line.length > 160) return false;
  if (/\b[\p{Lu}][\p{L}.\-']+(?:straße|strasse|str\.|weg|gasse|platz|allee|ring|ufer|hof)\s*\d+[a-z]?\b/iu.test(line)) return true;
  if (/\b\d{4,5}\s+[\p{Lu}][\p{L}.\-']+(?:\s+[\p{Lu}][\p{L}.\-']+)?/u.test(line) && !isPriceLine(line)) return true;
  return false;
}

function imageIsLogo(attrs, insideHeader) {
  const hay = `${attrs.class || ""} ${attrs.id || ""} ${attrs.alt || ""} ${attrs.src || ""} ${attrs.title || ""}`;
  if (/logo|logotype|wordmark|brand-?mark|marke|wappen/i.test(hay)) return true;
  return insideHeader && /logo|brand|mark/i.test(hay);
}

function aiSrcsetCandidates(value, base) {
  const out = [];
  for (const part of String(value || "").split(",")) {
    const bits = part.trim().split(/\s+/).filter(Boolean);
    if (!bits.length) continue;
    const src = aiUrl(bits[0], base);
    if (!src) continue;
    const descriptor = /^\d+(?:\.\d+)?[wx]$/i.test(bits[1] || "") ? bits[1] : "";
    out.push({ src, descriptor });
  }
  return out;
}

/**
 * Step one: read the page as it is today.
 * @returns {object} every fact, capped at 120 KB of text and 12 images.
 */
function extractFacts(html, url = "", finalUrl = "", knownPage = null) {
  const source = String(html ?? "");
  const base = finalUrl || url || "";
  const page = knownPage || extractPage(source, url, base);
  const lines = textLines(source);
  const fullText = lines.join("\n");
  const tooMuchText = fullText.length > MAX_FACT_TEXT_CHARS;
  const text = tooMuchText ? fullText.slice(0, MAX_FACT_TEXT_CHARS) : fullText;
  const keptLines = text.split("\n");

  const headings = [];
  const headingSeen = new Set();
  for (const match of source.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)) {
    const textValue = aiClean(stripTags(match[2]).replace(/<[^>]+>/g, " "));
    const key = textValue.toLowerCase();
    if (textValue.length < 2 || headingSeen.has(key)) continue;
    headingSeen.add(key);
    headings.push({ level: Number(match[1]), text: textValue });
  }

  const hours = [];
  const prices = [];
  const addresses = [];
  const paragraphs = [];
  const seenLine = new Set();
  for (const line of keptLines) {
    const key = line.toLowerCase();
    if (seenLine.has(key)) continue;
    seenLine.add(key);
    if (isHoursLine(line)) {
      if (hours.length < 24) hours.push(line);
    } else if (isPriceLine(line)) {
      if (prices.length < 40) prices.push(line);
    } else if (isAddressLine(line)) {
      if (addresses.length < 6) addresses.push(line);
    } else if (line.length >= 25 && !/^(skip|menu|home|start|login|logout|cookie)/i.test(line)) {
      if (paragraphs.length < 60) paragraphs.push(line.slice(0, 900));
    }
  }

  const phones = [];
  const phoneSeen = new Set();
  for (const match of source.matchAll(/href\s*=\s*["']tel:([^"']+)["']/gi)) {
    const value = aiClean(match[1]);
    const key = digitsOf(value);
    if (key.length < 6 || phoneSeen.has(key)) continue;
    phoneSeen.add(key);
    phones.push(value);
  }
  for (const line of keptLines) {
    for (const match of line.matchAll(/(?:\+|00)?\d[\d\s()./-]{5,}\d/g)) {
      const value = aiClean(match[0]);
      const key = digitsOf(value);
      if (key.length < 7 || key.length > 18 || phoneSeen.has(key)) continue;
      if (/^\d{4,5}\s/.test(line) && isAddressLine(line)) continue;
      phoneSeen.add(key);
      phones.push(value);
    }
  }

  const emails = [];
  const emailSeen = new Set();
  for (const match of source.matchAll(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi)) {
    const value = match[0].toLowerCase();
    if (emailSeen.has(value)) continue;
    emailSeen.add(value);
    emails.push(value);
  }

  const menu = [];
  const menuSeen = new Set();
  for (const scope of source.match(/<nav\b[\s\S]*?<\/nav>/gi) || []) {
    for (const match of scope.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)) {
      const label = aiClean(stripTags(match[1]).replace(/<[^>]+>/g, " "));
      if (label.length < 2 || label.length > 60 || menuSeen.has(label.toLowerCase())) continue;
      menuSeen.add(label.toLowerCase());
      menu.push(label);
      if (menu.length >= 16) break;
    }
    if (menu.length >= 16) break;
  }

  const images = [];
  const imageSeen = new Set();
  let imagesFound = 0;
  const headerHtml = source.match(/<header\b[\s\S]*?<\/header>/i)?.[0] || "";
  for (const match of source.matchAll(/<img\b[^>]*>/gi)) {
    const attrs = parseAttributes(match[0]);
    if (!attrs.src || String(attrs.src).toLowerCase().startsWith("data:")) continue;
    if (String(attrs.width) === "1" || String(attrs.height) === "1") continue;
    const src = aiUrl(attrs.src, base);
    if (!src || imageSeen.has(src)) continue;
    imageSeen.add(src);
    imagesFound += 1;
    if (images.length >= MAX_FACT_IMAGES) continue;
    const width = Math.round(Number(String(attrs.width || "").replace(/[^\d.]/g, "")) || 0);
    const height = Math.round(Number(String(attrs.height || "").replace(/[^\d.]/g, "")) || 0);
    images.push({
      src,
      alt: "alt" in attrs ? attrs.alt : "",
      hasAlt: "alt" in attrs,
      width,
      height,
      srcset: aiSrcsetCandidates(attrs.srcset, base),
      sizes: aiClean(attrs.sizes),
      className: aiClean(attrs.class),
      logo: imageIsLogo(attrs, headerHtml.includes(match[0])),
    });
  }

  let logo = images.find((image) => image.logo && image.width && image.height) || images.find((image) => image.logo) || null;
  if (!logo && headerHtml) {
    const first = images[0];
    if (first && headerHtml.includes(first.src.split("/").pop() || "")) logo = { ...first, logo: true };
  }
  if (logo) {
    const index = images.findIndex((image) => image.src === logo.src);
    if (index !== -1) images[index] = { ...images[index], logo: true };
  }

  const noteParts = [];
  if (tooMuchText) {
    noteParts.push(`This page has more than ${Math.round(MAX_FACT_TEXT_CHARS / 1000)} KB of text, so Uplift read the first part.`);
  }
  if (imagesFound > MAX_FACT_IMAGES) {
    noteParts.push(`This page has ${imagesFound} pictures, so Uplift kept the first ${MAX_FACT_IMAGES}.`);
  }

  const features = detectFeatures(source, base);
  const facts = {
    lang: page.lang,
    host: page.host || aiHost(base),
    title: page.title,
    description: page.description,
    siteName: page.siteName,
    headings,
    paragraphs,
    menu,
    hours,
    prices,
    addresses,
    phones: phones.slice(0, 4),
    emails: emails.slice(0, 4),
    images,
    imagesFound,
    logo,
    links: page.links,
    fields: page.fields,
    form: page.form,
    media: page.media || [],
    embeds: page.embeds || [],
    features,
    proof: page.proof || null,
    savedAnswers: page.savedAnswers || null,
    textChars: fullText.length,
    tooBig: tooMuchText || imagesFound > MAX_FACT_IMAGES,
    note: noteParts.join(" "),
  };

  const checks = [];
  headings.forEach((heading) => checks.push({ kind: "heading", value: heading.text, label: `heading "${heading.text}"` }));
  prices.forEach((price) => checks.push({ kind: "price", value: price, label: `price "${price}"` }));
  hours.forEach((hour) => checks.push({ kind: "hours", value: hour, label: `hours "${hour}"` }));
  phones.slice(0, 4).forEach((phone) => checks.push({ kind: "phone", value: phone, label: `phone "${phone}"` }));
  emails.slice(0, 4).forEach((email) => checks.push({ kind: "email", value: email, label: `mail "${email}"` }));
  addresses.slice(0, 6).forEach((address) => checks.push({ kind: "address", value: address, label: `address "${address}"` }));
  facts.checks = checks;
  return facts;
}

function matchHeading(item, pageCompact) {
  const key = compact(item.value);
  if (!key) return true;
  return pageCompact.includes(key);
}

function matchPrice(item, pageCompact, pageDigits) {
  const value = item.value;
  const digits = digitsOf(value).replace(/^0+/, "");
  if (digits && !pageDigits.includes(digits)) return false;
  const currency = /€|\$|£/.test(value) ? (value.match(/€|\$|£/g) || []).join("") : "";
  if (currency) {
    if (currency === "€" && !pageCompact.includes("€")) return false;
    if (currency === "$" && !pageCompact.includes("$")) return false;
    if (currency === "£" && !pageCompact.includes("£")) return false;
  }
  if (/chf|eur\b/i.test(value) && !/chf|€/.test(pageCompact)) return false;
  return true;
}

function matchHours(item, pageTextLower, pageTimes) {
  const times = timesIn(item.value);
  if (!times.length) return compact(pageTextLower).includes(compact(item.value));
  for (const time of times) {
    if (!pageTimes.has(time)) return false;
  }
  const lower = item.value.toLowerCase();
  for (const [key, words] of Object.entries(DAY_WORDS)) {
    const used = words.some((word) => new RegExp(`\\b${word}\\b`, "i").test(lower));
    if (!used) continue;
    const present = words.some((word) => new RegExp(`\\b${word}\\b`, "i").test(pageTextLower));
    if (!present) return false;
  }
  return true;
}

/** Step two, proof: every fact from step one must still be on the new page. */
function keepCheck(facts, html) {
  const source = String(html ?? "");
  const pageText = aiPlainText(source);
  const pageTextLower = pageText.toLowerCase();
  const pageCompact = compact(pageText);
  const pageDigits = digitsOf(pageText);
  const pageTimes = new Set(timesIn(pageText));
  const missing = [];
  let kept = 0;
  for (const item of facts.checks || []) {
    let ok = false;
    if (item.kind === "heading") ok = matchHeading(item, pageCompact);
    else if (item.kind === "price") ok = matchPrice(item, pageCompact, pageDigits);
    else if (item.kind === "hours") ok = matchHours(item, pageTextLower, pageTimes);
    else if (item.kind === "phone") {
      const digits = digitsOf(item.value);
      const tail = digits.slice(-7);
      ok = digits.length > 0 && (pageDigits.includes(digits) || (tail.length >= 7 && pageDigits.includes(tail)));
    } else if (item.kind === "email") ok = source.toLowerCase().includes(String(item.value).toLowerCase());
    else if (item.kind === "address") ok = pageCompact.includes(compact(item.value));
    if (ok) kept += 1;
    else missing.push(item);
  }
  let imagesKept = 0;
  const imageMissing = [];
  for (const image of facts.images || []) {
    if (source.includes(image.src)) imagesKept += 1;
    else imageMissing.push({ kind: "image", value: image.src, label: `picture "${image.src}"` });
  }
  const total = (facts.checks || []).length;
  return {
    total,
    kept,
    missing,
    imagesTotal: (facts.images || []).length,
    imagesKept,
    imagesMissing: imageMissing,
    keptText: `${kept} of ${total} kept`,
  };
}

function aiTitle(value, facts) {
  let title = aiClean(value);
  if (!title) title = aiClean(facts.title || facts.headings[0]?.text || facts.siteName || facts.host);
  if (!title) title = "Website";
  if (title.length < 15 && facts.siteName && !title.toLowerCase().includes(facts.siteName.toLowerCase())) title = `${title} — ${facts.siteName}`;
  if (title.length < 15 && facts.host) title = `${title} — ${facts.host}`;
  if (title.length < 15) title = `${title} — website`;
  if (title.length > 60) {
    const cut = title.slice(0, 60);
    const space = cut.lastIndexOf(" ");
    title = (space > 30 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—]+$/, "");
  }
  return title;
}

function aiDescription(value, facts) {
  let text = aiClean(value);
  if (!text) text = aiClean(facts.description || facts.paragraphs[0] || facts.headings[0]?.text || "");
  if (text.length < 50) text = aiClean(`${text} ${facts.siteName || facts.host}.`);
  if (text.length < 50) text = aiClean(`${text} Information, opening hours and contact for ${facts.siteName || facts.host}.`);
  if (text.length > 160) {
    const cut = text.slice(0, 157);
    const space = cut.lastIndexOf(" ");
    text = `${(space > 90 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—]+$/, "")}…`;
  }
  return text;
}

function factImageFor(src, facts) {
  const image = (facts.images || []).find((item) => item.src === src);
  if (image) return image;
  if (facts.logo && facts.logo.src === src) return facts.logo;
  return null;
}

function stripDangerous(html) {
  return String(html ?? "")
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, "")
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, "")
    .replace(/<(object|embed|applet|frame|frameset)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|iframe|object|embed|applet|base)\b[^>]*>/gi, "")
    .replace(/<link\b[^>]*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/((?:href|src|action)\s*=\s*)(["'])\s*javascript:[^"']*\2/gi, '$1"#"')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh[^>]*>/gi, "");
}

function stripExternalCss(css, facts) {
  const allowed = new Set((facts.images || []).map((image) => image.src));
  if (facts.logo) allowed.add(facts.logo.src);
  return String(css ?? "")
    .replace(/@import[^;]+;/gi, "")
    .replace(/url\(\s*(["']?)(https?:\/\/[^)"']+)\1\s*\)/gi, (match, _quote, src) => (allowed.has(src) ? match : "none"))
    .replace(/(^|[;{\s])(?:min-)?width\s*:\s*(\d{3,})px/gi, (match, lead, size) => (Number(size) > 360 ? `${lead}max-width:100%` : match));
}

const SAFETY_CSS = "*,*::before,*::after{box-sizing:border-box}html,body{max-width:100%;overflow-x:clip}img,svg,video,iframe,canvas{max-width:100%;height:auto}h1,h2,h3,h4,h5,h6,p,li,a,blockquote,figcaption,label,summary,dd,dt,td,th{overflow-wrap:anywhere}pre,code{max-width:100%;overflow-x:auto;white-space:pre-wrap}table{display:block;width:100%;max-width:100%;overflow-x:auto;border-collapse:collapse}td,th{overflow-wrap:anywhere}input,select,textarea,button{max-width:100%}main,section,article,header,footer,nav,form,div{min-width:0}:focus-visible{outline:3px solid #111;outline-offset:2px;box-shadow:0 0 0 5px #fff}";

function rebuildImageTag(tag, facts) {
  const attrs = parseAttributes(tag);
  const src = String(attrs.src || "").trim();
  const image = factImageFor(src, facts);
  if (!image) return "";
  const isLogo = Boolean(image.logo);
  // Keep the customer's alt exactly. Never take an invented one from the model.
  const alt = typeof image.alt === "string" ? image.alt : "";
  const style = String(attrs.style || "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part && !/^(object-fit|width|height|max-width|max-height|aspect-ratio)\s*:/i.test(part))
    .join(";");
  const parts = [`<img src="${escapeHtml(image.src)}"`];
  if (attrs.class) parts.push(` class="${escapeHtml(attrs.class)}"`);
  if (attrs.id) parts.push(` id="${escapeHtml(attrs.id)}"`);
  parts.push(` alt="${escapeHtml(alt)}"`);
  if (image.width) parts.push(` width="${image.width}"`);
  if (image.height) parts.push(` height="${image.height}"`);
  const srcset = (Array.isArray(image.srcset) ? image.srcset : [])
    .filter((part) => part && part.src)
    .map((part) => `${part.src}${part.descriptor ? ` ${part.descriptor}` : ""}`);
  if (srcset.length) {
    parts.push(` srcset="${escapeHtml(srcset.join(", "))}"`);
    if (image.sizes) parts.push(` sizes="${escapeHtml(image.sizes)}"`);
  }
  if (attrs.loading) parts.push(` loading="${escapeHtml(attrs.loading)}"`);
  if (attrs.fetchpriority) parts.push(` fetchpriority="${escapeHtml(attrs.fetchpriority)}"`);
  if (isLogo) parts.push(" data-logo");
  if (style) parts.push(` style="${escapeHtml(style)}"`);
  parts.push(' decoding="async">');
  return parts.join("");
}

function fixHeadings(html) {
  return normalizeHeadingsHtml(html);
}

function fixLabels(html) {
  const labels = html.match(/<label\b[^>]*>[\s\S]*?<\/label>/gi) || [];
  return html.replace(/<(input|select|textarea)\b([^>]*)>/gi, (match, tag, attrsRaw) => {
    const attrs = parseAttributes(match);
    const type = (attrs.type || "text").toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(type)) return match;
    if (attrs["aria-label"] || attrs["aria-labelledby"] || attrs.title) return match;
    if (labels.some((label) => label.includes(match))) return match;
    if (attrs.id && new RegExp(`<label[^>]*\\bfor\\s*=\\s*["']${attrs.id}["']`, "i").test(html)) return match;
    // Only the field's own hint text can name it. Never invent a label.
    const hint = aiClean(attrs.placeholder || attrs["aria-placeholder"] || "");
    if (!hint) return match;
    return `<${tag}${attrsRaw} aria-label="${escapeHtml(hint)}">`;
  });
}

/** Turn the CSS fix list into plain change lines for the result page. */
function cssChangeLines(changes = []) {
  const seen = new Set();
  const lines = [];
  for (const change of changes) {
    const what = String(change.what || "").trim();
    if (!what || seen.has(what)) continue;
    seen.add(what);
    const why = change.status === "skipped" ? `Skipped: ${String(change.why || "").trim()}` : String(change.why || "").trim();
    lines.push({ id: `css-${change.id}`, what, why: why.endsWith(".") ? why : `${why}.` });
    if (lines.length >= 6) break;
  }
  return lines;
}

/**
 * Make a model page safe and complete without changing its design.
 * This is the part that must never fail, whatever the model sends.
 */
function sanitizeAiPage(raw, facts, options = {}) {
  const brand = options.brand || null;
  let html = String(raw ?? "")
    .replace(/```(?:html)?/gi, "")
    .replace(/```/g, "")
    .trim();
  const start = html.search(/<!doctype|<html/i);
  if (start > 0) html = html.slice(start);
  const end = html.toLowerCase().lastIndexOf("</html>");
  if (end !== -1) html = html.slice(0, end + 7);
  if (!html) return "";

  html = stripDangerous(html);

  // CSS: keep the model's own design, remove outside loads and unsafe widths.
  const styles = [];
  const cssChanges = options.cssChanges || null;
  const background = pageBackground(html);
  html = html.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (match, css) => {
    const fixed = fixTemplateCss(stripExternalCss(css, facts), { background });
    if (cssChanges) cssChanges.push(...fixed.changes);
    styles.push(fixed.css);
    return "";
  });
  html = html.replace(/\sstyle\s*=\s*"([^"]*)"/gi, (match, css) => ` style="${escapeHtml(stripExternalCss(css, facts))}"`);

  // Images: only the customer's own pictures, full frame, right size.
  html = html.replace(/<img\b[^>]*>/gi, (tag) => rebuildImageTag(tag, facts));

  // One document, one language, one head.
  const lang = /^[a-z]{2}(-[a-z]{2,8})?$/i.test(String(facts.lang || "")) ? facts.lang : "en";
  if (!/<html\b/i.test(html)) html = `<!doctype html><html lang="${escapeHtml(lang)}"><head></head><body>${html}</body></html>`;
  html = html.replace(/<html\b([^>]*)>/i, (match, attrs) => {
    const cleaned = String(attrs || "").replace(/\blang\s*=\s*("[^"]*"|'[^']*')/i, "");
    return `<html${cleaned} lang="${escapeHtml(lang)}">`;
  });
  if (!/<head\b/i.test(html)) html = html.replace(/<html([^>]*)>/i, `<html$1><head></head>`);
  if (!/<body\b/i.test(html)) html = html.replace(/<\/html>/i, "<body></body></html>");

  // Title and description, written from the customer's own words.
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = aiTitle(titleMatch ? aiClean(titleMatch[1]) : "", facts);
  if (titleMatch) html = html.replace(titleMatch[0], `<title>${escapeHtml(title)}</title>`);
  else html = html.replace(/<head([^>]*)>/i, `<head$1><title>${escapeHtml(title)}</title>`);

  const descriptionMatch = html.match(/<meta\b[^>]*name\s*=\s*["']description["'][^>]*>/i);
  const description = aiDescription(descriptionMatch ? parseAttributes(descriptionMatch[0]).content : "", facts);
  if (descriptionMatch) html = html.replace(descriptionMatch[0], `<meta name="description" content="${escapeHtml(description)}">`);
  else html = html.replace(/<head([^>]*)>/i, `<head$1><meta name="description" content="${escapeHtml(description)}">`);

  const visibleName = aiClean(
    facts.siteName
    || (facts.logo?.alt ? String(facts.logo.alt).replace(/\s+(?:logo|logotype)\s*$/i, "") : "")
    || facts.headings?.[0]?.text
    || "",
  ).slice(0, 80);
  const knownUrl = shareMetaUrl(options.canonicalUrl || options.canonical || options.siteUrl || options.publicUrl || "");
  html = shareMetaApply(html, { title, description, siteName: visibleName, url: knownUrl });

  if (!/<meta\b[^>]*charset/i.test(html)) html = html.replace(/<head([^>]*)>/i, `<head$1><meta charset="utf-8">`);
  if (!/<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(html)) {
    html = html.replace(/<head([^>]*)>/i, `<head$1><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`);
  }
  html = html.replace(/<head([^>]*)>/i, `<head$1><meta name="generator" content="Uplift ${escapeHtml(AI_VERSION)}">`);
  html = html.replace(/<head([^>]*)>/i, `<head$1><meta name="color-scheme" content="dark light">`);

  // Structure: one h1, headings in order, labels, and at least one link.
  html = fixHeadings(html);
  html = fixLabels(html);
  if (!/<a\b[^>]*\bhref\s*=/i.test(html) && facts.links && facts.links.length) {
    const links = facts.links.slice(0, 5).map((link) => `<li><a href="${escapeHtml(link.href)}">${escapeHtml(link.text)}</a></li>`).join("");
    html = html.replace(/<\/body>/i, `<nav aria-label="Links"><ul>${links}</ul></nav></body>`);
  }

  // Forms may only go where the original form went.
  html = html.replace(/<form\b[^>]*>/gi, (tag) => {
    const attrs = parseAttributes(tag);
    const action = facts.form?.action || "";
    const method = facts.form?.method === "post" ? "post" : "get";
    if (!action) return `<form${attrs.class ? ` class="${escapeHtml(attrs.class)}"` : ""} method="${method}">`;
    return `<form action="${escapeHtml(action)}" method="${method}"${attrs.class ? ` class="${escapeHtml(attrs.class)}"` : ""}>`;
  });

  // No invented sections: keep the customer's own words. The model only writes.
  const safeCss = [`${SAFETY_CSS}`, ...styles].join("\n");
  const cssBlock = `<style>${safeCss}</style>`;
  if (/<\/head>/i.test(html)) html = html.replace(/<\/head>/i, `${cssBlock}</head>`);
  else html = `${cssBlock}${html}`;

  // Images: hero eager and high priority, all others lazy with known sizes.
  html = normalizeImagesHtml(html, {
    baseUrl: options.baseUrl || options.base || "",
    dimensions: options.imageDimensions || null,
    ensureCss: false,
    skipSized: false,
    report: options.imageReport || null,
  });

  // Tidy the size without touching the words.
  html = html.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n");
  return html.trim();
}

/** True when the page could scroll sideways on a 390 px phone. */
function hasOverflowRisk(html) {
  const source = String(html ?? "");
  const styles = [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]);
  const inline = [...source.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)].map((match) => match[1]);
  const outsideMedia = styles.map((css) => {
    let depth = 0;
    let out = "";
    for (let index = 0; index < css.length; index += 1) {
      if (css.startsWith("@media", index)) {
        const open = css.indexOf("{", index);
        if (open === -1) break;
        depth += 1;
        index = open;
        out += " ";
        continue;
      }
      if (css[index] === "{" && depth > 0) depth += 1;
      else if (css[index] === "}" && depth > 0) depth -= 1;
      else if (depth === 0) out += css[index];
    }
    return out;
  });
  for (const css of [...outsideMedia, ...inline]) {
    for (const match of css.matchAll(/(?:^|[;{\s])width\s*:\s*(\d{3,})px/gi)) {
      if (Number(match[1]) > 360) return true;
    }
    for (const match of css.matchAll(/(?:^|[;{\s])min-width\s*:\s*(\d{3,})px/gi)) {
      if (Number(match[1]) > 300) return true;
    }
  }
  if (/<table\b/i.test(source) && !/<style[^>]*>[^<]*table\s*\{[^}]*max-width\s*:\s*100%/i.test(source)) return true;
  return false;
}

function factsForPrompt(facts) {
  return {
    language: facts.lang,
    title: facts.title,
    headings: facts.headings,
    paragraphs: facts.paragraphs,
    menu: facts.menu,
    hours: facts.hours,
    prices: facts.prices,
    phones: facts.phones,
    emails: facts.emails,
    addresses: facts.addresses,
    images: facts.images.map(({ src, alt, width, height }) => ({ src, alt, width, height })),
    logo: facts.logo ? { src: facts.logo.src, alt: facts.logo.alt, width: facts.logo.width, height: facts.logo.height } : null,
    links: facts.links.map(({ href, text }) => ({ href, text })),
    form: facts.form,
    fields: facts.fields.map((field) => ({ label: field.label, type: field.type })),
    features: (facts.features || []).map((feature) => feature.kind),
    proof: facts.proof || null,
    media: facts.media || [],
    embeds: facts.embeds || [],
  };
}

/** Stable cache prefix: system rules, style rules and the design system.
 * Keep this block byte-identical for every build; it is the cached input. */
const WRITE_STABLE_PROMPT = [
  MODEL_PROMPT_PREFIX,
  "",
  "You are a senior web designer who writes production HTML and CSS for small business pages.",
    "Rewrite the page described by FACTS as one complete, self-contained HTML document.",
    "",
    "HARD RULES — a violation makes the whole page unusable:",
    "1. Keep every fact exactly. Every heading text, every price, every opening-hours line, every phone number, every email address, every postal address and every image URL in FACTS must appear on the new page. Do not change a number, a name, a time or a link.",
    "2. Write in the page's own language. Never translate. You may rewrite marketing sentences, but keep the same meaning and do not add claims, offers, testimonials, awards or people who are not in FACTS.",
    "3. Use only the image URLs in FACTS. Show each picture in full frame: no cover-cropping, no stretching, no changing the aspect ratio. Give every img its width and height from FACTS when they are known. The logo keeps its own size. Keep each image's alt text exactly as FACTS gives it; alt=\"\" stays empty. Never invent alt text.",
    "4. No <script>, no <iframe>, no external CSS, no web fonts, no trackers. One inline <style> block. The page must work with JavaScript off.",
    "5. One <h1> with the strongest true headline. Then <h2> and <h3> in order, without skipping a level. Use real HTML5 landmarks: header, nav, main, section, footer. Give a form field a label only from its own text; never invent a label.",
    "6. Mobile first: the page must fit 390 px with no sideways scroll. Big type on the main action, generous spacing, readable contrast.",
    "7. Keep all real links from FACTS (menu, phone, mail, contact). Use tel: and mailto: links for phone and mail.",
    "8. Build a full page, never a quarter page: a hero that fills the first phone screen, at least six real sections, a questions section, a contact form and a footer. No empty column and no large blank area.",
    "9. Keep every working part in FEATURES: menu, tabs, gallery, play control, list, settings, form, filters, search and external links. If a part cannot be rebuilt, say so in a comment; never drop it silently.",
    "10. If FACTS are thin, write the missing parts from the business type and mark them as a starting point. Never invent a price, a time, an address, a person, a review or an award.",
    "11. Output raw HTML only. No markdown, no code fences, no explanation.",
    "12. When FACTS.phones has a number, put a tap-to-call tel: link with the number in the page header. Add a small sticky call button with a tel: link that shows only on phones (max-width: 640px), stays at the bottom, and is small enough not to cover content. Hide it on desktop and on print. When FACTS.phones is empty, add no call button and no tel: link.",
    "13. If FACTS.proof is present, show one proof line with its exact words and name next to the main call to action. Never invent a review, a rating or a count. If FACTS.proof is null, show no proof line.",
    "14. Add a short \"what happens next\" block with three plain steps from FACTS (for example call, quote, visit). Add no promise, price or time that is not in FACTS. Write the new text in the page language.",
    "",
    "DESIGN BRIEF — this must look like a designed business page, not a document:",
    "- Write a full design system in one inline <style>: :root colour, space and radius tokens; a fluid type scale with clamp(); a responsive grid; cards; a clear primary button; a footer.",
    "- Header: the brand name and a short nav built from FACTS, with a visible primary action (call, book, order or contact) from FACTS.",
    "- Hero: the real <h1> at clamp(2.6rem, 9vw, 5.4rem), one short true intro line, and the primary action. It must fill the first screen on a 390 px phone.",
    "- Sections: 3 to 6, each with a real heading from FACTS. Put prices, hours or a product list in cards, a grid or a real table when the facts group that way. Keep body text at 1rem to 1.125rem, line-height about 1.6.",
    "- Space: use a scale (8, 16, 24, 40, 72) and a content width of about 1100 px with 20 to 40 px side padding. Nothing may exceed 100% width.",
    "- Motion: at most one subtle CSS-only entrance or hover. Add a prefers-reduced-motion rule that turns it off. No JavaScript.",
    "- Write at least 2.5 KB of CSS. Use the customer's own colours and logo. Do not copy the Uplift site.",
    "",
    DESIGN_SYSTEM_PROMPT,
  ].join("\n");

/** The write prompt: stable rules first, then the per-visit facts last. */
function buildWritePrompt(facts, options = {}) {
  const style = STYLE_SEEDS[options.style] || STYLE_SEEDS.brand;
  const brand = options.brand || {};
  const identity = options.identity || null;
  const answers = normalizeAnswers(options.answers, facts);
  const featureList = (facts.features || []).map((feature) => feature.kind).join(", ") || "none";
  const palette = identity
    ? `background ${identity.bg}, text ${identity.ink}, accent ${identity.accent}, accent text ${identity.accentInk}, links ${identity.link}.`
    : `page background ${brand.bg || "customer colour"}, surface ${brand.surface || "customer colour"}, ink ${brand.ink || "near black"}, accent ${brand.accent || "customer accent"}, accent text ${brand.accentText || brand.accent || "accent"}.`;
  const type = identity
    ? `Body font ${identity.fonts.body.stack}. Heading font ${identity.fonts.heading.stack}.`
    : "";
  return [
    WRITE_STABLE_PROMPT,
    "",
    `Feature kinds in FACTS: ${featureList}.`,
    "",
    "THE OWNER'S ANSWERS — these win over the style seed:",
    `- Colours: ${answers.colours === "new" ? "use a new palette with one accent, not the old colours" : "keep the owner's own colours"}.`,
    `- Visuals: ${answers.visuals === "new" ? "do not use the old photos or logo; use CSS art and type instead" : "keep the owner's logo and photos"}.`,
    `- Tone: ${answers.tone}.`,
    `- Language: ${answers.lang}. Keep every fact exactly, even when the surrounding text is in this language.`,
    answers.brief ? `- The owner describes the page like this: "${answers.brief}"` : "- The owner gave no extra description.",
    "",
    "THE CUSTOMER'S OWN BRAND — this wins over the style seed:",
    `- Colours: ${palette}`,
    type ? `- Type: ${type} Use these family names and the fallback stack. Do not load any font from the internet.` : "",
    "- The logo is the customer's own file at its own size. Never redraw, crop or recolour it.",
    "- The style seed decides layout, spacing and the type scale only. It never replaces their colours or fonts.",
    "",
    `STYLE SEED: ${style.name}. ${palette}`,
    "Use this seed for layout, spacing and the type scale. Keep the customer's own colours, fonts and logo.",
    "",
    "FACTS (truth; change no value):",
    JSON.stringify(factsForPrompt(facts)),
  ].join("\n");
}

/** Compact repair context: design tokens, class names, existing headings and
 * only the markup near the insertion point. Never resend the whole page. */
function repairPageContext(pageHtml) {
  const source = String(pageHtml || "");
  const css = [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]).join("\n");
  const body = source.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] || source;
  const markup = body
    .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const headings = [...markup.matchAll(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/gi)]
    .map((match) => aiClean(stripTags(match[1])).slice(0, 90))
    .filter(Boolean)
    .slice(0, 24);
  const classNames = [
    ...markup.matchAll(/class\s*=\s*["']([^"']+)["']/gi),
  ].flatMap((match) => match[1].split(/\s+/)).filter(Boolean);
  for (const match of css.matchAll(/\.([a-zA-Z_][\w-]*)/g)) classNames.push(match[1]);
  const classes = [...new Set(classNames)].slice(0, 120);
  const tokens = (css.match(/:root\s*\{[^}]*\}/g) || []).join(" ").slice(0, 1200);
  const head = markup.slice(0, 600);
  const tail = markup.slice(-1200);
  return [
    tokens ? `Root tokens:\n${tokens}` : "",
    headings.length ? `Existing headings: ${headings.join(" | ")}` : "",
    classes.length ? `Existing classes: ${classes.join(", ")}` : "",
    markup ? `Markup start:\n${head}\nMarkup near the insertion point:\n${tail}` : "",
  ].filter(Boolean).join("\n");
}

/** Stable cache prefix for repair: rules and the JSON shape only. */
const REPAIR_STABLE_PROMPT = [
  MODEL_PROMPT_PREFIX,
  "",
  "You wrote an HTML page. It is missing facts from the original page. This is not allowed.",
  "Return ONLY a JSON object, no markdown, of this exact shape:",
  '{"html":"<section>...</section>"}',
  "The html value is one or more blocks that add the missing facts. Use the same language, the same CSS classes and the same visual style as the page below. Add only what is missing. Do not repeat facts that are already there. Do not add new facts.",
].join("\n");

/** The repair prompt: only the missing blocks, in the page's own design. */
function buildRepairPrompt(facts, missing, after, pageHtml, options = {}) {
  const list = missing.map((item) => " - " + item.label).join("\n");
  const findings = (after?.findings || []).map((finding) => ` - ${finding.title}`).join("\n");
  return [
    REPAIR_STABLE_PROMPT,
    "",
    `STYLE SEED: ${(STYLE_SEEDS[options.style] || STYLE_SEEDS.brand).name}.`,
    "",
    "Page style and relevant fragments (not the whole page):",
    repairPageContext(pageHtml),
    "",
    "Missing facts:",
    list || " - none",
    findings ? "Also fix these checks:\n" + findings : "",
  ].join("\n");
}

function extractJson(text) {
  const body = String(text || "").replace(/```(?:json)?/gi, "").trim();
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
}

function sanitizeFragment(raw, facts) {
  let fragment = stripDangerous(String(raw ?? "").replace(/```(?:html)?/gi, "").replace(/```/g, ""));
  const bodyMatch = fragment.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  if (bodyMatch) fragment = bodyMatch[1];
  fragment = fragment.replace(/<head\b[\s\S]*?<\/head>/gi, "");
  fragment = fragment.replace(/<html\b[^>]*>|<\/html>|<!doctype[^>]*>/gi, "");
  fragment = fragment.replace(/<img\b[^>]*>/gi, (tag) => rebuildImageTag(tag, facts));
  return fragment.trim();
}

/** Put the repair block into the page, before </main> or </body>. */
function applyRepair(pageHtml, raw, facts) {
  const parsed = extractJson(raw);
  const fragment = sanitizeFragment(parsed?.html || parsed?.fragment || "", facts);
  if (!fragment) return "";
  const page = String(pageHtml || "");
  if (/<\/main>/i.test(page)) return page.replace(/<\/main>/i, `${fragment}</main>`);
  if (/<\/body>/i.test(page)) return page.replace(/<\/body>/i, `${fragment}</body>`);
  return `${page}${fragment}`;
}

function countSections(html) {
  return (String(html).match(/<section\b/gi) || []).length || (String(html).match(/<h2\b/gi) || []).length;
}

/** The visible, plain list of what really changed. */
function buildAiChanges(facts, newHtml, before, after) {
  const changes = [];
  const source = String(newHtml);
  const beforeSections = Math.max(1, (facts.headings || []).filter((heading) => heading.level <= 2).length);
  const afterSections = countSections(source);
  const css = [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]).join(" ");
  const bigHeadline = /h1\s*\{[^}]*font-size\s*:\s*(?:clamp\([^)]*(?:[3-9](?:\.\d+)?rem|[4-9]\dpx)|[3-9](?:\.\d+)?rem|[5-9]\dpx)/i.test(css);
  if (bigHeadline) {
    changes.push({ id: "headline", what: "A bigger headline", why: "The first thing people see now says what you offer, in one look." });
  }
  if (afterSections !== beforeSections) {
    changes.push({
      id: "sections",
      what: `${numberWord(afterSections)} sections instead of ${numberWord(beforeSections)}`,
      why: "Fewer, clearer blocks are easier to scan on a phone.",
    });
  }
  const hoursInTable = facts.hours.length > 0 && /<(table|dl)\b/i.test(source) && timesIn(source).length > 0;
  if (hoursInTable) {
    changes.push({ id: "hours", what: "Your opening hours in a table", why: "People see the day and the time in one line, without reading a paragraph." });
  }
  if (facts.prices.length > 0 && /<(ul|ol|table)\b/i.test(source)) {
    changes.push({ id: "prices", what: "Your prices as a clear list", why: "Each price stands alone, so nobody has to hunt for it." });
  }
  if ((facts.phones.length || facts.emails.length) && /href\s*=\s*["'](?:tel|mailto):/i.test(source)) {
    changes.push({ id: "contact", what: "Phone and email as tap buttons", why: "On a phone, one tap starts the call or the mail." });
  }
  if (facts.images.length) {
    changes.push({ id: "images", what: `All ${facts.images.length} ${facts.images.length === 1 ? "picture" : "pictures"} kept in full frame`, why: "No face is cropped and no photo is stretched. The logo keeps its own size." });
  }
  changes.push({ id: "mobile", what: "One page that fits a phone", why: "No sideways scroll at 390 px, and the page works with JavaScript off." });
  changes.push({ id: "keptfacts", what: `Your words, ${facts.checks.length} facts and ${facts.images.length} pictures kept`, why: "Uplift changes the design. It never changes your prices, hours, names or contact details." });
  return changes.slice(0, 7);
}

function speedEstimate(bytes) {
  // Slow 3G, Lighthouse profile: 400 kbps down, 400 ms round trip.
  return 400 + Math.round((Number(bytes) || 0) / 50);
}

function qualityOf(html, after) {
  const bytes = new TextEncoder().encode(String(html)).length;
  const loadMs = speedEstimate(bytes);
  return {
    score: Number(after?.score) || 0,
    javascriptOff: !after?.metrics?.javaScriptRequired,
    fitsPhone: !hasOverflowRisk(html),
    bytes,
    loadMs,
    fast: loadMs <= 1200,
  };
}

function needsWork(check, after, html) {
  const bytes = new TextEncoder().encode(String(html)).length;
  return (
    (check.missing || []).length > 0 ||
    (check.imagesMissing || []).length > 0 ||
    Number(after?.score) < 100 ||
    hasOverflowRisk(html) ||
    bytes > MAX_AI_PAGE_BYTES
  );
}

function emptyCheck(facts) {
  return {
    total: (facts.checks || []).length,
    kept: 0,
    missing: (facts.checks || []).slice(),
    imagesTotal: (facts.images || []).length,
    imagesKept: 0,
    imagesMissing: (facts.images || []).map((image) => ({ kind: "image", value: image.src, label: image.src })),
    keptText: `0 of ${(facts.checks || []).length} kept`,
  };
}

/**
 * The whole upgrade: read, write, prove, repair, fall back.
 * @param {{html: string, url?: string, finalUrl?: string, style?: string,
 *   callModel?: (prompt: string, meta: {kind: string, attempt: number}) => Promise<string>,
 *   version?: string}} input
 */
function applyAiImageDimensions(facts, page, brand, dimensions, base = "") {
  if (!dimensions) return;
  const lookup = (src) => {
    const keys = [src];
    try { keys.push(new URL(src, base || undefined).href); } catch { /* relative source */ }
    for (const key of keys) {
      const value = dimensions instanceof Map ? (dimensions.has(key) ? dimensions.get(key) : null) : dimensions[key];
      if (value && typeof value === "object") {
        const width = Math.round(Number(value.width) || 0);
        const height = Math.round(Number(value.height) || 0);
        if (width > 0 && height > 0) return { width, height };
      }
    }
    return null;
  };
  const apply = (image) => {
    if (!image?.src || (image.width && image.height)) return;
    const dims = lookup(image.src);
    if (dims) { image.width = dims.width; image.height = dims.height; }
  };
  for (const image of facts?.images || []) apply(image);
  for (const image of page?.images || []) apply(image);
  apply(page?.ogImage);
  apply(facts?.logo);
  apply(brand?.logo);
}

async function upgradeWithAi({ html, url = "", finalUrl = "", style = "brand", callModel, version = AI_VERSION, answers = null, engineDetail = "", beforeAnalysis = null, onProgress = null, fetchImpl = (typeof fetch === "function" ? fetch : null), imageCache = null, imageTimeoutMs = undefined, imageBudgetMs = undefined }) {
  const source = String(html ?? "");
  const base = finalUrl || url || "";
  const started = Date.now();
  const progress = (stage, status = "start") => {
    try {
      onProgress?.({ stage, status });
    } catch {
      /* progress is cosmetic and must never stop a build */
    }
  };
  progress("prepare", "start");
  const prepared = prepareUpgradeSource(source, url, base);
  const { facts, page, ownerBrand, beforeFeatures } = prepared.value;
  const merged = normalizeAnswers({ ...(facts.savedAnswers || {}), ...(answers || {}) }, page);
  const brand = merged.colours === "new"
    ? { ...newBrand(page), logo: merged.visuals === "new" ? null : ownerBrand.logo }
    : { ...ownerBrand };
  const identity = extractIdentity(source, facts, base, brand);
  const imageCacheMap = imageCache instanceof Map ? imageCache : new Map();
  // Only fetch dimensions for pictures that do not already carry both numbers.
  // Known width and height never change, so skipping the fetch keeps output exact.
  const missingDimensions = [];
  const needDimensions = (image) => {
    if (image?.src && !(Number(image.width) > 0 && Number(image.height) > 0)) missingDimensions.push(image.src);
  };
  (facts.images || []).forEach(needDimensions);
  (page.images || []).forEach(needDimensions);
  needDimensions(page.logo);
  needDimensions(facts.logo);
  needDimensions(page.ogImage);
  needDimensions(brand.logo);
  const imageUrls = [...new Set(missingDimensions.map((src) => String(src).trim()).filter(Boolean))];
  const imageDimensionsTask = imageUrls.length && typeof fetchImpl === "function"
    ? fetchImageDimensions(imageUrls, {
        base,
        fetchImpl,
        cache: imageCacheMap,
        ...(imageTimeoutMs ? { timeoutMs: imageTimeoutMs } : {}),
        ...(imageBudgetMs ? { budgetMs: imageBudgetMs } : {}),
      }).catch(() => new Map())
    : Promise.resolve(new Map());
  let imageDimensions = null;
  const getImageDimensions = async () => {
    if (!imageDimensions) imageDimensions = await imageDimensionsTask;
    return imageDimensions;
  };
  const featureReport = (htmlValue) => {
    const after = detectFeatures(htmlValue, base);
    return { before: beforeFeatures, after, ...verifyFeatures(beforeFeatures, htmlValue) };
  };
  let aiSections = [];
  let sectionDrop = [];
  let modelError = "";
  let sectionsFailed = typeof callModel !== "function";
  // Sections and the page write do not depend on each other. Start both now;
  // the sections answer is only needed after the write and any repair.
  let sectionsTask = null;
  if (typeof callModel === "function") {
    sectionsTask = (async () => {
      let timer = 0;
      try {
        const answer = await Promise.race([
          callModel(buildSectionsPrompt(facts, { style, answers: merged }), { kind: "sections", attempt: 1 }),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error("sections timeout")), SECTION_TIMEOUT_MS);
          }),
        ]);
        const checked = validateSections(answer, { facts, lang: facts.lang });
        return { ok: true, sections: checked.sections, dropped: checked.dropped };
      } catch (error) {
        return { ok: false, error: String(error?.message || error).slice(0, 300) };
      } finally {
        clearTimeout(timer);
      }
    })();
  }
  let widgetKinds = [];
  const finish = (value) => {
    if (!value) return value;
    const withBrand = applyIdentity(value, identity);
    if (!widgetKinds.length) widgetKinds = pickWidgets(facts, withBrand).kinds;
    return addLife(addWidgets(withBrand, facts), identity);
  };
  const before = beforeAnalysis || prepared.value.before;
  let calls = 0;
  let repairs = 0;
  let pageHtml = "";
  const cssChanges = [];
  let check = emptyCheck(facts);
  let after = { score: 0, findings: [], metrics: {} };

  if (typeof callModel === "function") {
    try {
      calls += 1;
      progress("write", "start");
      const writeResult = Promise.resolve()
        .then(() => callModel(buildWritePrompt(facts, { style, brand, identity, answers: merged }), { kind: "write", attempt: 1 }))
        .then((value) => ({ ok: true, value }), (error) => ({ ok: false, error }));
      const [wrote, dims] = await Promise.all([writeResult, getImageDimensions()]);
      applyAiImageDimensions(facts, page, brand, dims, base);
      if (!wrote.ok) throw wrote.error;
      const written = wrote.value;
      pageHtml = finish(sanitizeAiPage(written, facts, { brand, cssChanges, imageDimensions: dims, baseUrl: base }));
      if (pageHtml) {
        check = keepCheck(facts, pageHtml);
        after = analyzeHtml(pageHtml, { url: url || base, finalUrl: base });
      } else {
        modelError = "model returned no usable HTML";
      }
      progress("write", "done");
    } catch (error) {
      pageHtml = "";
      modelError = String(error?.message || error).slice(0, 300);
      progress("write", "failed");
    }

    while (pageHtml && repairs < MAX_MODEL_REPAIRS && needsWork(check, after, pageHtml)) {
      repairs += 1;
      try {
        calls += 1;
        progress("repair", "start");
        const promptPage = pageHtml.replace(/<script\b[^>]*data-uplift-life[^>]*>[\s\S]*?<\/script>/gi, "");
        const dims = await getImageDimensions();
        const answer = await callModel(buildRepairPrompt(facts, check.missing, after, promptPage, { style }), {
          kind: "repair",
          attempt: repairs,
        });
        const repaired = finish(normalizeImagesHtml(applyRepair(pageHtml, answer, facts), { baseUrl: base, dimensions: dims, ensureCss: false, skipSized: false }));
        if (!repaired || repaired === pageHtml) break;
        const nextCheck = keepCheck(facts, repaired);
        const nextAfter = analyzeHtml(repaired, { url: url || base, finalUrl: base });
        // A repair may never lose a fact or a check point.
        if (nextCheck.kept < check.kept || nextAfter.score < after.score) break;
        pageHtml = repaired;
        check = nextCheck;
        after = nextAfter;
        progress("repair", "done");
      } catch (error) {
        modelError = String(error?.message || error).slice(0, 300);
        progress("repair", "failed");
        break;
      }
    }
  }

  if (sectionsTask) {
    const sectionsAnswer = await sectionsTask;
    if (sectionsAnswer.ok) {
      aiSections = sectionsAnswer.sections;
      sectionDrop = sectionsAnswer.dropped;
    } else {
      sectionsFailed = true;
      if (!modelError) modelError = sectionsAnswer.error;
    }
  }

  if (pageHtml && aiSections.length) {
    pageHtml = applySections(pageHtml, aiSections, facts);
    check = keepCheck(facts, pageHtml);
    after = analyzeHtml(pageHtml, { url: url || base, finalUrl: base });
  }
  if (pageHtml) {
    const dims = await getImageDimensions();
    applyAiImageDimensions(facts, page, brand, dims, base);
    const normalized = normalizeImagesHtml(pageHtml, { baseUrl: base, dimensions: dims, ensureCss: false, skipSized: false });
    if (normalized !== pageHtml) {
      pageHtml = normalized;
      check = keepCheck(facts, pageHtml);
      after = analyzeHtml(pageHtml, { url: url || base, finalUrl: base });
    }
  }
  const ok = Boolean(pageHtml) && !needsWork(check, after, pageHtml);
  progress("done", ok ? "done" : "fallback");
  const noteSections = sectionsNote(aiSections, sectionsFailed);
  if (ok) {
    const ownerFixes = (facts.fields || [])
      .filter((field) => field.needsLabel || !field.label)
      .map((field, index) => ({ index: index + 1, name: field.hint || field.name || field.placeholder || `field ${index + 1}`, type: field.type, placeholder: field.placeholder || "" }));
    const basics = generatedBasics(pageHtml, { sourceHtml: source, ownerFixes });
    return {
      mode: "ai",
      engine: "model",
      engineDetail: engineDetail || "Gemini",
      html: pageHtml,
      changes: [...sectionChanges(aiSections), ...cssChangeLines(cssChanges), ...buildAiChanges(facts, pageHtml, before, after)],
      kept: check,
      imagesKept: check.imagesKept,
      scoreBefore: before.score,
      scoreAfter: after.score,
      before,
      after,
      brand,
      identity: identityReport(identity),
      widgets: widgetKinds,
      facts,
      answers: merged,
      features: featureReport(pageHtml),
      sections: aiSections,
      sectionsDropped: sectionDrop,
      summary: buildUpgradeSummary({
        beforeHtml: source,
        afterHtml: pageHtml,
        factsKept: check.kept,
        factsTotal: check.total,
        picturesKept: check.imagesKept,
        picturesTotal: check.imagesTotal,
        sectionsAdded: aiSections.length,
        brandPaletteKept: merged.colours !== "new" && paletteKeptIn(brand, pageHtml),
      }),
      note: [noteSections, facts.note || ""].filter(Boolean).join(" "),
      caps: {
        textChars: facts.textChars,
        textLimit: MAX_FACT_TEXT_CHARS,
        images: facts.images.length,
        imageLimit: MAX_FACT_IMAGES,
        imagesFound: facts.imagesFound,
        tooBig: facts.tooBig,
      },
      quality: qualityOf(pageHtml, after),
      repairs,
      calls,
      modelError,
      ownerFixes,
      basics,
      generatedChecks: basics,
      accessibility: accessibilityReport(source, pageHtml),
      imageReport: imageLoadingReport(pageHtml, { baseUrl: base, dimensions: await getImageDimensions(), skipSized: false }),
      ms: Date.now() - started,
    };
  }

  // Fallback: the safe template page Uplift already ships. The original stays.
  const fallbackDims = await getImageDimensions();
  const report = buildUpgradeReport({ html: source, url, finalUrl: base, engine: "rules", version, answers: merged, imageDimensions: fallbackDims });
  if (aiSections.length) {
    report.html = normalizeImagesHtml(applySections(report.html, aiSections, facts), { baseUrl: base, dimensions: fallbackDims });
    report.after = analyzeHtml(report.html, { url: url || base, finalUrl: base });
    report.scoreAfter = report.after.score;
    report.basics = generatedBasics(report.html, { sourceHtml: source, ownerFixes: report.ownerFixes });
    report.generatedChecks = report.basics;
    report.accessibility = accessibilityReport(source, report.html);
  }
  const fallbackCheck = keepCheck(facts, report.html);
  const lost = (check.missing || []).length;
  return {
    mode: "rules",
    engine: "rules",
    engineDetail: "rules",
    html: report.html,
    changes: [...sectionChanges(aiSections), ...report.changes],
    kept: fallbackCheck,
    imagesKept: fallbackCheck.imagesKept,
    scoreBefore: report.scoreBefore,
    scoreAfter: report.scoreAfter,
    before: report.before,
    after: report.after,
    brand: report.brand,
    identity: identityReport(identity),
    widgets: widgetKinds,
    facts,
    answers: merged,
    features: featureReport(report.html),
    sections: aiSections,
    sectionsDropped: sectionDrop,
    summary: buildUpgradeSummary({
      beforeHtml: source,
      afterHtml: report.html,
      factsKept: fallbackCheck.kept,
      factsTotal: fallbackCheck.total,
      picturesKept: fallbackCheck.imagesKept,
      picturesTotal: fallbackCheck.imagesTotal,
      sectionsAdded: aiSections.length,
      brandPaletteKept: merged.colours !== "new" && paletteKeptIn(report.brand, report.html),
    }),
    note: [
      noteSections,
      lost ? `${numberWord(lost)} ${lost === 1 ? "block" : "blocks"} could not be kept, so this version keeps your page as it is there.` : "",
      facts.note || "",
    ].filter(Boolean).join(" "),
    caps: {
      textChars: facts.textChars,
      textLimit: MAX_FACT_TEXT_CHARS,
      images: facts.images.length,
      imageLimit: MAX_FACT_IMAGES,
      imagesFound: facts.imagesFound,
      tooBig: facts.tooBig,
    },
    quality: qualityOf(report.html, report.after),
    repairs,
    calls,
    modelError,
    ownerFixes: report.ownerFixes || [],
    basics: report.basics,
    generatedChecks: report.basics,
    accessibility: report.accessibility || accessibilityReport(source, report.html),
    imageReport: report.imageReport || {},
    ms: Date.now() - started,
  };
}

// ---- handler ----
// Uplift — upl-upgrade handler. This part is appended to the shared rules by
// scripts/bundle-functions.mjs. Do not import the shared files here.
//
// Input:  { "url": "your-shop.de", "style": "brand" }
//         or { "url": "...", "html": "<html>..." }
// Output: one real page written by the model, the facts it kept, the real
//         scores before and after, and a plain note when something was capped.
//
// Piece 17: the model writes the HTML and CSS. shared/ai.js reads the facts,
// proves each one is still on the page, repairs up to two missing blocks and
// falls back to the safe template page when a fact cannot be kept. The model
// never sees a key in the browser; the key lives only in this function.


const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 24;
const TOTAL_BUDGET_MS = 140_000;
const VERSION = "1.38.0";
const STYLES = [
  "brand", "aurora", "neon", "space", "solar", "chrome", "hologram",
  "liquidaurora", "prism", "neonliquid", "obsidian", "velvet", "linen",
];

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization, apikey, x-client-info",
  "access-control-max-age": "86400",
};

type Cached = { expires: number; body: string };

const cache = new Map<string, Cached>();

function json(payload: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...CORS,
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extra,
    },
  });
}

function failure(status: number, code: string, message: string) {
  return json({ ok: false, error: { code, message } }, status);
}

function pruneCache(now: number) {
  for (const [key, entry] of cache) {
    if (entry.expires <= now) cache.delete(key);
  }
  while (cache.size > CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

function secret(name: string) {
  try {
    return (globalThis as unknown as { Deno?: { env: { get: (key: string) => string | undefined } } }).Deno?.env?.get(name) || "";
  } catch {
    return "";
  }
}

/** Never write a key, a page body or a whole prompt to the function log. */
function redactLogText(value: unknown): string {
  let text = String((value as { message?: unknown })?.message ?? value ?? "");
  for (const name of ["NVIDIA_API_KEY", "GEMINI_API_KEY", "OPENROUTER_API_KEY", "OPENAI_API_KEY", "SUPABASE_SERVICE_ROLE_KEY"]) {
    const key = secret(name);
    if (key) text = text.split(key).join("[redacted]");
  }
  text = text.replace(/\b(?:sk|AIza|nvapi-)[A-Za-z0-9_-]{8,}\b/g, "[redacted]");
  if (/<html\b|<!doctype\b/i.test(text)) return "[redacted prompt]";
  return text.length > 400 ? `${text.slice(0, 400)}…` : text;
}

/** One compact line for the existing function log: analyse, write and total ms. */
function logTimingReport(timing: { analyse: number; write: number; total: number }) {
  console.log("upl-upgrade timing ms", JSON.stringify({ analyse: timing.analyse, write: timing.write, total: timing.total }));
}

function modelKeyTag() {
  if (secret("NVIDIA_API_KEY")) return "nvidia";
  if (secret("GEMINI_API_KEY")) return "gemini";
  if (secret("OPENROUTER_API_KEY")) return "openrouter";
  if (secret("OPENAI_API_KEY")) return "openai";
  return "rules";
}

function geminiModels(): string[] {
  const listed = [
    secret("GEMINI_MODEL"),
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3.8-flash",
    "gemini-3.6-flash",
    "gemini-2.5-flash",
  ];
  return [...new Set(listed.filter(Boolean))];
}

function modelRank(name: string): number {
  const match = name.match(/(\d+(?:\.\d+)?)/);
  const version = match ? Number(match[1]) : 0;
  return version + (/lite|preview|exp/i.test(name) ? -0.1 : 0);
}

let discoveredModels: string[] = [];
let discoveryPromise: Promise<string[]> | null = null;

/** Ask Google which models this key may use, so a rename never breaks the page. */
async function discoverGeminiModels(key: string, signal: AbortSignal): Promise<string[]> {
  if (discoveredModels.length) return discoveredModels;
  if (!discoveryPromise) {
    discoveryPromise = (async () => {
      try {
        const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", {
          headers: { "x-goog-api-key": key },
          signal,
        });
        if (!response.ok) return [];
        const data = await response.json();
        discoveredModels = (data?.models || [])
          .filter((model: { supportedGenerationMethods?: string[] }) => (model.supportedGenerationMethods || []).includes("generateContent"))
          .map((model: { name?: string }) => String(model.name || "").replace(/^models\//, ""))
          .filter((name: string) => /flash/i.test(name) && !/image|tts|audio|embedding|veo|lite/i.test(name))
          .sort((a: string, b: string) => modelRank(b) - modelRank(a));
        return discoveredModels;
      } catch {
        return [];
      } finally {
        discoveryPromise = null;
      }
    })();
  }
  return discoveryPromise;
}

async function callGeminiModel(
  key: string,
  model: string,
  prompt: string,
  signal: AbortSignal,
  errors: string[],
): Promise<string> {
  const baseConfig: Record<string, unknown> = {
    temperature: 0.55,
    maxOutputTokens: 16384,
    responseMimeType: "text/plain",
  };
  // Gemini 3 thinks before it writes. Low thinking keeps the page fast.
  const variants = /^gemini-3/.test(model) ? [{ ...baseConfig, thinkingLevel: "low" }, baseConfig] : [baseConfig];
  for (const generationConfig of variants) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        signal,
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig,
        }),
      },
    );
    if (response.ok) {
      const data = await response.json();
      const parts = data?.candidates?.[0]?.content?.parts;
      const text = Array.isArray(parts) ? parts.map((part: { text?: string }) => part.text || "").join("") : "";
      if (text.trim()) return text;
      errors.push(`${model} empty (${data?.candidates?.[0]?.finishReason || "no reason"})`);
      return "";
    }
    const detail = (await response.text()).slice(0, 120).replace(/\s+/g, " ");
    errors.push(`${model} ${response.status} ${detail}`);
    if (response.status === 401 || response.status === 403) throw new Error(errors.join(" | "));
    if (response.status !== 400) return "";
  }
  return "";
}

async function callGemini(key: string, prompt: string, signal: AbortSignal): Promise<string> {
  const errors: string[] = [];
  const models = geminiModels();
  // Try the configured and known models first. Model discovery is only needed
  // when all of them fail, so the normal path saves one network round trip.
  for (const model of models) {
    const text = await callGeminiModel(key, model, prompt, signal, errors);
    if (text) return text;
  }
  const listed = await discoverGeminiModels(key, signal);
  for (const model of listed.filter((name) => !models.includes(name)).slice(0, 3)) {
    const text = await callGeminiModel(key, model, prompt, signal, errors);
    if (text) return text;
  }
  throw new Error(errors.slice(0, 4).join(" | ") || "gemini");
}

async function callOpenAi(key: string, prompt: string, signal: AbortSignal): Promise<string> {
  const model = secret("OPENAI_MODEL") || "gpt-4o-mini";
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal,
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify(chatBody(model, prompt)),
  });
  if (!response.ok) throw new Error(`openai ${response.status}`);
  const data = await response.json();
  return data?.choices?.[0]?.message?.content || "";
}

/** NVIDIA first: OpenAI-compatible chat completions, main model then fallback. */
async function callNvidia(key: string, prompt: string, signal: AbortSignal): Promise<string> {
  const errors: string[] = [];
  const models = [...new Set([secret("NVIDIA_MODEL") || NVIDIA_MODELS[0], NVIDIA_MODELS[1]].filter(Boolean))];
  for (const model of models) {
    const response = await fetch(`${NVIDIA_BASE}/chat/completions`, {
      method: "POST",
      signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify(chatBody(model, prompt)),
    });
    if (response.ok) {
      const data = await response.json();
      const text = data?.choices?.[0]?.message?.content || "";
      if (text.trim()) return text;
      errors.push(`${model} empty`);
      continue;
    }
    const detail = (await response.text()).slice(0, 120).replace(/\s+/g, " ");
    errors.push(`${model} ${response.status} ${detail}`);
    if (response.status === 401 || response.status === 403) throw new Error(errors.join(" | "));
  }
  throw new Error(errors.slice(0, 4).join(" | ") || "nvidia");
}

async function callOpenRouter(key: string, prompt: string, signal: AbortSignal): Promise<string> {
  const model = secret("OPENROUTER_MODEL") || "openrouter/auto";
  const response = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
    method: "POST",
    signal,
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify(chatBody(model, prompt)),
  });
  if (!response.ok) throw new Error(`openrouter ${response.status}`);
  const data = await response.json();
  return data?.choices?.[0]?.message?.content || "";
}

/** One model call, with its own 60 s limit and the whole-function budget. */
function makeCaller(deadline: number) {
  const plan = providerPlan({
    nvidia: secret("NVIDIA_API_KEY"),
    gemini: secret("GEMINI_API_KEY"),
    openrouter: secret("OPENROUTER_API_KEY"),
    openai: secret("OPENAI_API_KEY"),
    openrouterModel: secret("OPENROUTER_MODEL"),
    openaiModel: secret("OPENAI_MODEL"),
  });
  if (!plan.length) return null;
  const caller = Object.assign(async (prompt: string): Promise<string> => {
    const errors: string[] = [];
    for (const provider of plan) {
      const left = deadline - Date.now();
      if (left < 5_000) throw new Error("budget");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Math.min(MODEL_TIMEOUT_MS, left));
      try {
        let text = "";
        if (provider.id === "nvidia") text = await callNvidia(provider.key, prompt, controller.signal);
        else if (provider.id === "gemini") text = await callGemini(provider.key, prompt, controller.signal);
        else if (provider.id === "openrouter") text = await callOpenRouter(provider.key, prompt, controller.signal);
        else text = await callOpenAi(provider.key, prompt, controller.signal);
        if (text.trim()) {
          caller.engine = provider.label;
          return text;
        }
        errors.push(`${provider.id} empty`);
      } catch (error) {
        errors.push(`${provider.id}: ${(error as Error)?.message || error}`);
        console.warn("upl-upgrade model provider failed", provider.id, redactLogText(error));
      } finally {
        clearTimeout(timer);
      }
    }
    throw new Error(errors.slice(0, 4).join(" | ") || "model");
  }, { engine: "" });
  return caller;
}

type ProgressEvent = { stage: string; status: string };
type ProgressFn = (event: ProgressEvent) => void;

async function executeUpgrade(body: { url?: unknown; html?: unknown; style?: unknown; answers?: unknown }, onProgress: ProgressFn | null = null) {
  const functionStarted = Date.now();
  const send = (stage: string, status: string) => {
    try {
      onProgress?.({ stage, status });
    } catch {
      /* progress must never stop an upgrade */
    }
  };
  const rawUrl = typeof body?.url === "string" ? body.url.trim() : "";
  const givenHtml = typeof body?.html === "string" ? body.html : "";
  const styleRaw = typeof body?.style === "string" ? body.style.trim().toLowerCase() : "brand";
  const style = STYLES.includes(styleRaw) ? styleRaw : "brand";
  const answers = body?.answers && typeof body.answers === "object" ? body.answers : null;
  const answersTag = answers ? JSON.stringify(answers).slice(0, 300) : "";

  let target = "";
  if (rawUrl) {
    const checked = validateTargetUrl(rawUrl);
    if (!checked.ok) throw new HttpError(400, checked.code, checked.message);
    target = checked.url;
  } else if (!givenHtml || givenHtml.length < 200) {
    throw new HttpError(400, "NO_INPUT", "Send the address of a page, or the HTML of the page you just checked.");
  }
  if (givenHtml.length > MAX_HTML_BYTES) {
    throw new HttpError(413, "TOO_LARGE", "That page is larger than 2 MB of HTML, so Uplift stops before it gets slow.");
  }

  const cacheKey = target ? `${target}|${style}|${VERSION}|${modelKeyTag()}|${answersTag}` : "";
  const now = Date.now();
  if (cacheKey) {
    const cached = cache.get(cacheKey);
    if (cached && cached.expires > now) {
      const cachedMs = Date.now() - functionStarted;
      logTimingReport({ analyse: cachedMs, write: 0, total: cachedMs });
      send("done", "cached");
      return { payload: JSON.parse(cached.body), cacheHit: true };
    }
  }

  let html = givenHtml;
  let finalUrl = target;
  let bytes = givenHtml.length;
  if (!html) {
    send("read", "start");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const page = await fetchPage(target, controller.signal);
      html = page.html;
      finalUrl = page.finalUrl;
      bytes = page.bytes;
    } finally {
      clearTimeout(timer);
    }
    send("read", "done");
  }

  const base = finalUrl || target;
  if (!givenHtml) {
    send("styles", "start");
    html = await inlinePageStyles(html, base, fetch, { cache: true });
    send("styles", "done");
  }
  send("analyze", "start");
  const before = analyzeHtml(html, { url: target || base, finalUrl: base, bytes });
  send("analyze", "done");
  const analyseMs = Date.now() - functionStarted;
  const caller = makeCaller(now + TOTAL_BUDGET_MS);
  const writeStarted = Date.now();
  const result = await upgradeWithAi({
    html,
    url: target || base,
    finalUrl: base,
    style,
    version: VERSION,
    answers,
    callModel: caller,
    beforeAnalysis: before,
    onProgress: onProgress ? (event: ProgressEvent) => send(event.stage, event.status) : null,
  });
  const writeMs = Date.now() - writeStarted;
  if (caller?.engine) result.engineDetail = caller.engine;

  const payload = attachUpgradeImageLinks({
    ok: true,
    url: target || base,
    finalUrl: base,
    host: displayHost(base) || result.facts?.host || "",
    engine: result.engine,
    engineDetail: result.engineDetail,
    mode: result.mode,
    version: VERSION,
    style,
    checkedAt: new Date().toISOString(),
    cached: false,
    html: result.html,
    brand: result.brand,
    identity: result.identity,
    answers: result.answers || answers || null,
    features: result.features || null,
    widgets: result.widgets || [],
    sections: result.sections || [],
    sectionsDropped: result.sectionsDropped || [],
    summary: result.summary || null,
    beforeHtml: buildBeforePreview(html, base),
    changes: result.changes,
    scoreBefore: result.scoreBefore,
    scoreAfter: result.scoreAfter,
    accessibility: result.accessibility || null,
    kept: result.kept,
    keptText: result.kept?.keptText || "",
    imagesKept: result.imagesKept,
    imagesTotal: result.kept?.imagesTotal ?? 0,
    note: result.note || "",
    caps: result.caps,
    quality: result.quality,
    repairs: result.repairs,
    modelCalls: result.calls,
    modelError: result.modelError || "",
    takesMs: result.ms,
    before: { score: before.score, findings: before.findings.length, metrics: before.metrics },
    after: { score: result.after?.score ?? 0, findings: result.after?.findings?.length ?? 0, metrics: result.after?.metrics ?? {} },
    bytes: { before: bytes, after: new TextEncoder().encode(result.html).length },
  }, { url: base });

  if (cacheKey) {
    pruneCache(now);
    cache.set(cacheKey, { expires: now + CACHE_TTL_MS, body: JSON.stringify(payload) });
  }
  logTimingReport({ analyse: analyseMs, write: writeMs, total: Date.now() - functionStarted });
  send("done", "done");
  return { payload, cacheHit: false };
}

function upgradeDetails(payload: Record<string, any>) {
  const html = typeof payload?.html === "string" ? payload.html : "";
  const langMatch = /<html[^>]*\blang\s*=\s*["']?([a-z]{2})/i.exec(html);
  const language = langMatch?.[1] || "en";
  const marked = /data-third-party-replaced\s*=/i.test(html);
  const thirdParty = payload?.thirdParty || (marked ? [{ action: "replaced" }] : null);
  return siteDetails({
    html,
    rhythm: payload?.rhythm || null,
    language,
    thirdParty,
    searchPack: false,
  });
}

/** Stream progress as NDJSON lines, then the final payload. */
function streamUpgrade(body: { url?: unknown; html?: unknown; style?: unknown; answers?: unknown; __details?: unknown }) {
  const withDetails = body.__details === true;
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let open = true;
      const send = (event: Record<string, unknown>) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          open = false;
        }
      };
      send({ type: "progress", stage: "queued", status: "start" });
      try {
        const out = await executeUpgrade(body, (event) => send({ type: "progress", ...event }));
        const payload = withDetails ? { ...out.payload, details: upgradeDetails(out.payload) } : out.payload;
        send({ type: "done", payload });
      } catch (error) {
        if (error instanceof HttpError) {
          send({ type: "error", error: { code: error.code, message: error.message } });
        } else {
          console.error("upl-upgrade stream failed", redactLogText(error));
          send({ type: "error", error: { code: "INTERNAL", message: "Something broke on our side. Try again in a minute." } });
        }
      } finally {
        open = false;
        try {
          controller.close();
        } catch {
          /* the client may already be gone */
        }
      }
    },
  });
  return new Response(stream, {
    status: 200,
    headers: {
      ...CORS,
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store",
      "x-accel-buffering": "no",
    },
  });
}

async function handle(request: Request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }
  const url = new URL(request.url);
  const detailsWanted = wantsDetails(url);
  if (request.method === "GET" && url.searchParams.get("action") === "health") {
    return json({ ok: true, version: VERSION });
  }
  if (request.method !== "POST") {
    return failure(405, "METHOD", "Use POST with { \"url\": \"your-shop.de\" }.");
  }

  let body: { url?: unknown; html?: unknown; style?: unknown; answers?: unknown; stream?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    return failure(400, "BAD_BODY", "Send a JSON body like { \"url\": \"your-shop.de\" }.");
  }
  const wantsStream = body?.stream === true || (request.headers.get("accept") || "").includes("application/x-ndjson");
  if (wantsStream) {
    if (detailsWanted) body.__details = true;
    return streamUpgrade(body);
  }

  const out = await executeUpgrade(body, null);
  const payload = detailsWanted ? { ...out.payload, details: upgradeDetails(out.payload) } : out.payload;
  return json(payload, 200, { "x-uplift-cache": out.cacheHit ? "hit" : "miss" });
}

Deno.serve(async (request: Request) => {
  try {
    return await handle(request);
  } catch (error) {
    if (error instanceof HttpError) return failure(error.status, error.code, error.message);
    console.error("upl-upgrade failed", redactLogText(error));
    return failure(500, "INTERNAL", "Something broke on our side. Try again in a minute.");
  }
});
