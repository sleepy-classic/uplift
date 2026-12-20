// Uplift — the accessibility statement: five plain sections, from one check.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { analyzeHtml } from "../shared/audit.js";
import {
  extractContact,
  prepareStatementData,
} from "../docs/assets/js/statement-data.js";
import {
  buildAccessibilityStatement,
  statementText,
  LANGS,
  STATEMENT_WORDS,
} from "../docs/assets/js/statement.js";

const EXAMPLE_URL = "https://example.com/";
const EXAMPLE_HTML = `<html lang="en"><head><title>Example Domain</title></head><body><h1>Example Domain</h1><p>This domain is for use in illustrative examples in documents. You may use this domain in literature without prior coordination or asking for permission.</p><p><a href="https://www.iana.org/domains/example">More information...</a></p></body></html>`;
const CHECKED_AT = "2026-12-16T12:00:00.000Z";

const exampleReport = await analyzeHtml(EXAMPLE_HTML, EXAMPLE_URL);
const exampleData = prepareStatementData({
  ...exampleReport,
  url: EXAMPLE_URL,
  host: "example.com",
  html: EXAMPLE_HTML,
  checkedAt: CHECKED_AT,
});

function exampleStatement(lang = "en") {
  return buildAccessibilityStatement(exampleData, { lang, now: CHECKED_AT });
}

test("the English statement for example.com has the five sections and the facts", () => {
  const statement = exampleStatement("en");
  assert.deepEqual(statement.sections.map((section) => section.id), [
    "about",
    "use",
    "standard",
    "gaps",
    "contact",
  ]);
  const text = statementText(statement);
  assert.match(text, /Accessibility statement for Example Domain/);
  assert.match(text, /Example Domain is a website: for use in illustrative examples in documents\./);
  assert.match(text, /What the automated check measured/);
  assert.match(text, /automated/);
  assert.match(text, /measured text and background contrast/);
  assert.equal(statement.statusLabel, "Automated checks only");
  assert.match(text, /not an audit/i);
  assert.match(text, /400%/);
  assert.match(text, /200%/);
  assert.doesNotMatch(text, /WCAG|compliant|conform|zertifiziert|certified/i);
  assert.ok(statement.facts.includes("This statement was made from an automated check, not a legal review"));
  assert.ok(statement.facts.includes("This is not legal advice"));
  for (const fact of statement.facts) {
    assert.equal(text.split(fact).length - 1, 1, `${fact} must print once`);
  }
  // Failed audit rules and failed found-by-Google checks are gaps. Pass checks are not.
  const gapIds = statement.gaps.map((gap) => gap.id);
  for (const id of ["viewport-missing", "description-missing", "thin-content", "title-short", "nap-plain-text", "localbusiness-schema", "real-photo"]) {
    assert.ok(gapIds.includes(id), `missing gap ${id}`);
  }
  assert.equal(gapIds.includes("service-headings"), false);
  assert.equal(gapIds.includes("town-clone-pages"), false);
  assert.equal(statement.sections.find((section) => section.id === "contact").blankContact, true);
});

test("the generated statement makes no conformance claim in any language", () => {
  for (const lang of LANGS) {
    const text = statementText(exampleStatement(lang));
    const pack = JSON.stringify(STATEMENT_WORDS[lang]);
    for (const source of [text, pack]) {
      assert.doesNotMatch(source, /WCAG|fully\s+compliant|partially\s+compliant|BFSG-konform|AA-konform|zertifiziert|certified|conforme|konform|uyumlu|uyumludur/i, `${lang} has no conformance claim`);
    }
    assert.equal(exampleStatement(lang).status, "automated-check");
    assert.ok(exampleStatement(lang).statusLine.length > 20);
  }
});

test("every failed or cannot-tell check appears as a gap line", () => {
  const data = {
    host: "baker.example",
    url: "https://baker.example/",
    name: "Baker Street",
    what: "Fresh bread every day",
    checkedAt: CHECKED_AT,
    metrics: { viewport: "width=device-width, initial-scale=1" },
    findings: [
      { id: "images-no-alt", title: "2 images have no alt text" },
      { id: "title-missing", title: "No page title" },
    ],
    foundByGoogle: {
      checks: [
        { id: "nap-plain-text", status: "pass", title: "Name, address and phone as plain text" },
        { id: "service-headings", status: "fail", title: "One clear heading for each service" },
        { id: "real-photo", status: "cannot-tell", title: "A real photo of the business or its work" },
        { id: "town-clone-pages", status: "pass", title: "No town-name clone pages" },
      ],
    },
    extraChecks: [
      { source: "a11y", id: "contrast", status: "fail" },
      { source: "a11y", id: "tap", status: "cannot-tell" },
      { source: "a11y", id: "label", status: "pass" },
    ],
    contact: null,
  };
  const statement = buildAccessibilityStatement(data, { lang: "en", now: CHECKED_AT });
  const lines = statement.gaps.map((gap) => gap.text);
  for (const expected of [
    "2 images have no alt text",
    "No page title",
    "One clear heading for each service",
    "A real photo of the business or its work",
    "Text and background contrast",
    "Tap targets of 24 by 24 px",
  ]) {
    assert.ok(lines.some((line) => line.includes(expected)), `gap line missing: ${expected}`);
  }
  const cannotLine = lines.find((line) => line.includes("A real photo of the business or its work"));
  assert.match(cannotLine, /could not be told/i);
  assert.equal(lines.some((line) => line.includes("Name, address and phone as plain text")), false);
  assert.equal(lines.some((line) => line.includes("No town-name clone pages")), false);
  assert.equal(lines.some((line) => line.includes("Form fields with a label")), false);
  assert.equal(statement.gaps.length, 6);
});

