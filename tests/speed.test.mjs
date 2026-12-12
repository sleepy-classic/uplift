import test from "node:test";
import assert from "node:assert/strict";
import { speedChip, speedGain } from "../docs/assets/js/speed.js";

test("a real first-paint gain becomes one short chip", () => {
  assert.equal(speedChip(1200, 800), "0.4 s faster");
  assert.equal(speedChip(2000, 800), "1.2 s faster");
  assert.equal(speedGain(1200, 800), 0.4);
});

test("no number, no chip", () => {
  assert.equal(speedChip(null, 800), "");
  assert.equal(speedChip(1200, null), "");
  assert.equal(speedChip(0, 800), "");
  assert.equal(speedChip("", 800), "");
});

test("a slower page or a gain under one tenth gets no chip", () => {
  assert.equal(speedChip(800, 1200), "");
  assert.equal(speedChip(1200, 1200), "");
  assert.equal(speedChip(1200, 1160), "");
});
