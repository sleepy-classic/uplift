// Uplift — build the accessibility statement from one saved check.
// The statement says what the page is, how to use it, the standard, the gaps
// and how to report a problem. It never claims more than the automatic check
// can support. Missing contact details stay blank.
import { extractContact, extractSummary, hostFromUrl } from "./statement-data.js?v=1.50.0";
import { STATEMENT_GAP_TITLES } from "./statement-gap-words.js?v=1.50.0";
import { STATEMENT_WORDS, statementWords } from "./statement-words.js?v=1.50.0";
import { foundWords } from "./found.js?v=1.50.0";
import { accessibilityWords } from "./a11y.js?v=1.50.0";
import { phoneWords } from "./phone.js?v=1.50.0";

const BLANK_LINE = "______________________________";
const LANGS = Object.keys(STATEMENT_WORDS);

function formatStatementDate(value, locale) {
  const date = value instanceof Date ? value : new Date(value);
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(safe);
}

function contactLine(contact) {
  if (!contact) return "";
  if (typeof contact === "string") return contact.trim();
  if (Array.isArray(contact)) return contact.map((part) => contactLine(part)).filter(Boolean).join(" · ");
  return [contact.phone, contact.email, contact.page]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(" · ");
}

function extraTitle(check, lang) {
  if (check?.title) return String(check.title).trim();
  const source = String(check?.source || "");
  const id = String(check?.id || "");
  let words = null;
  if (source === "a11y") words = accessibilityWords(lang);
  else if (source === "phone") words = phoneWords(lang);
  return String(words?.rules?.[id] || id).trim();
}

function gapStatusWord(status, w) {
  return status === "cannot-tell" ? w.gapCannotWord : w.gapFailWord;
}

function collectGaps(data, lang, w) {
  const gaps = [];
  const findings = Array.isArray(data.findings) ? data.findings : [];
  const titles = STATEMENT_GAP_TITLES[lang] || STATEMENT_GAP_TITLES.en;
  for (const finding of findings) {
    const id = String(finding?.id || "");
    const title = lang === "en"
      ? String(finding?.title || titles[id] || id).trim()
      : String(titles[id] || finding?.title || id).trim();
    if (!title) continue;
    gaps.push({
      kind: "finding",
      id,
      status: "fail",
      text: `${title} — ${w.gapFailWord}`,
    });
  }

  const checks = Array.isArray(data.foundByGoogle?.checks) ? data.foundByGoogle.checks : [];
  const googleWords = foundWords(lang);
  for (const check of checks) {
    const status = check?.status === "cannot-tell" ? "cannot-tell" : check?.status === "fail" ? "fail" : "pass";
    if (status === "pass") continue;
    const id = String(check?.id || "");
    const rule = googleWords?.rules?.[id] || {};
    const title = String(rule.title || check?.title || id).trim();
    gaps.push({
      kind: "found-by-google",
      id,
      status,
      text: `${title} — ${gapStatusWord(status, w)}`,
    });
  }

  const extra = Array.isArray(data.extraChecks) ? data.extraChecks : [];
  for (const check of extra) {
    const status = check?.status === "cannot-tell" ? "cannot-tell" : check?.status === "fail" ? "fail" : "pass";
    if (status === "pass") continue;
    const title = extraTitle(check, lang);
    if (!title) continue;
    gaps.push({
      kind: String(check?.source || "extra"),
      id: String(check?.id || ""),
      status,
      text: `${title} — ${gapStatusWord(status, w)}`,
    });
  }
  return gaps;
}

