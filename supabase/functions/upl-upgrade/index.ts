// GENERATED FILE — do not edit by hand.
// Source: shared/urlguard.js + shared/audit.js + shared/fetchpage.js + shared/upgrade.js + supabase/functions/upl-upgrade/handler.ts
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
    const provided = "alt" in attrs;
    images.push({ src, alt: provided ? cleanText(attrs.alt) : "", name, hasAlt: provided });
    if (images.length >= MAX_IMAGES) break;
  }

  if (!images.length) {
    const ogImage = readMeta(head, "og:image");
    const src = ogImage ? absoluteUrl(ogImage, base) : "";
    if (src) {
      images.push({ src, alt: "", name: humanize(src.split("/").pop() || ""), hasAlt: false });
    }
  }

  const labelsById = new Map();
  for (const match of cleaned.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/gi)) {
    const open = match[0].match(/^<label\b[^>]*>/i);
    const attrs = open ? parseAttributes(open[0]) : {};
    const text = cleanText(stripTags(match[1]));
    if (attrs.for && text) labelsById.set(attrs.for, text);
  }

  const typeLabels = {
    email: "Email",
    tel: "Phone",
    search: "Search",
    number: "Number",
    date: "Date",
    password: "Password",
    textarea: "Message",
  };
  const fields = [];
  const fieldTags = [
    ...cleaned.matchAll(/<input\b[^>]*>/gi),
    ...cleaned.matchAll(/<textarea\b[^>]*>([\s\S]*?)<\/textarea>/gi),
    ...cleaned.matchAll(/<select\b[^>]*>([\s\S]*?)<\/select>/gi),
  ];
  for (const match of fieldTags) {
    const attrs = parseAttributes(match[0]);
    const tag = (match[0].match(/^<\s*([a-z]+)/i) || [])[1]?.toLowerCase() || "input";
    const type = tag === "input" ? (attrs.type || "text").toLowerCase() : tag;
    if (["hidden", "submit", "button", "reset", "image", "file"].includes(type)) continue;
    const label =
      labelsById.get(attrs.id) ||
      cleanText(attrs["aria-label"]) ||
      cleanText(attrs.placeholder) ||
      humanize(attrs.name) ||
      typeLabels[type] ||
      strings(lang).field;
    const options = [];
    if (tag === "select") {
      for (const option of match[1].matchAll(/<option\b[^>]*>([\s\S]*?)<\/option>/gi)) {
        const optionAttrs = parseAttributes(option[0].match(/^<option\b[^>]*>/i)?.[0] || "");
        options.push({ value: cleanText(optionAttrs.value || cleanText(stripTags(option[1]))), text: cleanText(stripTags(option[1])) });
      }
    }
    fields.push({
      label,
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
    const sentences = flat.split(/(?<=[.!?])\s+/).filter((sentence) => sentence.length > 40);
    const chunks = [];
    for (let index = 0; index < sentences.length; index += 2) {
      chunks.push(sentences.slice(index, index + 2).join(" "));
    }
    for (const chunk of chunks.slice(0, 8)) {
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
    fields,
    form,
    scriptTags,
    url: base,
  };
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

function altFor(image, page, index) {
  if (image.alt) return image.alt;
  const s = strings(page.lang);
  const name = cleanText(image.name);
  if (name && !/^(img|image|dsc|dscn|photo|bild|untitled)[\s-]*\d*$/i.test(name)) {
    return `${s.image}: ${name}`;
  }
  return `${s.photo} ${index + 1} — ${page.siteName || page.host}`;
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

function readable(accent, bg, lighten) {
  let color = hexOf(accent);
  for (let step = 0; step < 20 && color && contrastOf(color, bg) < 4.6; step += 1) {
    const hsl = rgbToHsl(color);
    color = hexOf(hslToHex(hsl.h, hsl.s, lighten ? Math.min(1, hsl.l + 0.045) : Math.max(0, hsl.l - 0.045)));
  }
  return color ? `#${[color.r, color.g, color.b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}` : "#ffffff";
}

function colorCandidates(html) {
  const css = [...String(html).matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join(" ");
  const inline = [...String(html).matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)].map((m) => m[1]).join(" ");
  const raw = `${readMeta(html, "theme-color")} ${css} ${inline}`;
  const found = [];
  for (const token of raw.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi) || []) {
    const c = hexOf(token);
    if (c && c.a > 0.5) found.push(c);
  }
  return found;
}

function hashHue(text) {
  let h = 0;
  for (const ch of String(text || "site")) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

/** A palette from the customer's own colours. Never Uplift gold and ink. */
function extractBrand(html, page) {
  const candidates = colorCandidates(html);
  let best = null;
  let bestScore = -1;
  for (const c of candidates) {
    const hsl = rgbToHsl(c);
    if (c.r > 248 && c.g > 248 && c.b > 248) continue;
    if (c.r < 8 && c.g < 8 && c.b < 8) continue;
    if (hsl.s < 0.2 || hsl.l < 0.12 || hsl.l > 0.86) continue;
    if (hsl.h > 28 && hsl.h < 58 && hsl.s < 0.45) continue;
    const score = hsl.s * 1.5 + (1 - Math.abs(hsl.l - 0.5)) * 0.5;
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
  const accentText = readable(accentHex, bg, dark);
  const accentInk = contrastOf(accent, { r: 255, g: 255, b: 255, a: 1 }) >= contrastOf(accent, { r: 10, g: 10, b: 12, a: 1 }) ? "#ffffff" : "#101114";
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
      logo = { src, alt: cleanText(attrs.alt) || `${page.siteName || page.host} logo` };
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
    muted: `#${[muted.r, muted.g, muted.b].map((n) => n.toString(16).padStart(2, "0")).join("")}`,
    line,
    scene,
    logo,
    serif,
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
img{max-width:100%;height:auto;display:block}
a{color:var(--accent-text);text-underline-offset:3px}
h1,h2,h3,p,ul,figure{margin:0}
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
input::placeholder,textarea::placeholder{color:var(--muted);opacity:.85}
button{min-height:50px;padding:13px 22px;border:0;border-radius:var(--r-pill);background:var(--accent);color:var(--accent-ink);font:inherit;font-weight:650;cursor:pointer}
.site-foot{border-top:1px solid var(--line);padding:32px 0 40px;background:var(--surface)}
.foot-grid{display:grid;gap:24px}
.foot-brand{font-weight:700;font-size:1.05rem;margin-bottom:8px}
.site-foot p{margin:0 0 8px;color:var(--muted);font-size:.9rem}
.foot-links{display:grid;gap:2px}
.foot-links a,.foot-contact a{display:inline-flex;align-items:center;min-height:44px;color:var(--ink);text-decoration:none;font-size:.9rem}
.small{font-size:.75rem;color:var(--muted);margin-top:14px}
:focus-visible{outline:2px solid var(--accent-text);outline-offset:3px;border-radius:4px}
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
  const images = (page.images || []).map((image, index) => ({ ...image, alt: altFor(image, page, index) }));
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
        blocks.push(`<figure><img src="${escapeHtml(image.src)}" alt="${escapeHtml(image.alt)}" loading="lazy" decoding="async"><figcaption>${escapeHtml(image.alt)}</figcaption></figure>`);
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
        blocks.push(`<div class="field"><label for="${id}">${escapeHtml(field.label)}</label>`);
        if (field.type === "select") {
          blocks.push(`<select id="${id}"${field.name ? ` name="${escapeHtml(field.name)}"` : ""}${required}>`);
          if (!field.options.length) blocks.push(`<option value="">${escapeHtml(field.label)}</option>`);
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

  const html = `<!doctype html>
<html lang="${escapeHtml(page.lang)}" data-style="brand">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark light">
<meta name="generator" content="Uplift ${escapeHtml(options.version || "1.5.0")}">
<style>${root}${STYLE_CSS}${PAGE_CSS}</style>
</head>
<body>
<a class="skip" href="#main">${escapeHtml(s.skip)}</a>
${head.join("")}
<main id="main">${hero.join("")}<div class="wrap blocks">${blocks.join("")}</div></main>
${footer.join("")}
</body>
</html>`;

  return { html, title, description, engine: options.engine || "rules", brand: { ...brand, name: brandName } };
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
    changes.push({
      id: "alt",
      what: `Alt text on ${after.metrics.images} ${after.metrics.images === 1 ? "image" : "images"}`,
      why: "People who cannot see the pictures hear what they show.",
    });
  }
  if (beforeIds.has("inputs-no-label")) {
    changes.push({
      id: "labels",
      what: `Labels on ${page.fields.length} form ${page.fields.length === 1 ? "field" : "fields"}`,
      why: "Everyone can tell what to type, with a screen reader or by voice.",
    });
  }
  if (page.scriptTags > 0) {
    changes.push({
      id: "scripts",
      what: "No scripts and no trackers",
      why: "The new page is one HTML file with inline CSS. It starts fast and runs no code.",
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

  return changes.slice(0, 8);
}

/**
 * Full report: old score, new page, new score, and the changes.
 */
function buildUpgradeReport({ html, url = "", finalUrl = "", plan = null, engine = "rules", version = "1.5.0" }) {
  const page = extractPage(html, url, finalUrl);
  const rulesPlan = buildRulesPlan(page);
  const usedPlan = plan ? planFromModel(plan, page) : rulesPlan;
  const brand = extractBrand(html, page);
  const built = renderUpgrade(usedPlan, page, { engine, version, brand, html });
  const before = analyzeHtml(html, { url, finalUrl });
  const after = analyzeHtml(built.html, { url, finalUrl });
  return {
    html: built.html,
    changes: buildChanges(page, before, after, { engine }),
    scoreBefore: before.score,
    scoreAfter: after.score,
    brand: built.brand,
    page,
    before,
    after,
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

// ---- handler ----
// Uplift — upl-upgrade handler. This part is appended to the shared rules by
// scripts/bundle-functions.mjs. Do not import the shared files here.
//
// Input:  { "url": "your-shop.de" } or { "url": "...", "html": "<html>..." }
// Output: one self-contained page, the changes, and the real scores.
//
// Two builders, one function:
//   - a language model when GEMINI_API_KEY or OPENAI_API_KEY is in the secrets,
//     used only here on the server, with a 20 second limit and a fallback,
//   - the deterministic rule builder otherwise (and after any model failure).
// The model only writes the copy. The HTML, CSS and every audit fix come from
// shared/upgrade.js, so a model answer can never break the page.

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 24;
const MODEL_TIMEOUT_MS = 20_000;
const VERSION = "1.5.0";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization, apikey, x-client-info",
  "access-control-max-age": "86400",
};

type Cached = { expires: number; body: string };
type ModelPlan = {
  h1: string;
  intro: string;
  sections: { heading: string; paragraphs: string[] }[];
  cta?: string;
};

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

function modelKeyTag() {
  if (secret("GEMINI_API_KEY")) return "gemini";
  if (secret("OPENAI_API_KEY")) return "openai";
  return "rules";
}

/** The copy brief. Plain JSON in, plain JSON out, no HTML and no markdown. */
function modelPrompt(page: ReturnType<typeof extractPage>) {
  const source = {
    language: page.lang,
    title: page.title,
    headline: page.h1,
    intro: page.paragraphs[0] || page.description,
    paragraphs: page.paragraphs.slice(0, 10),
    sections: page.sections.slice(0, 5),
    links: page.links.map((link) => link.text).slice(0, 8),
    formLabels: page.fields.map((field) => field.label).slice(0, 6),
  };
  return [
    "You rewrite the copy of one small web page so it is clearer and easier to read.",
    `Write in the page's own language (ISO code: ${page.lang}). Keep the same meaning and the same facts.`,
    "Never invent offers, prices, opening hours, names, addresses or claims that are not in the source.",
    "Do not add calls to action that promise things the page does not offer.",
    "Use short sentences. Keep it warm and plain. No marketing hype.",
    "Return JSON only, with this shape:",
    '{"h1":string,"intro":string,"sections":[{"heading":string,"paragraphs":[string]}],"cta":string}',
    "Limits: h1 at most 90 characters and must not be empty; intro at most 240 characters;",
    "2 to 5 sections; 1 to 3 paragraphs per section; each paragraph at most 400 characters.",
    "No HTML tags, no markdown, no links, no emoji.",
    "",
    "Source page, as JSON:",
    JSON.stringify(source),
  ].join("\n");
}

function extractJson(text: string) {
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

async function callGemini(key: string, prompt: string, signal: AbortSignal): Promise<string> {
  const model = secret("GEMINI_MODEL") || "gemini-2.0-flash";
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      signal,
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 2048,
          responseMimeType: "application/json",
        },
      }),
    },
  );
  if (!response.ok) throw new Error(`gemini ${response.status}`);
  const data = await response.json();
  const parts = data?.candidates?.[0]?.content?.parts;
  return Array.isArray(parts) ? parts.map((part: { text?: string }) => part.text || "").join("") : "";
}

async function callOpenAi(key: string, prompt: string, signal: AbortSignal): Promise<string> {
  const model = secret("OPENAI_MODEL") || "gpt-4o-mini";
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal,
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      max_tokens: 2048,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "You rewrite page copy and answer with JSON only." },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!response.ok) throw new Error(`openai ${response.status}`);
  const data = await response.json();
  return data?.choices?.[0]?.message?.content || "";
}

/** Ask the model for copy. Any failure returns null, and the rules run. */
async function modelPlan(page: ReturnType<typeof extractPage>): Promise<{ plan: ModelPlan; engine: string } | null> {
  const gemini = secret("GEMINI_API_KEY");
  const openai = secret("OPENAI_API_KEY");
  if (!gemini && !openai) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MODEL_TIMEOUT_MS);
  const started = Date.now();
  try {
    const prompt = modelPrompt(page);
    const text = gemini ? await callGemini(gemini, prompt, controller.signal) : await callOpenAi(openai, prompt, controller.signal);
    const parsed = extractJson(text);
    if (!parsed || !isValidPlan(parsed)) {
      console.warn("upl-upgrade model answer was not a valid plan");
      return null;
    }
    const plan = parsed as ModelPlan;
    console.log(`upl-upgrade model ok in ${Date.now() - started} ms`);
    return { plan, engine: gemini ? "gemini" : "openai" };
  } catch (error) {
    console.warn("upl-upgrade model failed, using rules", (error as Error)?.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** A model plan must still produce a page that passes our own rules. */
function isGoodPage(html: string, scoreBefore: number, scoreAfter: number) {
  if (!html.includes("<h1") || !html.includes('name="viewport"') || !html.includes('name="description"')) return false;
  return scoreAfter >= Math.min(scoreBefore, 60);
}

async function handle(request: Request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (request.method !== "POST") {
    return failure(405, "METHOD", "Use POST with { \"url\": \"your-shop.de\" }.");
  }

  let body: { url?: unknown; html?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    return failure(400, "BAD_BODY", "Send a JSON body like { \"url\": \"your-shop.de\" }.");
  }

  const rawUrl = typeof body?.url === "string" ? body.url.trim() : "";
  const givenHtml = typeof body?.html === "string" ? body.html : "";

  let target = "";
  if (rawUrl) {
    const checked = validateTargetUrl(rawUrl);
    if (!checked.ok) return failure(400, checked.code, checked.message);
    target = checked.url;
  } else if (!givenHtml || givenHtml.length < 200) {
    return failure(400, "NO_INPUT", "Send the address of a page, or the HTML of the page you just checked.");
  }
  if (givenHtml.length > MAX_HTML_BYTES) {
    return failure(413, "TOO_LARGE", "That page is larger than 2 MB of HTML, so Uplift stops before it gets slow.");
  }

  const cacheKey = target ? `${target}|${modelKeyTag()}` : "";
  const now = Date.now();
  if (cacheKey) {
    const cached = cache.get(cacheKey);
    if (cached && cached.expires > now) {
      return json(JSON.parse(cached.body), 200, { "x-uplift-cache": "hit" });
    }
  }

  let html = givenHtml;
  let finalUrl = target;
  let bytes = givenHtml.length;
  if (!html) {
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
  }

  const base = finalUrl || target;
  const extracted = extractPage(html, target || base, base);
  const before = analyzeHtml(html, { url: target || base, finalUrl: base, bytes });

  let plan: ModelPlan | null = null;
  let engine = "rules";
  let engineDetail = "rules";
  const modelled = await modelPlan(extracted);
  if (modelled) {
    plan = modelled.plan;
    engine = "model";
    engineDetail = modelled.engine;
  }

  let report = buildUpgradeReport({
    html,
    url: target || base,
    finalUrl: base,
    plan,
    engine,
    version: VERSION,
  });

  // A model answer that slips past the plan checks still has to pass the rules.
  if (engine === "model" && !isGoodPage(report.html, report.scoreBefore, report.scoreAfter)) {
    console.warn("upl-upgrade model page failed the final check, using rules");
    engine = "rules";
    engineDetail = "rules";
    report = buildUpgradeReport({ html, url: target || base, finalUrl: base, engine, version: VERSION });
  }

  const payload = {
    ok: true,
    url: target || base,
    finalUrl: base,
    host: displayHost(base) || extracted.host,
    engine,
    engineDetail,
    version: VERSION,
    checkedAt: new Date().toISOString(),
    cached: false,
    html: report.html,
    brand: report.brand,
    beforeHtml: buildBeforePreview(html, base),
    changes: report.changes,
    scoreBefore: report.scoreBefore,
    scoreAfter: report.scoreAfter,
    before: { score: before.score, findings: before.findings.length, metrics: before.metrics },
    after: { score: report.after.score, findings: report.after.findings.length, metrics: report.after.metrics },
    bytes: { before: bytes, after: new TextEncoder().encode(report.html).length },
  };

  if (cacheKey) {
    pruneCache(now);
    cache.set(cacheKey, { expires: now + CACHE_TTL_MS, body: JSON.stringify(payload) });
  }

  return json(payload, 200, { "x-uplift-cache": "miss" });
}

Deno.serve(async (request: Request) => {
  try {
    return await handle(request);
  } catch (error) {
    if (error instanceof HttpError) return failure(error.status, error.code, error.message);
    console.error("upl-upgrade failed", error);
    return failure(500, "INTERNAL", "Something broke on our side. Try again in a minute.");
  }
});
