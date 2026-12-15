// Uplift — the words in the rebuilt page. Never invent a fact.
import test from "node:test";
import assert from "node:assert/strict";
import { buildHeadline, cleanParagraph, fillerIn, guardPlan, ownerText, unsupportedClaim } from "../shared/copy-guard.js";

const BAKERY = {
  lang: "en",
  h1: "Your local family bakery since 1993",
  title: "Stonehouse Bakery",
  siteName: "Stonehouse Bakery - Taste the tradition!",
  description: "Discover Stonehouse Bakery, your destination for freshly baked artisan bread, pastries, and more in Loftus, Saltburn, Skelton and Marske. Taste the tradition!",
  paragraphs: [],
  sections: [{ heading: "Supplies", paragraphs: ["We supply bread to shops in Loftus."] }],
  addressLines: ["Unit 3 Lantsbery Drive", "TS13 4QZ"],
};

const PLUMBER = {
  lang: "en",
  h1: "Advanced Plumbing & Leak Detection",
  title: "Plumber in Ventura, CA | Advanced Plumbing",
  siteName: "Advanced Plumbing",
  description: "Advanced Plumbing & Leak Detection is the company that locals in the Ventura, California, area call.",
  paragraphs: [],
  sections: [{ heading: "About", paragraphs: ["We provide commercial and residential plumbing services."] }],
  addressLines: [],
};

test("the bakery headline is built from the owner's own words, in what for who in where shape", () => {
  const out = buildHeadline(BAKERY);
  assert.equal(out.text, "Family bakery in Loftus since 1993");
  assert.equal(out.kind, "built");
  assert.deepEqual(out.parts, [
    { text: "Family bakery", from: "their headline" },
    { text: " in Loftus", from: "their description" },
    { text: " since 1993", from: "their headline" },
  ]);
});

test("the plumber headline comes from their own page title", () => {
  const out = buildHeadline(PLUMBER);
  assert.equal(out.text, "Plumber in Ventura, CA");
  assert.equal(out.kind, "built");
  assert.equal(out.parts[0].from, "their page title");
  assert.equal(out.parts[1].from, "their page title");
});

test("every word in a built headline is on the owner's page", () => {
  for (const page of [BAKERY, PLUMBER]) {
    const source = ownerText(page).toLowerCase();
    const out = buildHeadline(page);
    for (const word of out.text.toLowerCase().match(/[a-zà-ÿ0-9&']+/g) || []) {
      assert.ok(source.includes(word), `${word} is on the page`);
    }
  }
});

test("a page with no usable headline keeps its own headline word for word", () => {
  const page = {
    h1: "Welcome",
    title: "Home | Smith & Sons",
    siteName: "Smith & Sons",
    description: "",
    paragraphs: [],
    sections: [],
    addressLines: [],
  };
  const out = buildHeadline(page);
  assert.equal(out.kind, "original");
  assert.equal(out.text, "Welcome");
  assert.equal(out.parts[0].from, "their headline, word for word");
});

test("a page with no headline at all keeps its title, not a new line", () => {
  const page = { h1: "", title: "Smith & Sons", siteName: "Smith & Sons", description: "", paragraphs: [], sections: [], addressLines: [] };
  const out = buildHeadline(page);
  assert.equal(out.kind, "original");
  assert.equal(out.text, "Smith & Sons");
});

test("a page with nothing keeps an empty headline rather than a made-up one", () => {
  const out = buildHeadline({ h1: "", title: "", siteName: "", host: "", description: "", paragraphs: [], sections: [], addressLines: [] });
  assert.equal(out.kind, "original");
  assert.equal(out.text, "");
  assert.deepEqual(out.parts, []);
});

test("a headline that is only the brand name is not used as what they do", () => {
  const page = { h1: "Advanced Plumbing & Leak Detection", title: "Advanced Plumbing", siteName: "Advanced Plumbing", description: "We fix pipes.", paragraphs: [], sections: [], addressLines: [] };
  const out = buildHeadline(page);
  assert.equal(out.kind, "original");
  assert.equal(out.text, "Advanced Plumbing & Leak Detection");
});

test("the head of the list: who they serve is added only when the page names them", () => {
  const page = { ...PLUMBER, title: "Plumber in Ventura, CA", h1: "Plumbing", description: "Emergency plumbing for families in Ventura, CA." };
  const out = buildHeadline(page);
  assert.equal(out.text, "Plumber for families in Ventura, CA");
  assert.equal(out.parts[1].from, "their description");
});

test("filler is found and dropped from the first paragraph", () => {
  assert.deepEqual(fillerIn("A trusted, passionate team"), ["trusted", "passionate"]);
  assert.deepEqual(fillerIn("We pride ourselves on high quality work"), ["high quality", "we pride ourselves"]);
  const intro = "We are a trusted, passionate team dedicated to high quality work. We bake fresh bread every morning in our shop.";
  assert.equal(cleanParagraph(intro, BAKERY), "We bake fresh bread every morning in our shop.");
});

test("a claim the page cannot back is dropped", () => {
  const text = "We are the best in the region. We serve hundreds of happy customers. We bake bread every morning.";
  assert.equal(cleanParagraph(text, BAKERY), "We bake bread every morning.");
  assert.equal(unsupportedClaim("We are award-winning bakers.", ownerText(BAKERY)), true);
  assert.equal(unsupportedClaim("We have 25 years of experience.", ownerText(BAKERY)), true);
});

test("a number that is on the page stays; one that is not is dropped", () => {
  assert.equal(unsupportedClaim("We have baked since 1993.", ownerText(BAKERY)), false);
  assert.equal(unsupportedClaim("We have baked since 1985.", ownerText(BAKERY)), true);
  const text = "We serve 400 shops. We have baked since 1993.";
  assert.equal(cleanParagraph(text, BAKERY), "We have baked since 1993.");
});

test("the sentence that answers what and where moves to the top, the rest stays", () => {
  const intro = "Taste the tradition! We bake artisan bread in Loftus every morning. Come in for a coffee.";
  const out = cleanParagraph(intro, BAKERY, ["bakery", "Loftus"]);
  assert.equal(out, "We bake artisan bread in Loftus every morning. Taste the tradition! Come in for a coffee.");
});

test("a plain plumber stays plain: no new words are added to the intro", () => {
  const plain = "We fix leaking taps. We come out the same day.";
  const out = cleanParagraph(plain, PLUMBER);
  assert.equal(out, plain);
});

test("guardPlan replaces the headline with the owner's own, and keeps the rest", () => {
  const plan = {
    h1: "Trusted Plumbing Experts You Can Count On",
    intro: "We are a passionate team dedicated to comprehensive plumbing. We fix leaking taps the same day.",
    sections: [{ heading: "Services", paragraphs: ["We are the best in Ventura County. We repair water heaters."] }],
    cta: "Call us",
  };
  const out = guardPlan(plan, PLUMBER);
  assert.equal(out.h1, "Plumber in Ventura, CA");
  assert.equal(out.intro, "We fix leaking taps the same day.");
  assert.deepEqual(out.sections, [{ heading: "Services", paragraphs: ["We repair water heaters."] }]);
  assert.equal(out.cta, "Call us");
});

test("a rebuild of a page with no usable headline keeps the model's headline out of the page", () => {
  const page = { h1: "Welcome", title: "", siteName: "", description: "", paragraphs: [], sections: [], addressLines: [] };
  const out = guardPlan({ h1: "Best Bakery In Town", intro: "Fresh bread daily.", sections: [] }, page);
  assert.equal(out.h1, "Welcome");
});
