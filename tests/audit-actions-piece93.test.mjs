// Uplift — piece 93: the three things a customer can act on.
import test from "node:test";
import assert from "node:assert/strict";
import { analyzeHtml, hasBookingAction, hasNamedPrice, hasTapToCall } from "../shared/audit.js";

function page({ price = false, booking = false, phone = false, extra = "" } = {}) {
  const priceHtml = price ? "<p>Haarschnitt ab 25 €</p>" : "";
  const bookingHtml = booking ? `<p>Termin online buchen</p><a href="/termin">Termin buchen</a>` : "";
  const phoneHtml = phone ? `<p>Rufen Sie an: <a href="tel:+4934123456">0341 123456</a></p>` : "";
  return `<html lang="de"><head><title>Bäckerei Sommer in Leipzig</title>
    <meta name="description" content="Frische Brötchen, Kuchen und Brot aus der eigenen Backstube in Leipzig für jeden Tag.">
    <meta name="viewport" content="width=device-width, initial-scale=1"></head>
    <body><h1>Bäckerei Sommer</h1><p>${"Wir backen jeden Morgen frisches Brot und Brötchen in Leipzig. ".repeat(24)}</p>
    ${priceHtml}${bookingHtml}${phoneHtml}${extra}<a href="/contact">Contact</a></body></html>`;
}

test("price check passes with a currency and with a clear from price", () => {
  for (const text of ["Kaffee 4,50 €", "Preis: 25 EUR", "from €20", "Preis ab 25", "Kurs ab 30 CHF"]) {
    assert.equal(hasNamedPrice(text), true, text);
  }
  const report = analyzeHtml(page({ price: true }));
  const finding = report.actions.findings.find((item) => item.id === "action-price");
  assert.equal(finding.status, "pass");
  assert.match(finding.why, /A price is named on the page/);
  assert.equal(finding.fix, undefined);
});

test("price check does not guess from a number without a currency", () => {
  for (const text of ["Preis: 25", "ab 25", "Unser Preis auf Anfrage", "20 Jahre Erfahrung", "Telefon 0341 123456"]) {
    assert.equal(hasNamedPrice(text), false, text);
  }
  const report = analyzeHtml(page({ extra: "<p>Unsere Preise: 25</p>" }));
  const finding = report.actions.findings.find((item) => item.id === "action-price");
  assert.equal(finding.status, "fail");
  assert.ok(finding.fix.length > 10);
});

test("booking check passes for a form, a booking link or a quote request", () => {
  assert.equal(hasBookingAction('<form><label for="e">E</label><input id="e"></form>'), true);
  assert.equal(hasBookingAction('<a href="/termin">Termin</a>'), true);
  assert.equal(hasBookingAction('<a href="/angebot">Angebot anfragen</a>'), true);
  assert.equal(hasBookingAction('<a href="/contact">Contact</a>'), false, "a plain contact link is not a booking action");
  assert.equal(hasBookingAction('<a href="https://facebook.com/example">Facebook</a>'), false, "Facebook is not a booking word");
  assert.equal(hasBookingAction("<p>Termin buchen</p>"), false, "text without a link or form is not a booking action");
  const booking = analyzeHtml(page({ booking: true })).actions.findings.find((item) => item.id === "action-book");
  assert.equal(booking.status, "pass");
  assert.match(booking.why, /book, order or ask for a quote/);
});

test("phone check passes only for a tap-to-call link, not plain text", () => {
  assert.equal(hasTapToCall('<a href="tel:+4934123456">0341 123456</a>'), true);
  assert.equal(hasTapToCall("<p>0341 555 1234</p>"), false);
  assert.equal(hasTapToCall('<a href="tel:">Call</a>'), false);
  const report = analyzeHtml(page({ extra: "<p>Telefon: 0341 555 1234</p>" }));
  const finding = report.actions.findings.find((item) => item.id === "action-phone");
  assert.equal(finding.status, "fail");
  assert.match(finding.fix, /link a phone can tap/i);
  assert.equal(report.actions.phone, false);
});

test("the summary counts the passing checks and names the missing ones", () => {
  for (let mask = 0; mask <= 7; mask += 1) {
    const opts = { price: Boolean(mask & 4), booking: Boolean(mask & 2), phone: Boolean(mask & 1) };
    const report = analyzeHtml(page(opts));
    const passed = [opts.price, opts.booking, opts.phone].filter(Boolean).length;
    assert.equal(report.actions.mask, mask);
    assert.equal(report.actions.passed, passed);
    assert.equal(report.actions.findings.filter((item) => item.status === "pass").length, passed);
    assert.equal(report.actions.findings.filter((item) => item.status === "fail").length, 3 - passed);
    for (const item of report.actions.findings) {
      if (item.status === "pass") assert.equal(item.fix, undefined);
      else assert.ok(item.fix.length > 10, item.id);
    }
    if (mask === 3) assert.equal(report.actions.summary, "A customer can do two of these three things here. The price is missing.");
    if (mask === 7) assert.equal(report.actions.summary, "A customer can do all three of these things here.");
    if (mask === 0) assert.match(report.actions.summary, /none of these three things/);
    if (passed === 1) assert.match(report.actions.summary, /one of these three things/);
    if (passed === 2) assert.match(report.actions.summary, /two of these three things/);
  }
});

test("a page with nothing actable keeps its score and has no old findings", () => {
  const report = analyzeHtml(page());
  assert.equal(report.score, 100);
  assert.equal(report.findings.length, 0);
  assert.equal(report.actions.passed, 0);
  assert.match(report.actions.summary, /A customer can do none of these three things here/);
});

test("result page renders the action summary above the other findings", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile("docs/assets/js/result.js", "utf8");
  assert.match(source, /action-summary/);
  assert.ok(source.indexOf("action-summary") < source.indexOf("severity-group"), "the summary comes before the severity groups");
  assert.match(source, /renderFindings\(data\.findings, data\.actions\)/);
  assert.match(source, /renderFindings\(state\.data\.findings, state\.data\.actions\)/);
});
