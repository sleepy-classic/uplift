import test from "node:test";
import assert from "node:assert/strict";
import { extractFacts, factsFromBrief, FACT_KINDS } from "../shared/facts.js";
import { checkFacts, checkBriefFacts } from "../shared/facts-check.js";

const values = (facts, kind) => facts.filter((fact) => fact.kind === kind).map((fact) => fact.text);
const statusOf = (result, kind) => result.filter((row) => row.kind === kind);

test("barber brief keeps three prices, hours and no booking", () => {
  const brief = "Barber shop. Haircut 25 EUR, beard trim 15 EUR, shave 10 EUR. Open Mon-Fri 9-18. No booking.";
  const facts = extractFacts(brief);
  assert.deepEqual(values(facts, "price"), ["Haircut 25 EUR", "beard trim 15 EUR", "shave 10 EUR"]);
  assert.deepEqual(values(facts, "hours"), ["Mon-Fri 9-18"]);
  assert.deepEqual(values(facts, "do_not"), ["no booking"]);
  for (const fact of facts) {
    assert.deepEqual(Object.keys(fact).sort(), ["kind", "source", "text"]);
    assert.equal(fact.source, "brief");
  }
});

test("bakery brief gives one address, one city and a phone", () => {
  const brief = "Bakery Sommer, Hauptstraße 12, 04109 Leipzig. Tel. 0341 1234567.";
  const facts = extractFacts(brief);
  assert.deepEqual(values(facts, "address"), ["Hauptstraße 12"]);
  assert.deepEqual(values(facts, "city"), ["Leipzig"]);
  assert.deepEqual(values(facts, "phone"), ["0341 1234567"]);
  assert.equal(values(facts, "price").length, 0);
});

test("a prompt plus longer text can be an object or two strings, and an English address keeps its city", () => {
  const joined = extractFacts("Bakery, 12 Main Street, London.", "Phone 020 7946 0958.");
  assert.deepEqual(values(joined, "address"), ["12 Main Street"]);
  assert.deepEqual(values(joined, "city"), ["London"]);
  assert.deepEqual(values(joined, "phone"), ["020 7946 0958"]);
  const object = extractFacts({ prompt: "Haircut 25 EUR.", longer: "Open Mon-Fri 9-18. No booking." });
  assert.deepEqual(values(object, "price"), ["Haircut 25 EUR"]);
  assert.deepEqual(values(object, "hours"), ["Mon-Fri 9-18"]);
  assert.deepEqual(values(object, "do_not"), ["no booking"]);
});

test("EUR and CHF prices keep their own currency", () => {
  const facts = extractFacts("Haircut 25 EUR and beard 30 CHF.");
  assert.deepEqual(values(facts, "price"), ["Haircut 25 EUR", "beard 30 CHF"]);
});

test("German brief extracts prices, hours, phone, address, city and a do-not item", () => {
  const brief = "Bäckerei in Leipzig, Hauptstraße 12, 04109 Leipzig. Brötchen 2,50 EUR. Mo-Fr 6-14 Uhr. Keine Online-Bestellung. Tel. 0341 7654321.";
  const facts = extractFacts(brief);
  assert.deepEqual(values(facts, "price"), ["Brötchen 2,50 EUR"]);
  assert.deepEqual(values(facts, "hours"), ["Mo-Fr 6-14"]);
  assert.deepEqual(values(facts, "phone"), ["0341 7654321"]);
  assert.deepEqual(values(facts, "address"), ["Hauptstraße 12"]);
  assert.deepEqual(values(facts, "city"), ["Leipzig"]);
  assert.deepEqual(values(facts, "do_not"), ["keine online-bestellung"]);
});

test("a brief with no facts returns an empty list", () => {
  assert.deepEqual(extractFacts("A friendly barber shop with a warm welcome."), []);
  assert.deepEqual(extractFacts(""), []);
  assert.deepEqual(extractFacts("   "), []);
  assert.deepEqual(extractFacts(null), []);
  assert.deepEqual(factsFromBrief("Just good haircuts."), []);
  assert.deepEqual([...FACT_KINDS], ["price", "hours", "phone", "email", "address", "city", "do_not"]);
});

test("kept facts pass when the page shows the same values", () => {
  const facts = extractFacts("Haircut 25 EUR, beard trim 15 EUR, shave 10 EUR. Mon-Fri 9-18. No booking.");
  const page = "Haircut 25 EUR. Beard trim 15 EUR. Shave 10 EUR. Open Monday-Friday 9:00-18:00.";
  const result = checkFacts(facts, page);
  assert.equal(result.length, 5);
  assert.ok(result.every((row) => row.status === "kept"));
  assert.deepEqual(result.invented, []);
});

