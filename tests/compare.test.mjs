import test from "node:test";
import assert from "node:assert/strict";
import {
  KEY_STEP,
  SHIFT_STEP,
  clampSplit,
  compareMode,
  nextSplit,
  scrollSplit,
  splitFromPointer,
} from "../docs/lib/compare.js";

test("the handle sits where the pointer is", () => {
  const rect = { left: 100, width: 400 };
  assert.equal(splitFromPointer(300, rect), 50);
  assert.equal(splitFromPointer(100, rect), 0);
  assert.equal(splitFromPointer(500, rect), 100);
  assert.equal(splitFromPointer(-500, rect), 0);
  assert.equal(splitFromPointer(900, rect), 100);
});

test("a missing or empty rect keeps the handle in the middle", () => {
  assert.equal(splitFromPointer(200, null), 50);
  assert.equal(splitFromPointer(200, { left: 0, width: 0 }), 50);
  assert.equal(splitFromPointer(Number.NaN, { left: 0, width: 400 }), 50);
});

test("the arrow keys move the handle by five", () => {
  assert.equal(KEY_STEP, 5);
  assert.equal(nextSplit(50, "ArrowRight"), 55);
  assert.equal(nextSplit(50, "ArrowLeft"), 45);
  assert.equal(nextSplit(0, "ArrowLeft"), 0);
  assert.equal(nextSplit(100, "ArrowRight"), 100);
});

test("Shift moves by ten and Home and End jump to the ends", () => {
  assert.equal(SHIFT_STEP, 10);
  assert.equal(nextSplit(50, "ArrowRight", { shift: true }), 60);
  assert.equal(nextSplit(50, "ArrowLeft", { shift: true }), 40);
  assert.equal(nextSplit(50, "Home"), 0);
  assert.equal(nextSplit(50, "End"), 100);
  assert.equal(nextSplit(50, "Tab"), 50);
});

test("the split is always between 0 and 100", () => {
  assert.equal(clampSplit(-20), 0);
  assert.equal(clampSplit(180), 100);
  assert.equal(clampSplit("45"), 45);
  assert.equal(clampSplit("nope"), 50);
});

test("scrolling drifts a little and returns to the middle", () => {
  assert.equal(scrollSplit(0), 42);
  assert.equal(scrollSplit(0.5), 50);
  assert.equal(scrollSplit(1), 58);
  assert.equal(Math.abs(scrollSplit(0.2) - 50) <= 8, true);
  assert.equal(scrollSplit(-3), 42);
});

test("one missing picture means one picture and no handle", () => {
  assert.equal(compareMode({ before: true, after: true }), "split");
  assert.equal(compareMode({ before: true, after: false }), "single-before");
  assert.equal(compareMode({ before: false, after: true }), "single-after");
  assert.equal(compareMode({ before: false, after: false }), "none");
  assert.equal(compareMode(), "none");
});
