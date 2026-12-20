import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseHTML } from "linkedom";
import {
  KEPT_WORDS,
  allKeptLine,
  fixPrompt,
  keptReport,
  renderKeptCard,
  rowText,
  visibleText,
} from "../docs/assets/js/kept-card.js";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => readFile(path.join(root, file), "utf8");

const CARD_HTML = `<textarea name="brief"></textarea>
<section class="kept-card" data-kept-card hidden>
  <h3 data-kept-title></h3>
  <p data-kept-all hidden></p>
  <ul data-kept-list hidden></ul>
</section>`;

function mount() {
  const { document } = parseHTML(CARD_HTML);
  return {
    document,
    box: document.querySelector('textarea[name="brief"]'),
    card: document.querySelector("[data-kept-card]"),
  };
}

function strings(value, out = []) {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((item) => strings(item, out));
  else if (value && typeof value === "object") Object.values(value).forEach((item) => strings(item, out));
  return out;
}

test("six kept facts show the all-kept line and no rows", () => {
  const brief = "Haircut 25 EUR. Beard trim 15 EUR. Open Mon-Fri 9-18. Tel. 0341 1234567. info@barber.de. No booking.";
  const html = `<html><body><p>Haircut 25 EUR. Beard trim 15 EUR. Open Monday to Friday 9:00-18:00. Call 0341 1234567 or write to info@barber.de.</p></body></html>`;
  for (const lang of ["en", "de"]) {
    const report = keptReport({ brief, html, lang });
    assert.equal(report.count, 6);
    assert.equal(report.rows.length, 6);
    assert.equal(report.invented.length, 0);
    assert.equal(report.allKept, true);
    assert.equal(report.line, allKeptLine(6, lang));
  }
  assert.equal(allKeptLine(6, "en"), "All 6 facts from your brief are on your page.");
  assert.equal(allKeptLine(6, "de"), "Alle 6 Angaben aus Ihrem Briefing stehen auf Ihrer Seite.");
  const { card } = mount();
  renderKeptCard(card, { brief, html, lang: "en" });
  assert.equal(card.hidden, false);
  assert.equal(card.querySelector("[data-kept-all]").textContent, "All 6 facts from your brief are on your page.");
  assert.equal(card.querySelector("[data-kept-all]").hidden, false);
  assert.equal(card.querySelector("[data-kept-list]").hidden, true);
  assert.equal(card.querySelectorAll("[data-kept-fix]").length, 0);
});

test("one changed price says the brief value and the page value", () => {
  const html = "<html><body><p>Haircut 19 EUR.</p></body></html>";
  const en = keptReport({ brief: "Haircut 25 EUR.", html, lang: "en" });
  assert.equal(en.allRows.length, 1);
  assert.equal(en.rows[0].status, "changed");
  assert.equal(en.rows[0].page, "Haircut 19 EUR");
  assert.equal(rowText(en.rows[0], "en"), "Price was 25 EUR, your page says 19 EUR");
  assert.equal(rowText(en.rows[0], "de"), "Der Preis war 25 EUR, Ihre Seite sagt 19 EUR");
  assert.equal(en.allKept, false);
  assert.equal(en.line, "");
  const de = keptReport({ brief: "Haircut 25 EUR.", html, lang: "de" });
  assert.equal(rowText(de.rows[0], "de"), "Der Preis war 25 EUR, Ihre Seite sagt 19 EUR");
});

test("one missing fact and one invented city come from the check", () => {
  const brief = "Open Mon-Fri 9-18.";
  const html = "<html><body><p>Welcome to Leipzig.</p></body></html>";
  const report = keptReport({ brief, html, lang: "en" });
  assert.deepEqual(report.rows.map((row) => [row.kind, row.status]), [["hours", "missing"]]);
  assert.deepEqual(report.invented.map((row) => [row.kind, row.text, row.status]), [["city", "Leipzig", "invented"]]);
  assert.equal(rowText(report.rows[0], "en"), "Hours are missing from your page");
  assert.equal(rowText(report.invented[0], "en"), "Your page added the city Leipzig. Your brief does not name it.");
  assert.equal(rowText(report.rows[0], "de"), "Die Öffnungszeiten fehlen auf Ihrer Seite");
  assert.equal(rowText(report.invented[0], "de"), "Ihre Seite hat die Stadt Leipzig hinzugefügt. Ihr Briefing nennt sie nicht.");
  assert.equal(report.allKept, false);
  assert.deepEqual(report.allRows.map((row) => row.status), ["missing", "invented"]);
});

test("a broken do-not fact says what the brief said and what the page shows", () => {
  const report = keptReport({ brief: "No booking.", html: "<html><body><p>Book your appointment now.</p></body></html>", lang: "en" });
  assert.equal(report.rows[0].kind, "do_not");
  assert.equal(report.rows[0].status, "broken");
  assert.equal(rowText(report.rows[0], "en"), "Your brief said no booking. Your page shows booking.");
  const safe = keptReport({ brief: "No booking.", html: "<html><body><p>Haircut 25 EUR.</p></body></html>", lang: "en" });
  assert.equal(safe.rows[0].status, "kept");
  assert.equal(safe.allKept, true);
  assert.equal(rowText(safe.rows[0], "en"), "no booking");
});

