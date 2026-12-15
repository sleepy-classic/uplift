// GENERATED FILE — do not edit by hand.
// Source: shared/urlguard.js + shared/audit.js + shared/fetchpage.js + shared/cssfetch.js + shared/features.js + supabase/functions/upl-analyze/handler.ts
// Rebuild with: npm run bundle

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

/**
 * Audit one HTML document.
 * @param {string} html
 * @param {{url?: string, finalUrl?: string, bytes?: number}} [options]
 */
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

  return {
    score,
    summary: summarize(score, findings, highCount),
    findings: findings.map(({ points, ...rest }) => rest),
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

// ---- shared/cssfetch.js ----
// Uplift — read the page's own stylesheets on the server.
//
// The result page cannot fetch a stylesheet from another domain, so the audit
// function does it: up to five same-origin <link rel="stylesheet"> files, each
// capped at 200 KB, with a total cap of 500 KB. Cross-origin files (a CDN, a
// font host) are never fetched. Anything skipped is named, with the reason.

const MAX_SHEETS = 5;
const MAX_SHEET_BYTES = 200 * 1024;
const MAX_CSS_TOTAL_BYTES = 500 * 1024;
const CSS_TIMEOUT_MS = 4_000;

const UA = "UpliftBot/1.1 (+https://uplift.site; one page, one audit)";

/** Every stylesheet address in the page's own HTML, in document order. */
function findStylesheets(html, baseUrl) {
  const out = [];
  const linkPattern = /<link\b[^>]*>/gi;
  for (const tag of String(html || "").match(linkPattern) || []) {
    const rel = /rel\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] || "";
    if (!/\bstylesheet\b/i.test(rel)) continue;
    const href = /href\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    if (!href) continue;
    let abs;
    try {
      abs = new URL(href, baseUrl);
    } catch {
      continue;
    }
    if (abs.protocol !== "http:" && abs.protocol !== "https:") continue;
    out.push(abs.toString());
  }
  return [...new Set(out)];
}

async function readCapped(response, cap) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.length;
    if (total > cap) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder("utf-8").decode(bytes);
}

/**
 * Fetch the page's same-origin stylesheets.
 * @returns {Promise<{sheets: {url: string, bytes: number, text: string}[], skipped: {url: string, reason: string}[], totalBytes: number}>}
 */
async function fetchStylesheets(html, baseUrl, signal, fetchImpl = fetch) {
  const origin = new URL(baseUrl).origin;
  const sheets = [];
  const skipped = [];
  let total = 0;
  let fetched = 0;

  for (const href of findStylesheets(html, baseUrl)) {
    const address = new URL(href);
    if (address.origin !== origin) {
      skipped.push({ url: href, reason: "cross-origin" });
      continue;
    }
    if (fetched >= MAX_SHEETS) {
      skipped.push({ url: href, reason: "over-count" });
      continue;
    }
    fetched += 1;
    try {
      const response = await fetchImpl(href, {
        signal,
        redirect: "follow",
        headers: { "user-agent": UA, accept: "text/css,*/*;q=0.1" },
      });
      if (!response.ok) {
        skipped.push({ url: href, reason: "failed" });
        continue;
      }
      const landed = response.url || href;
      if (new URL(landed).origin !== origin) {
        skipped.push({ url: href, reason: "cross-origin" });
        continue;
      }
      const type = (response.headers.get("content-type") || "").toLowerCase();
      if (type && !type.includes("text/css")) {
        skipped.push({ url: href, reason: "not-css" });
        continue;
      }
      const declared = Number(response.headers.get("content-length") || 0);
      if (declared > MAX_SHEET_BYTES) {
        skipped.push({ url: href, reason: "too-large" });
        continue;
      }
      const text = await readCapped(response, MAX_SHEET_BYTES);
      if (text === null) {
        skipped.push({ url: href, reason: "too-large" });
        continue;
      }
      const bytes = new TextEncoder().encode(text).length;
      if (total + bytes > MAX_CSS_TOTAL_BYTES) {
        skipped.push({ url: href, reason: "over-total" });
        continue;
      }
      total += bytes;
      sheets.push({ url: href, bytes, text });
    } catch {
      skipped.push({ url: href, reason: "failed" });
    }
  }

  return { sheets, skipped, totalBytes: total };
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

// ---- handler ----
// Uplift — upl-analyze handler. This part is appended to the shared rules by
// scripts/bundle-functions.mjs. Do not import the shared files here: the edge
// deploy ships one file.

const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_ENTRIES = 120;
// The result page reads the page's own HTML for the checks. A huge page must
// not make the answer unusable, so the answer keeps the first 400,000 chars.
const MAX_HTML_CHARS = 400_000;

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization, apikey, x-client-info",
  "access-control-max-age": "86400",
};

