// Uplift — the pricing and build first screens are in the served HTML before
// JavaScript runs, and hydration replaces them once without duplicate content.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseHTML } from "linkedom";
import { hydrateFirstScreen } from "../docs/assets/js/hydrate.js";
import { START, END, buildFirstScreens, renderFirstScreen } from "../scripts/build-first-screen.mjs";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");
const text = (node) => String(node?.textContent || "").replace(/\s+/g, " ").trim();

test("the first-screen build step writes both pages and the served HTML is current", async () => {
  const built = await buildFirstScreens({ write: false });
  assert.deepEqual(built.map((item) => item.name), ["pricing", "build"]);
  for (const item of built) {
    assert.equal(item.changed, false, `${item.name}.html is stale; run npm run build:first-screen`);
  }

  const sample = `<main>\n  ${START}\n  old\n  ${END}\n</main>`;
  const once = renderFirstScreen(sample, "  <h1>New</h1>\n", "sample");
  assert.match(once, /<h1>New<\/h1>/);
  assert.doesNotMatch(once, /old/);
  assert.equal(renderFirstScreen(once, "  <h1>New</h1>\n", "sample"), once, "the build step is stable");
  assert.throws(() => renderFirstScreen("<main></main>", "x", "sample"), /markers/);
  assert.throws(() => renderFirstScreen(`${START}\n${START}\n${END}`, "x", "sample"), /more than one/);
});

test("the served pricing and build HTML carry the real English first screen once", async () => {
  for (const name of ["pricing", "build"]) {
    const html = await read(`docs/${name}.html`);
    const { document } = parseHTML(html);
    const page = document.querySelector(".page[data-first-screen]");
    assert.ok(page, `${name} needs a static first-screen block`);
    assert.equal(document.querySelectorAll("h1").length, 1, `${name} has one H1 in the served HTML`);
    assert.equal(page.querySelectorAll("h1").length, 1);
    assert.ok(page.querySelector("header.site-header"), `${name} has the header`);
    assert.ok(page.querySelector("main#main"), `${name} has the main area`);
    assert.ok(page.querySelector("footer.site-footer"), `${name} has the footer`);
    assert.equal(page.querySelectorAll("script").length, 0, `${name} first screen needs no script`);
    assert.ok(text(page).length > 200, `${name} first screen is real content`);
    assert.match(html, /<script type="module" src="assets\/js\/pages\//, `${name} still loads its live script`);
  }

  const pricing = await read("docs/pricing.html");
  const { document: priceDoc } = parseHTML(pricing);
  const cards = [...priceDoc.querySelectorAll("[data-plan-card]")];
  assert.deepEqual(cards.map((card) => card.getAttribute("data-plan-card")), ["free", "premium", "max"]);
  const expected = { free: "0 €", premium: "24.99 €", max: "49.99 €" };
  for (const card of cards) {
    const key = card.getAttribute("data-plan-card");
    const price = card.querySelectorAll(`[data-copy="plan.${key}.price"]`);
    assert.equal(price.length, 1, `${key} has one plan price`);
    assert.equal(text(price[0]), expected[key]);
  }
  assert.equal((pricing.match(/data-copy="plan\.(?:free|premium|max)\.price"/g) || []).length, 3);
  assert.match(text(priceDoc.querySelector(".pricing-lede")), /No card, no checkout and no trial today/);

  const build = await read("docs/build.html");
  const { document: buildDoc } = parseHTML(build);
  const buildText = text(buildDoc.querySelector(".page[data-first-screen]"));
  for (const label of ["The brief", "Style", "Colour seed", "Logo or picture", "Build it", "Without an account"]) {
    assert.ok(buildText.includes(label), `build first screen includes ${label}`);
  }
  assert.equal(buildDoc.querySelectorAll("[data-builder]").length, 1);
  assert.ok(buildDoc.querySelector('label[for="build-brief"]'));
});

test("hydration replaces the static first screen once and keeps exactly one H1", async () => {
  for (const [name, marker] of [["pricing", "[data-plan-card]"], ["build", "[data-builder]"]]) {
    const { document } = parseHTML(await read(`docs/${name}.html`));
    const mount = document.querySelector(".page[data-first-screen]");
    const oldH1 = document.querySelector("h1");
    const childCount = mount.children.length;
    const h1Text = text(oldH1);
    const markerCount = document.querySelectorAll(marker).length;

    hydrateFirstScreen(document);
    assert.equal(document.querySelectorAll(".page[data-first-screen]").length, 0);
    assert.ok(document.querySelector(".page[data-hydrated='true']"));
    assert.equal(document.querySelectorAll("h1").length, 1);
    assert.equal(text(document.querySelector("h1")), h1Text);
    assert.notEqual(document.querySelector("h1"), oldH1, "live nodes replace the static nodes once");
    assert.equal(document.querySelector(".page").children.length, childCount);
    assert.equal(document.querySelectorAll(marker).length, markerCount);

    hydrateFirstScreen(document);
    assert.equal(document.querySelectorAll("h1").length, 1, `${name} never duplicates content`);
  }
});