test("a changed price carries the page version and a missing price is named", () => {
  const facts = extractFacts("Haircut 25 EUR, beard trim 15 EUR, shave 10 EUR. Mon-Fri 9-18. No booking.");
  const page = "Haircut 30 EUR. Beard trim 15 EUR. Mon-Fri 9-18. Book now!";
  const result = checkFacts(facts, page);
  const prices = statusOf(result, "price");
  assert.equal(prices[0].status, "changed");
  assert.equal(prices[0].page, "Haircut 30 EUR");
  assert.equal(prices[1].status, "kept");
  assert.equal(prices[2].status, "missing");
  assert.equal(statusOf(result, "hours")[0].status, "kept");
  const avoid = statusOf(result, "do_not")[0];
  assert.equal(avoid.status, "broken");
  assert.match(avoid.page, /book/i);
});

test("no booking stays kept when the page says no booking, and breaks when it shows booking", () => {
  const facts = extractFacts("No booking. No online shop.");
  const safe = checkFacts(facts, "Haircut 25 EUR. No booking needed.");
  assert.ok(safe.every((row) => row.status === "kept"));
  const unsafe = checkFacts(facts, "Haircut 25 EUR. Book now. Visit our online shop.");
  assert.ok(unsafe.every((row) => row.status === "broken"));
});

test("changed hours, phone, email and address keep the page version", () => {
  const brief = "Barber, Hauptstraße 12, 04109 Leipzig. Mon-Fri 9-18. Tel. 0341 1234567. info@barber.de";
  const facts = extractFacts(brief);
  const page = "Nebenstraße 9, 04109 Leipzig. Mon-Fri 10-19. Tel. 0341 999999. hallo@barber.de.";
  const result = checkFacts(facts, page);
  const hours = statusOf(result, "hours")[0];
  assert.equal(hours.status, "changed");
  assert.equal(hours.page, "Mon-Fri 10-19");
  const phone = statusOf(result, "phone")[0];
  assert.equal(phone.status, "changed");
  assert.equal(phone.page, "0341 999999");
  const email = statusOf(result, "email")[0];
  assert.equal(email.status, "changed");
  assert.equal(email.page, "hallo@barber.de");
  const address = statusOf(result, "address")[0];
  assert.equal(address.status, "changed");
  assert.equal(address.page, "Nebenstraße 9");
  assert.equal(statusOf(result, "city")[0].status, "kept");
});

test("an invented city is reported as an invented detail we must fix", () => {
  const facts = extractFacts("Bakery Sommer, Hauptstraße 12, 04109 Leipzig. Tel. 0341 1234567.");
  const page = "Bakery Sommer, Hauptstraße 12, 10115 Berlin. Tel. 0341 1234567.";
  const result = checkFacts(facts, page);
  assert.equal(statusOf(result, "address")[0].status, "kept");
  assert.equal(statusOf(result, "phone")[0].status, "kept");
  assert.equal(statusOf(result, "city")[0].status, "missing");
  assert.deepEqual(result.invented, [{ kind: "city", text: "Berlin", source: "page", status: "invented" }]);
  assert.equal(result.inventedDetails, result.invented);
  assert.equal(result.results, result);
});

test("an invented city is still reported when the page also keeps the brief city", () => {
  const facts = extractFacts("Bakery in Leipzig. Tel. 0341 1234567.");
  const page = "Bakery in Leipzig. We also deliver from Berlin. Tel. 0341 1234567.";
  const result = checkFacts(facts, page);
  assert.equal(statusOf(result, "city")[0].status, "kept");
  assert.deepEqual(result.invented.map((item) => item.text), ["Berlin"]);
});

test("German facts are checked in German and a broken do-not item is caught", () => {
  const facts = extractFacts("Brötchen 2,50 EUR. Mo-Fr 6-14 Uhr. Keine Online-Bestellung.");
  const kept = checkFacts(facts, "Brötchen 2,50 EUR. Mo-Fr 6-14 Uhr.");
  assert.ok(kept.every((row) => row.status === "kept"));
  const broken = checkFacts(facts, "Brötchen 2,50 EUR. Mo-Fr 6-14 Uhr. Jetzt online bestellen!");
  assert.equal(statusOf(broken, "price")[0].status, "kept");
  assert.equal(statusOf(broken, "hours")[0].status, "kept");
  assert.equal(statusOf(broken, "do_not")[0].status, "broken");
});

test("checkBriefFacts is the same function as checkFacts", () => {
  assert.equal(checkBriefFacts, checkFacts);
  const result = checkFacts([], "A page with no brief facts.");
  assert.deepEqual(result, []);
  assert.deepEqual(result.invented, []);
});