test("a long list keeps eight rows in check order", () => {
  const brief = "Haircut 25 EUR, beard trim 15 EUR. Open Mon-Fri 9-18. Tel. 0341 1234567. info@barber.de. Hauptstraße 12, 04109 Leipzig. No booking.";
  const html = `<html><body><p>Haircut 30 EUR. Beard trim 15 EUR. Call 0341 1234567. info@barber.de. Hauptstraße 12, 04109 Leipzig. Book now.</p></body></html>`;
  const report = keptReport({ brief, html, lang: "en" });
  assert.equal(report.allRows.length, 8);
  assert.deepEqual(report.allRows.map((row) => row.kind), ["price", "price", "hours", "email", "phone", "address", "city", "do_not"]);
  assert.deepEqual(report.allRows.map((row) => row.status), ["changed", "kept", "missing", "kept", "kept", "kept", "kept", "broken"]);
  assert.equal(report.invented.length, 0);
  const { card } = mount();
  renderKeptCard(card, { brief, html, lang: "en" });
  assert.equal(card.querySelectorAll(".kept-card__row").length, 8);
  assert.equal(card.querySelectorAll("[data-kept-fix]").length, 3);
  assert.equal(card.querySelectorAll(".is-kept .kept-card__icon svg").length, 5);
});

test("a kept row shows only the fact text with an SVG tick", () => {
  const { card } = mount();
  const html = "<html><body><p>Haircut 25 EUR.</p></body></html>";
  const report = renderKeptCard(card, { brief: "Haircut 25 EUR.", html, lang: "en" });
  assert.equal(report.allKept, true);
  const { card: rowsCard } = mount();
  const mixedHtml = "<html><body><p>Haircut 25 EUR. Book now.</p></body></html>";
  renderKeptCard(rowsCard, { brief: "Haircut 25 EUR. No booking.", html: mixedHtml, lang: "en" });
  const kept = rowsCard.querySelector(".kept-card__row.is-kept");
  assert.ok(kept, "mixed card shows kept rows");
  assert.equal(kept.querySelector(".kept-card__text").textContent, "Haircut 25 EUR");
  assert.ok(kept.querySelector(".kept-card__icon svg"), "tick is an SVG");
  assert.equal(kept.querySelector("[data-kept-fix]"), null);
});

test("the card is hidden when the brief has no checked facts", () => {
  const report = keptReport({ brief: "A friendly barber shop with a warm welcome.", html: "<html><body><p>Welcome.</p></body></html>", lang: "en" });
  assert.equal(report.hidden, true);
  assert.deepEqual(report.rows, []);
  assert.deepEqual(report.allRows, []);
  assert.equal(report.allKept, false);
  assert.equal(report.line, "");
  const { card } = mount();
  renderKeptCard(card, { brief: "A friendly barber shop with a warm welcome.", html: "<html><body><p>Welcome.</p></body></html>", lang: "en" });
  assert.equal(card.hidden, true);
  assert.equal(card.querySelector("[data-kept-all]").hidden, true);
  assert.equal(card.querySelector("[data-kept-list]").hidden, true);
  assert.equal(card.querySelectorAll("li").length, 0);
});

test("an unsupported fact kind is left out and never counted as kept", () => {
  const facts = [
    { kind: "award", text: "Best 2026", source: "brief" },
    { kind: "price", text: "Haircut 25 EUR", source: "brief" },
  ];
  const report = keptReport({ facts, pageText: "Haircut 25 EUR.", lang: "en" });
  assert.deepEqual(report.rows.map((row) => row.kind), ["price"]);
  assert.equal(report.rows[0].status, "kept");
  assert.equal(report.count, 1);
  assert.equal(report.allKept, true);
  assert.equal(report.line, "All 1 fact from your brief is on your page.");
  assert.doesNotMatch(report.line, /award|Best 2026/i);
  const text = visibleText("<html><head><title>award</title></head><body><p>Haircut 25 EUR.</p></body></html>");
  assert.equal(text, "Haircut 25 EUR.");
});