test("the statement is produced in all five languages with a local date", () => {
  const English = exampleStatement("en");
  const englishHeadings = English.sections.map((section) => section.heading).join("|");
  const englishFacts = English.facts.join("|");
  assert.deepEqual(LANGS, ["en", "de", "es", "fr", "tr"]);
  for (const lang of LANGS) {
    const statement = exampleStatement(lang);
    const text = statementText(statement);
    assert.equal(statement.lang, lang);
    assert.equal(statement.sections.length, 5);
    for (const section of statement.sections) {
      assert.ok(section.heading.trim().length > 0, `${lang}:${section.id} heading is empty`);
      assert.ok(section.paragraphs.length > 0, `${lang}:${section.id} has no words`);
    }
    assert.match(text, /automated|automatisch|automática|automatique|otomatik/i);
    assert.doesNotMatch(text, /WCAG|compliant|conforme|konform|uyumlu/i);
    const date = new Date(CHECKED_AT);
    const expectedDate = new Intl.DateTimeFormat(STATEMENT_WORDS[lang].locale, {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
    assert.equal(statement.dateText, expectedDate, `${lang} date uses the reader locale`);
    assert.ok(text.includes(expectedDate), `${lang} statement carries the local date`);
    if (lang !== "en") {
      assert.notEqual(statement.sections.map((section) => section.heading).join("|"), englishHeadings);
      assert.notEqual(statement.facts.join("|"), englishFacts);
      assert.notEqual(statement.statusLine, English.statusLine);
      assert.notEqual(statement.sections.find((section) => section.id === "about").paragraphs[0], English.sections.find((section) => section.id === "about").paragraphs[0]);
    }
  }
});

test("no contact detail is invented when the page had none", () => {
  assert.equal(extractContact(EXAMPLE_HTML, EXAMPLE_URL), null);
  assert.equal(exampleData.contact, null);
  const statement = exampleStatement("en");
  const contactSection = statement.sections.find((section) => section.id === "contact");
  assert.equal(contactSection.blankContact, true);
  assert.equal(contactSection.contact, null);
  const joined = contactSection.paragraphs.join("\n");
  assert.match(joined, /No contact detail was found/);
  assert.match(joined, /_{8,}/);
  assert.doesNotMatch(joined, /@|mailto:|tel:|https?:\/\//i);
  assert.match(statementText(statement), /_{8,}/);
});

test("a contact detail on the page is used, not made up", () => {
  const html = `<html lang="en"><head><title>Baker Street</title></head><body><a href="tel:+493415551234">Call us</a><a href="mailto:hello@baker.example">Email</a></body></html>`;
  const contact = extractContact(html, "https://baker.example/");
  assert.deepEqual(contact, {
    phone: "+493415551234",
    email: "hello@baker.example",
    page: "",
  });
  const data = prepareStatementData({ html, url: "https://baker.example/", host: "baker.example", checkedAt: CHECKED_AT });
  const statement = buildAccessibilityStatement(data, { lang: "de", now: CHECKED_AT });
  const contactSection = statement.sections.find((section) => section.id === "contact");
  assert.equal(contactSection.blankContact, false);
  assert.match(contactSection.paragraphs[0], /\+493415551234/);
  assert.match(contactSection.paragraphs[0], /hello@baker\.example/);
});

test("the result page links to the statement and the page prints it", async () => {
  const root = process.cwd();
  const result = await readFile(path.join(root, "docs/result.html"), "utf8");
  assert.match(result, /href="\/statement"[^>]*data-statement-link/);
  const page = await readFile(path.join(root, "docs/statement.html"), "utf8");
  assert.match(page, /data-statement/);
  assert.match(page, /data-print/);
  assert.match(page, /data-contact-note/);
  assert.match(page, /pages\/statement\.min\.js\?v=\d+\.\d+\.\d+/);
  const script = await readFile(path.join(root, "docs/assets/js/statement-page.js"), "utf8");
  assert.match(script, /window\.print\(\)/);
  assert.match(script, /uplift:statement/);
  const block = await readFile(path.join(root, "docs/assets/js/checks-block.js"), "utf8");
  assert.match(block, /uplift:statement/);
});
