// Uplift — the order of what costs a visitor most.
import test from "node:test";
import assert from "node:assert/strict";

const { biggest, rankOf, RANK_ORDER } = await import("../docs/assets/js/rank.js");

test("unreadable text comes before everything else", () => {
  assert.equal(rankOf("contrast") < rankOf("tap"), true);
  assert.equal(rankOf("tap") < rankOf("viewport"), true);
  assert.equal(rankOf("viewport") < rankOf("alt"), true);
  assert.equal(rankOf("alt") < rankOf("label"), true);
});

test("a missing label is never the biggest problem when a worse one exists", () => {
  const list = [
    { id: "label", text: "Form fields with no label" },
    { id: "alt", text: "Images with no alt text" },
  ];
  assert.equal(biggest(list).id, "alt");
});

test("a phone problem outranks a missing label", () => {
  const list = [
    { id: "label", text: "Form fields with no label" },
    { id: "inputs", text: "Form fields at 16 px or more. Text is 14 px." },
  ];
  assert.equal(biggest(list).id, "inputs");
});

test("a missing label still wins when it is the only problem", () => {
  assert.equal(biggest([{ id: "label", text: "Form fields with no label" }]).id, "label");
});

test("a check we do not know sits at the end", () => {
  assert.equal(rankOf("something-new"), RANK_ORDER.length);
  const list = [
    { id: "something-new", text: "Unknown" },
    { id: "label", text: "Form fields with no label" },
  ];
  assert.equal(biggest(list).id, "label");
});

test("an empty list has no biggest problem", () => {
  assert.equal(biggest([]), null);
  assert.equal(biggest([{ id: "label", text: "" }]), null);
});