test("Fix this puts the matching prompt into the build box", () => {
  const brief = "Haircut 25 EUR. Open Mon-Fri 9-18. No booking.";
  const html = "<html><body><p>Haircut 19 EUR. Welcome to Leipzig. Book now.</p></body></html>";
  const { card, box } = mount();
  const report = renderKeptCard(card, { brief, html, lang: "en", box });
  const buttons = [...card.querySelectorAll("[data-kept-fix]")];
  assert.equal(buttons.length, 4);
  assert.deepEqual(report.allRows.map((row) => row.status), ["changed", "missing", "broken", "invented"]);
  for (let i = 0; i < buttons.length; i += 1) {
    buttons[i].click();
    assert.equal(box.value, fixPrompt(report.allRows[i], "en"));
  }
  assert.match(box.value, /invented detail.*city Leipzig/i);
  box.value = "";
  const de = mount();
  const reportDe = renderKeptCard(de.card, { brief: "Haircut 25 EUR.", html: "<html><body><p>Haircut 19 EUR.</p></body></html>", lang: "de", box: de.box });
  de.card.querySelector("[data-kept-fix]").click();
  assert.equal(de.box.value, fixPrompt(reportDe.allRows[0], "de"));
  assert.match(de.box.value, /^Stellen Sie diesen Wert/);
});

test("Fix this writes the right prompt for every status", () => {
  const changed = { kind: "price", text: "Haircut 25 EUR", page: "Haircut 19 EUR", status: "changed" };
  const missing = { kind: "hours", text: "Mon-Fri 9-18", status: "missing" };
  const broken = { kind: "do_not", text: "no booking", status: "broken" };
  const invented = { kind: "city", text: "Leipzig", status: "invented" };
  assert.equal(fixPrompt(changed, "en"), "Restore this brief value: Haircut 25 EUR. Your page says: Haircut 19 EUR.");
  assert.equal(fixPrompt(missing, "en"), "Restore this missing fact from my brief: Mon-Fri 9-18.");
  assert.equal(fixPrompt(broken, "en"), "Remove this from the page. My brief said: no booking.");
  assert.equal(fixPrompt(invented, "en"), "Remove this invented detail from the page: city Leipzig. My brief does not name it.");
  for (const row of [changed, missing, broken, invented]) {
    const prompt = fixPrompt(row, "de");
    assert.ok(prompt.length > 20, `German prompt exists for ${row.status}`);
    assert.notEqual(prompt, fixPrompt(row, "en"));
    assert.match(prompt, /^(Stellen Sie|Entfernen Sie)/);
  }
});

test("all card copy has no emoji and passes the plain copy rules", () => {
  const copy = [...strings(KEPT_WORDS), ...strings(KEPT_WORDS.en), ...strings(KEPT_WORDS.de)];
  const all = strings(KEPT_WORDS.en, strings(KEPT_WORDS.de, copy));
  for (const text of all) {
    assert.doesNotMatch(text, /\p{Extended_Pictographic}/u, `emoji in: ${text}`);
    assert.doesNotMatch(text, /\b(?:invalid|please)\b/i, `banned word in: ${text}`);
    assert.ok(!text.includes("!"), `exclamation mark in: ${text}`);
  }
  const { card } = mount();
  const html = "<html><body><p>Haircut 19 EUR. Welcome to Leipzig. Book now.</p></body></html>";
  const report = renderKeptCard(card, { brief: "Haircut 25 EUR. Open Mon-Fri 9-18. No booking.", html, lang: "en" });
  const shown = [card.textContent, ...report.allRows.map((row) => rowText(row, "en")), ...report.allRows.map((row) => fixPrompt(row, "en"))].join(" ");
  assert.doesNotMatch(shown, /\p{Extended_Pictographic}/u);
  assert.doesNotMatch(shown, /\b(?:invalid|please)\b/i);
  assert.equal(KEPT_WORDS.en.fix, "Fix this");
  assert.equal(KEPT_WORDS.de.fix, "Beheben");
});

test("the result page has the hidden card and fills it when a build finishes", async () => {
  const html = await read("docs/result.html");
  const cardAt = html.indexOf("data-kept-card");
  const resultAt = html.indexOf("data-upgrade-result");
  const publishAt = html.indexOf("data-publish-upgrade");
  assert.ok(resultAt > -1 && cardAt > resultAt && cardAt < publishAt, "kept card sits inside the built result");
  assert.match(html, /data-kept-card[^>]*hidden/);
  assert.match(html, /data-kept-title[^>]*>What your page kept</);
  assert.match(html, /data-kept-all/);
  assert.match(html, /data-kept-list/);
  const js = await read("docs/assets/js/result.js");
  assert.match(js, /import \{ renderKeptCard \} from "\.\/kept-card\.js\?v=/);
  assert.match(js, /renderKept\(\);/);
  assert.ok(js.indexOf("renderKept();") > js.indexOf("renderReady(data.html);"), "kept card is filled before the result shows");
  assert.match(js, /onFix: \(prompt\) =>/);
  assert.match(js, /textarea\[name="brief"\]/);
  const css = await read("docs/assets/css/result.css");
  assert.match(css, /\.kept-card\s*\{/);
  assert.match(css, /\.kept-card__row\s*\{[^}]*min-height:\s*44px/s);
  assert.match(css, /\.kept-card__fix\s*\{[^}]*min-height:\s*44px/s);
  assert.match(css, /\.kept-card__list\s*\{[^}]*display:\s*grid/s);
});