type Cached = { expires: number; body: string };

const cache = new Map<string, Cached>();

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...CORS,
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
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

async function handle(request: Request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (request.method !== "GET" && request.method !== "POST") {
    return failure(405, "METHOD", "Use GET or POST.");
  }

  let input = "";
  if (request.method === "GET") {
    input = new URL(request.url).searchParams.get("url") || "";
  } else {
    const contentType = request.headers.get("content-type") || "";
    try {
      if (contentType.includes("application/json")) {
        const body = await request.json();
        input = typeof body === "string" ? body : body?.url ?? "";
      } else {
        const body = await request.text();
        input = body.trim().startsWith("{") ? JSON.parse(body)?.url ?? "" : body;
      }
    } catch {
      return failure(400, "BAD_BODY", "Send a JSON body like { \"url\": \"your-shop.de\" }.");
    }
  }

  const checked = validateTargetUrl(input);
  if (!checked.ok) {
    return failure(400, checked.code, checked.message);
  }

  const now = Date.now();
  const cached = cache.get(checked.url);
  if (cached && cached.expires > now) {
    return new Response(cached.body, {
      status: 200,
      headers: { ...CORS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-uplift-cache": "hit" },
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  let page: { html: string; bytes: number; finalUrl: string; status: number };
  try {
    page = await fetchPage(checked.url, controller.signal);
  } finally {
    clearTimeout(timer);
  }

  // Read the page's own stylesheets on the server: the browser cannot open a
  // stylesheet on another domain, and most pages keep their CSS in a file.
  const cssController = new AbortController();
  const cssTimer = setTimeout(() => cssController.abort(), CSS_TIMEOUT_MS);
  let styles: { sheets: { url: string; bytes: number; text: string }[]; skipped: { url: string; reason: string }[]; totalBytes: number };
  try {
    styles = await fetchStylesheets(page.html, page.finalUrl, cssController.signal);
  } catch {
    styles = { sheets: [], skipped: [], totalBytes: 0 };
  } finally {
    clearTimeout(cssTimer);
  }

  const report = analyzeHtml(page.html, { url: checked.url, finalUrl: page.finalUrl, bytes: page.bytes });
  // The same string the audit used, never fetched again. Cut at the cap.
  const htmlTruncated = page.html.length > MAX_HTML_CHARS;
  const html = htmlTruncated ? page.html.slice(0, MAX_HTML_CHARS) : page.html;
  const payload = {
    ok: true,
    url: checked.url,
    finalUrl: page.finalUrl,
    host: displayHost(page.finalUrl),
    checkedAt: new Date().toISOString(),
    cached: false,
    features: detectFeatures(page.html, page.finalUrl),
    styles,
    html,
    htmlTruncated,
    ...report,
  };

  pruneCache(now);
  cache.set(checked.url, { expires: now + CACHE_TTL_MS, body: JSON.stringify(payload) });

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { ...CORS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-uplift-cache": "miss" },
  });
}

Deno.serve(async (request: Request) => {
  try {
    return await handle(request);
  } catch (error) {
    if (error instanceof HttpError) return failure(error.status, error.code, error.message);
    console.error("upl-analyze failed", error);
    return failure(500, "INTERNAL", "Something broke on our side. Try again in a minute.");
  }
});
