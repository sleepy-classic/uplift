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

/**
 * Audit one HTML document.
 * @param {string} html
 * @param {{url?: string, finalUrl?: string, bytes?: number}} [options]
 */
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
  const phoneText = findPhoneNumber(decodeEntities(stripTags(bodyHtml)));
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
      phoneInText: Boolean(phoneText),
      hasTelLink,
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
