// Uplift — first-visit tour: one showing, a skip that stays, a restart, and the words.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CARD_TEXT, TOUR_KEY, createTourState, tourEnabled } from "../docs/assets/js/tour.js";

function fakeStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
  };
}

test("the tour shows on the first visit and not on the next", () => {
  const storage = fakeStorage();
  const first = createTourState(storage, "");
  assert.equal(first.canShow(), true);
  first.done();
  assert.equal(first.canShow(), false);
  assert.equal(storage.getItem(TOUR_KEY), "1");
  assert.equal(createTourState(storage, "").canShow(), false);
});

test("skip stays skipped in this browser", () => {
  const storage = fakeStorage();
  const tour = createTourState(storage, "");
  tour.done();
  assert.equal(createTourState(storage, "").canShow(), false);
  assert.equal(createTourState(storage, "?lang=en").canShow(), false);
});

test("the footer link starts the tour again after a skip", () => {
  const storage = fakeStorage({ [TOUR_KEY]: "1" });
  const tour = createTourState(storage, "");
  assert.equal(tour.canShow(), false);
  assert.equal(tour.restart(), true);
  assert.equal(tour.canShow(), true);
  tour.done();
  assert.equal(tour.canShow(), false);
});

test("?tour=off never shows the tour, even on a restart", () => {
  const storage = fakeStorage();
  assert.equal(tourEnabled("?tour=off"), false);
  const tour = createTourState(storage, "?tour=off");
  assert.equal(tour.canShow(), false);
  assert.equal(tour.restart(), false);
  assert.equal(tour.canShow(), false);
});

test("the three card texts are exact, in both languages", () => {
  assert.equal(CARD_TEXT.en.address, "Put your address in. It reads the page, not your account.");
  assert.equal(CARD_TEXT.en.style, "Pick a look. You can try another one.");
  assert.equal(CARD_TEXT.en.price, "Free to look. 19 EUR to keep the code.");
  assert.equal(CARD_TEXT.de.address, "Tragen Sie Ihre Adresse ein. Wir lesen die Seite, nicht Ihr Konto.");
  assert.equal(CARD_TEXT.de.style, "Wählen Sie einen Look. Sie können einen anderen probieren.");
  assert.equal(CARD_TEXT.de.price, "Ansehen kostenlos. 19 EUR für den Code.");
});

test("the tour has Next, Skip, the keyboard path and reduced motion", () => {
  const source = readFileSync(new URL("../docs/assets/js/tour.js", import.meta.url), "utf8");
  assert.match(source, /data-tour-next/);
  assert.match(source, /data-tour-skip/);
  assert.match(source, /event\.key === "Escape"/);
  assert.match(source, /event\.key === "ArrowRight"/);
  assert.match(source, /event\.key === "ArrowLeft"/);
  assert.match(source, /event\.key === "Enter"/);
  assert.match(source, /prefers-reduced-motion/);
  assert.match(source, /scrollIntoView/);
  const css = readFileSync(new URL("../docs/assets/css/tour.css", import.meta.url), "utf8");
  assert.match(css, /pointer-events: none/);
  assert.match(css, /\.tour__card \{[\s\S]*pointer-events: auto/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});

test("the home page carries the footer link and the tour styles", () => {
  const html = readFileSync(new URL("../docs/index.html", import.meta.url), "utf8");
  assert.match(html, /data-tour-restart/);
  assert.match(html, /tour\.min\.css\?v=1\.48\.6/);
  assert.match(html, /data-i18n="tour\.link">First time here\?</);
});
