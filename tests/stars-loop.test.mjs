// Uplift — the star field under a fake canvas. One paint at init, a ratio cap
// of 1.25, a phone count, a wide count, a repaint when the theme flips and no
// animation loop or visibility listener to keep running.
import test from "node:test";
import assert from "node:assert/strict";
import { initStars } from "../docs/assets/js/stars.js";

const SAVED_KEYS = ["window", "document"];

function createHarness({ dpr = 3, reduced = false, width = 390, height = 844, theme = "" } = {}) {
  const saved = {};
  for (const key of SAVED_KEYS) saved[key] = Object.getOwnPropertyDescriptor(globalThis, key);

  const calls = { clear: 0, drawImage: 0, fillStyle: [] };
  const raf = [];
  const listeners = { window: new Map(), document: new Map() };
  let mainCanvas = null;
  let now = 0;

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
    fill() { calls.fillStyle.push(this.fillStyle); },
  };
  const makeCanvas = () => ({
    width: 0,
    height: 0,
    className: "",
    setAttribute() {},
    getContext: () => ctx,
  });

  const doc = {
    documentElement: { dataset: theme ? { theme } : {} },
    body: { firstElementChild: null, insertBefore() {} },
    hidden: false,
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
      raf.push(callback);
      return raf.length;
    },
    cancelAnimationFrame() {},
    setTimeout() { return 0; },
    clearTimeout() {},
  };

  const define = (key, value) => Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  define("window", win);
  define("document", doc);

  const fire = (target, type) => listeners[target].get(type)?.();
  const restore = () => {
    for (const key of SAVED_KEYS) {
      if (saved[key]) Object.defineProperty(globalThis, key, saved[key]);
      else delete globalThis[key];
    }
  };

  initStars({});
  return { canvas: mainCanvas, calls, doc, win, raf, listeners, fire, restore, tick: (ms) => { now = ms; } };
}

test("the canvas ratio is capped at 1.25 even when the phone reports 3", () => {
  const harness = createHarness({ dpr: 3, width: 390, height: 844 });
  try {
    assert.equal(harness.canvas.width, Math.round(390 * 1.25));
    assert.equal(harness.canvas.height, Math.round(844 * 1.25));
  } finally {
    harness.restore();
  }
});

test("the phone field is painted once with 56 points and no frame loop", () => {
  const harness = createHarness({ width: 390, height: 844 });
  try {
    assert.equal(harness.calls.clear, 1, "one complete paint at init");
    assert.equal(harness.calls.drawImage, 56, "one glow sprite per phone point");
    assert.equal(harness.calls.fillStyle.length, 56, "one bright core per phone point");
    assert.equal(harness.raf.length, 0, "nothing is scheduled for the next frame");
    assert.equal(harness.listeners.window.has("scroll"), false, "no scroll painter");
    assert.equal(harness.listeners.document.has("visibilitychange"), false, "no visibility loop");
    harness.tick(5000);
    assert.equal(harness.calls.clear, 1, "time passing repaints nothing");
  } finally {
    harness.restore();
  }
});

test("a wide screen gets 120 points and a theme flip repaints once", () => {
  const harness = createHarness({ width: 1280, height: 900 });
  try {
    assert.equal(harness.calls.drawImage, 120);
    assert.equal(harness.calls.clear, 1);
    assert.ok(harness.calls.fillStyle.includes("rgb(246,222,168)"), "dark theme uses the warm gold core");
    harness.doc.documentElement.dataset.theme = "light";
    harness.fire("document", "uplift:theme");
    assert.equal(harness.calls.clear, 2, "the light theme paints one new frame");
    assert.equal(harness.calls.drawImage, 240);
    assert.ok(harness.calls.fillStyle.slice(-120).includes("rgb(110,68,16)"), "light theme uses the deeper ink gold");
  } finally {
    harness.restore();
  }
});

test("reduced motion still gets the one complete static frame", () => {
  const harness = createHarness({ reduced: true });
  try {
    assert.equal(harness.calls.clear, 1);
    assert.equal(harness.calls.drawImage, 56);
    assert.equal(harness.raf.length, 0, "no animation loop runs");
    harness.tick(1000);
    assert.equal(harness.calls.clear, 1, "the still frame stays painted");
  } finally {
    harness.restore();
  }
});

test("a theme without a canvas gets no duplicate canvas", () => {
  const harness = createHarness();
  try {
    initStars({});
    assert.equal(harness.calls.clear, 1, "the second call sees .aura__stars and stops");
  } finally {
    harness.restore();
  }
});
