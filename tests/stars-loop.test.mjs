// Uplift — the star loop under a fake canvas and clock. It checks the real
// behaviour: ratio cap, about 30 paints a second on a 120 Hz clock, the stop
// when the canvas leaves view or the tab hides, and one still frame for less
// motion.
import test from "node:test";
import assert from "node:assert/strict";
import { initStars } from "../docs/assets/js/stars.js";

const SAVED_KEYS = ["window", "document", "performance", "IntersectionObserver"];

function createHarness({ dpr = 3, reduced = false, hidden = false, width = 390, height = 844 } = {}) {
  const saved = {};
  for (const key of SAVED_KEYS) saved[key] = Object.getOwnPropertyDescriptor(globalThis, key);

  const calls = { clear: 0, drawImage: 0 };
  const raf = new Map();
  const observers = [];
  const listeners = { window: new Map(), document: new Map() };
  let nextRaf = 1;
  let now = 0;
  let mainCanvas = null;

  const ctx = {
    globalAlpha: 1,
    fillStyle: "",
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect() {},
    setTransform() {},
    clearRect() { calls.clear += 1; },
    drawImage() { calls.drawImage += 1; },
    beginPath() {},
    arc() {},
    fill() {},
  };
  const makeCanvas = () => ({
    width: 0,
    height: 0,
    className: "",
    setAttribute() {},
    getContext: () => ctx,
  });

  const doc = {
    documentElement: { dataset: {} },
    body: { firstElementChild: null, insertBefore() {} },
    hidden,
    querySelector(selector) {
      if (selector === ".aura__stars") return mainCanvas;
      return null;
    },
    createElement(tag) {
      const canvas = makeCanvas();
      if (tag === "canvas" && !mainCanvas) mainCanvas = canvas;
      return canvas;
    },
    addEventListener(type, callback) {
      listeners.document.set(type, callback);
    },
  };

  const win = {
    devicePixelRatio: dpr,
    innerWidth: width,
    innerHeight: height,
    scrollY: 0,
    matchMedia: (query) => ({
      matches: query.includes("reduced-motion") ? reduced : false,
      addEventListener() {},
    }),
    addEventListener(type, callback) {
      listeners.window.set(type, callback);
    },
    requestAnimationFrame(callback) {
      const id = nextRaf;
      nextRaf += 1;
      raf.set(id, callback);
      return id;
    },
    cancelAnimationFrame(id) {
      raf.delete(id);
    },
    setTimeout() { return 0; },
    clearTimeout() {},
  };

  class FakeIntersectionObserver {
    constructor(callback, options) {
      this.callback = callback;
      this.options = options;
      observers.push(this);
    }
    observe(target) { this.target = target; }
    disconnect() {}
  }
  win.IntersectionObserver = FakeIntersectionObserver;

  const define = (key, value) => Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  define("window", win);
  define("document", doc);
  define("performance", { now: () => now });
  define("IntersectionObserver", FakeIntersectionObserver);

  const tick = (ms) => {
    now = ms;
    const pending = [...raf.values()];
    raf.clear();
    for (const callback of pending) callback(ms);
  };
  const fire = (target, type) => listeners[target].get(type)?.();
  const restore = () => {
    for (const key of SAVED_KEYS) {
      if (saved[key]) Object.defineProperty(globalThis, key, saved[key]);
      else delete globalThis[key];
    }
  };

  initStars({});
  return {
    canvas: mainCanvas,
    calls,
    doc,
    win,
    raf,
    observers,
    tick,
    fire,
    restore,
  };
}

test("the canvas ratio is capped at 1.5 even when the phone reports 3", () => {
  const harness = createHarness({ dpr: 3, width: 390, height: 844 });
  try {
    assert.equal(harness.canvas.width, Math.round(390 * 1.5));
    assert.equal(harness.canvas.height, Math.round(844 * 1.5));
  } finally {
    harness.restore();
  }
});

test("a 120 Hz clock paints about 30 frames a second", () => {
  const harness = createHarness();
  try {
    const observer = harness.observers[0];
    assert.ok(observer, "the canvas is observed");
    assert.equal(harness.raf.size, 0, "nothing paints before the canvas is visible");
    observer.callback([{ isIntersecting: true }]);
    assert.equal(harness.raf.size, 1);

    for (let i = 1; i <= 120; i += 1) harness.tick(i * (1000 / 120));
    assert.ok(harness.calls.clear >= 28 && harness.calls.clear <= 32, `painted ${harness.calls.clear} frames in one second`);
    assert.ok(harness.calls.drawImage >= 110 * 28, "the frame still draws the stars");
  } finally {
    harness.restore();
  }
});

test("the loop stops when the canvas leaves view or the page is hidden", () => {
  const harness = createHarness();
  try {
    const observer = harness.observers[0];
    observer.callback([{ isIntersecting: true }]);
    harness.tick(10);
    const before = harness.calls.clear;
    assert.ok(before > 0);

    observer.callback([{ isIntersecting: false }]);
    assert.equal(harness.raf.size, 0, "off-screen stops the loop");
    harness.tick(1000);
    assert.equal(harness.calls.clear, before, "an off-screen canvas does not paint");

    observer.callback([{ isIntersecting: true }]);
    assert.equal(harness.raf.size, 1);
    harness.doc.hidden = true;
    harness.fire("document", "visibilitychange");
    assert.equal(harness.raf.size, 0, "a hidden page stops the loop");
    harness.tick(2000);
    assert.equal(harness.calls.clear, before, "a hidden page does not paint");

    harness.doc.hidden = false;
    harness.fire("document", "visibilitychange");
    assert.equal(harness.raf.size, 1, "the loop resumes when the page is visible again");
  } finally {
    harness.restore();
  }
});

test("reduced motion paints one complete still frame and schedules no loop", () => {
  const harness = createHarness({ reduced: true });
  try {
    const observer = harness.observers[0];
    observer.callback([{ isIntersecting: true }]);
    assert.equal(harness.raf.size, 0, "no animation loop runs");
    assert.equal(harness.calls.clear, 1, "one still frame paints");
    assert.ok(harness.calls.drawImage >= 110, "the still frame has the stars");
    harness.tick(1000);
    assert.equal(harness.calls.clear, 1, "the still frame stays painted");
  } finally {
    harness.restore();
  }
});
