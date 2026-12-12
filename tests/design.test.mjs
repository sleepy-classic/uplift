import test from "node:test";
import assert from "node:assert/strict";
import {
  DISPLAY_FACES, TEXT_FACES, LAYOUTS, MOTIONS, ORDERS, RADII, BORDERS,
  pickDesign, designPairs, contrastRatio, designPasses, combinationKey,
} from "../shared/design.js";
import { BUILD_STYLES, createSite } from "../shared/build.js";

const BRIEF = "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders";
const SALTS = ["look-1", "look-2", "look-3", "look-4", "look-5", "look-7"];

function designFor(style, salt, extra = {}) {
  const base = BUILD_STYLES.find((item) => item.key === style) || BUILD_STYLES[0];
  return pickDesign({ style: base, brief: BRIEF, salt, ...extra });
}

test("the design layer has the full fixed set of axes", () => {
  assert.equal(LAYOUTS.length, 6);
  assert.equal(ORDERS.length, 4);
  assert.equal(MOTIONS.length, 5);
  assert.ok(DISPLAY_FACES.length >= 6);
  assert.ok(TEXT_FACES.length >= 4);
  assert.ok(RADII.length >= 4);
  assert.ok(BORDERS.length >= 3);
});

test("the same words and salt give the same look, a new salt gives a new one", () => {
  const first = designFor("brand", "same");
  const again = designFor("brand", "same");
  const other = designFor("brand", "other");
  assert.equal(first.key, again.key);
  assert.notEqual(first.key, other.key);
});

test("every colour pair passes contrast for every style and many salts", () => {
  for (const style of BUILD_STYLES) {
    for (let index = 0; index < 40; index += 1) {
      const design = designFor(style.key, `salt-${index}`);
      assert.ok(designPasses(design), `${style.key} salt-${index} failed`);
      for (const pair of designPairs(design)) {
        assert.ok(contrastRatio(pair.fg, pair.bg) >= pair.min, `${style.key} ${pair.name}`);
      }
    }
  }
});

test("a recent combination key is never picked again", () => {
  const first = designFor("brand", "clash");
  const second = designFor("brand", "clash", { recentKeys: [first.key] });
  assert.notEqual(first.key, second.key);
  assert.ok(!second.key.includes(first.key));
});

test("a customer brand colour leads the palette", () => {
  const design = designFor("brand", "brand-colour", { seed: "#1f6b4a" });
  assert.equal(design.palette.accent, "#1f6b4a");
  assert.ok(designPasses(design));
});

test("six builds of one style and one brief differ on at least five of seven axes", () => {
  const base = BUILD_STYLES.find((item) => item.key === "brand");
  const designs = [];
  for (let index = 0; index < 6; index += 1) {
    designs.push(pickDesign({
      style: base,
      brief: BRIEF,
      salt: `pair-${index}`,
      recentKeys: designs.map((item) => item.key),
      recentDesigns: designs,
    }));
  }
  const axes = (design) => [
    `${design.hue}:${design.palette.paper}:${design.palette.accent}`,
    design.display,
    design.text,
    design.layout,
    `${design.radius}/${design.border}`,
    design.order.join(","),
    design.motion,
  ];
  for (let a = 0; a < designs.length; a += 1) {
    for (let b = a + 1; b < designs.length; b += 1) {
      const differ = axes(designs[a]).filter((value, index) => value !== axes(designs[b])[index]).length;
      assert.ok(differ >= 5, `pair ${a}/${b} differ on ${differ} axes`);
    }
  }
});

test("createSite stores the design and renders it in the page", () => {
  const first = createSite({ brief: BRIEF, style: "brand", language: "en", salt: "store-1" });
  const again = createSite({ brief: BRIEF, style: "brand", language: "en", salt: "store-1" });
  const other = createSite({ brief: BRIEF, style: "brand", language: "en", salt: "store-2" });
  assert.equal(first.design.key, again.design.key);
  assert.notEqual(first.design.key, other.design.key);
  assert.deepEqual(first.files, again.files);
  assert.notEqual(first.files["assets/style.css"], other.files["assets/style.css"]);
  assert.match(first.files["index.html"], new RegExp(`data-design="${first.design.key}"`));
  assert.match(first.files["index.html"], new RegExp(`<meta name="uplift:design" content="${first.design.key}">`));
  assert.match(first.files["index.html"], new RegExp(`hero--${first.design.layout}`));
  assert.equal(first.design.key, combinationKey(first.design));
});