/** Build the complete statement for one language from one check record. */
export function buildAccessibilityStatement(data = {}, options = {}) {
  const lang = STATEMENT_WORDS[options.lang] ? options.lang : "en";
  const w = STATEMENT_WORDS[lang];
  const checked = options.now || data?.checkedAt || new Date().toISOString();
  const dateText = formatStatementDate(checked, w.locale);

  const hasPrepared = Object.prototype.hasOwnProperty.call(data || {}, "name")
    && Object.prototype.hasOwnProperty.call(data || {}, "what");
  const summary = hasPrepared
    ? { name: String(data.name || ""), what: String(data.what || "") }
    : extractSummary(data || {}, data?.html || "");
  let name = summary.name.trim();
  if (!name) name = String(data?.host || hostFromUrl(data?.url || data?.finalUrl || "") || "").trim();
  if (!name) name = w.genericName;
  const what = summary.what.trim().replace(/[.!?]+$/g, "").trim();
  const about = (what ? w.aboutTemplate.replace("{name}", name).replace("{what}", what) : w.aboutNoWhat.replace("{name}", name));

  const metrics = data?.metrics || {};
  const viewport = String(metrics.viewport || "").toLowerCase();
  const phoneFits = viewport.includes("width=device-width");
  const zoomBlocked = /user-scalable\s*=\s*(?:no|0)/.test(viewport)
    || /maximum-scale\s*=\s*(?:0?(?:\.\d+|1(?:\.0+)?))(?:\s|[,;]|$)/.test(viewport);
  const usage = [
    { id: "keyboard", label: w.useItems.keyboard.label, text: w.useItems.keyboard.text },
    { id: "screen-reader", label: w.useItems.screenReader.label, text: w.useItems.screenReader.text },
    { id: "phone", label: w.useItems.phone.label, text: phoneFits ? w.phoneFit : w.phoneNoFit },
    { id: "zoom", label: w.useItems.zoom.label, text: zoomBlocked ? w.zoomBlocked : w.zoomOk },
  ];

  const gaps = collectGaps(data || {}, lang, w);
  const rawContact = Object.prototype.hasOwnProperty.call(data || {}, "contact")
    ? data.contact
    : extractContact(data?.html || "", data?.url || data?.finalUrl || "");
  const contact = contactLine(rawContact);
  const blankContact = !contact;
  const contactParagraphs = [];
  if (contact) {
    contactParagraphs.push(w.contactFound.replace("{contact}", contact));
  } else {
    contactParagraphs.push(w.contactNone);
    contactParagraphs.push(`${w.contactLabel}: ${BLANK_LINE}`);
  }
  contactParagraphs.push(w.dateLine.replace("{date}", dateText));
  contactParagraphs.push(w.reviewLine);

  const sections = [
    {
      id: "about",
      number: "1",
      heading: w.sections.about,
      paragraphs: [about],
    },
    {
      id: "use",
      number: "2",
      heading: w.sections.use,
      paragraphs: [w.useIntro],
      items: usage,
    },
    {
      id: "standard",
      number: "3",
      heading: w.sections.standard,
      paragraphs: [w.standardLine, w.automatedLine],
    },
    {
      id: "gaps",
      number: "4",
      heading: w.sections.gaps,
      status: "partially-compliant",
      statusLabel: w.statusLabel,
      paragraphs: [w.statusLine, gaps.length ? w.gapsFoundLine : w.gapsNoneLine],
      gaps,
    },
    {
      id: "contact",
      number: "5",
      heading: w.sections.contact,
      paragraphs: contactParagraphs,
      contact: contact || null,
      blankContact,
      blankLine: blankContact ? ` ${BLANK_LINE}` : "",
    },
  ];

  return {
    lang,
    locale: w.locale,
    name,
    host: String(data?.host || hostFromUrl(data?.url || "") || ""),
    url: String(data?.url || data?.finalUrl || ""),
    title: w.title.replace("{name}", name),
    documentTitle: w.documentTitle.replace("{name}", name),
    status: "partially-compliant",
    statusLabel: w.statusLabel,
    statusLine: w.statusLine,
    date: checked instanceof Date ? checked.toISOString() : String(checked),
    dateText,
    contact: contact || null,
    blankContact,
    sections,
    gaps,
    facts: [...w.facts],
    words: w,
  };
}

/** Plain text for tests, copy and the reply. */
export function statementText(statement) {
  if (!statement) return "";
  const lines = [statement.title, ""];
  for (const section of statement.sections) {
    lines.push(`${section.number}. ${section.heading}`);
    for (const paragraph of section.paragraphs || []) lines.push(paragraph);
    for (const item of section.items || []) lines.push(`${item.label}: ${item.text}`);
    for (const gap of section.gaps || []) lines.push(`- ${gap.line || gap.text}`);
    lines.push("");
  }
  for (const fact of statement.facts || []) lines.push(fact);
  return lines.join("\n");
}

export { STATEMENT_WORDS, LANGS, statementWords };
