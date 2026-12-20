// Uplift — the live background and scroll reveals, without page words.
import { initStars } from "./stars.js?v=1.51.0";
import { afterFirstPaint } from "./paint.js?v=1.51.0";

export const reduceMotion = () => matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const REVEAL_SELECTOR =
  ".reveal,[data-reveal],.section__head,.compare-head,.faq-head,.design-card,.who-card,.demo-card,.step,.best-item,.plan,.plan-card,.code-line,.offer,.quality,.features,.finding,.plan-line,.research-report,.result-toolbar,.upgrade-progress,.builder";
/** Each block gets the move that helps the eye: headings rise, ledes follow,
 *  cards lift into place and thin rows settle. */
export function revealKind(el) {
  if (el.matches(".lede,.for-band__lede")) return "lede";
  if (el.matches(".h2,.h3,.for-band__title")) return "rise";
  if (el.matches(".step,.offer,.finding,.plan-line,.best-item")) return "row";
  return "lift";
}

/** Expand section heads into heading and lede, and drop nested duplicates. */
export function revealTargets(items) {
  return [...items].flatMap((item) => {
    const heads = item.matches(".section__head,.compare-head,.faq-head,.for-band__head")
      ? [...item.children].filter((c) => c.matches(".h2,.h3,.lede,.for-band__title,.for-band__lede"))
      : [];
    return heads.length ? heads : [item];
  }).filter((item, _, all) => !all.some((other) => other !== item && other.contains(item)));
}

/** Keep only targets below the fold and tag each one with its move. */
export function readyReveals(targets) {
  const items = targets.filter((item) => item.getBoundingClientRect().top > innerHeight);
  for (const item of items) item.dataset.reveal = revealKind(item);
  document.documentElement.classList.add("reveal-ready");
  return items;
}

/** Scroll-driven reveal. Modern engines run it on the compositor through
 *  CSS animation-timeline: view(); older ones get a direct, scroll-glued
 *  transform/opacity fallback. Only transform and opacity ever change. */
export function attachScrollReveal(items) {
  const list = Array.from(items || []).filter((el) => el && el.dataset.revealBound !== "1");
  if (!list.length) return;
  list.forEach((el) => { el.dataset.revealBound = "1"; });
  const still = reduceMotion();
  if (still) {
    list.forEach((el) => el.classList.add("is-in"));
    return;
  }
  if (CSS?.supports?.("animation-timeline: view()")) {
    // The CSS view timeline is glued to scroll position by the browser. Once
    // a block reaches the end, keep it finished so scrolling back up never
    // replays the move.
    for (const el of list) {
      el.onanimationend = (event) => event.target == el && (el.dataset.on = 1);
    }
    return;
  }
  const root = document.documentElement;
  root.classList.add("reveal-fallback");
  const riseFor = (el) => ({ lift: 24, rise: 16 })[el.dataset.reveal] || 10;
  let active = list.slice();
  let frame = 0;
  const update = () => {
    frame = 0;
    const vh = innerHeight || 1;
    const start = vh * 0.94;
    const span = Math.max(1, vh * 0.36);
    const next = [];
    for (const el of active) {
      const rect = el.getBoundingClientRect();
      if (rect.bottom <= 0) {
        el.classList.add("is-in");
        el.style.removeProperty("opacity");
        el.style.removeProperty("transform");
        continue;
      }
      if (rect.top >= start) {
        el.classList.remove("is-in");
        el.style.removeProperty("opacity");
        el.style.removeProperty("transform");
        next.push(el);
        continue;
      }
      const p = Math.min(1, Math.max(0, (start - rect.top) / span));
      if (p >= 1) {
        el.classList.add("is-in");
        el.style.removeProperty("opacity");
        el.style.removeProperty("transform");
        continue;
      }
      el.style.opacity = String(Math.round((0.04 + p * 0.96) * 1000) / 1000);
      el.style.transform = `translate3d(0, ${((1 - p) * riseFor(el)).toFixed(2)}px, 0)`;
      next.push(el);
    }
    active = next;
    if (!active.length) {
      removeEventListener("scroll", schedule);
      removeEventListener("resize", schedule);
    }
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  window.addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule, { passive: true });
  update();
}

export function initReveal() {
  // Measured and bound after the first paint: first style and layout stay
  // small, and nothing on the first screen is hidden or moved.
  afterFirstPaint(() => {
    const items = revealTargets(document.querySelectorAll(REVEAL_SELECTOR));
    if (!items.length) return;
    attachScrollReveal(readyReveals(items));
  });
}

/** The live background on every page: three light layers, one scroll depth,
 *  no frames while the tab is hidden, and a still picture for less motion.
 *  Scroll depth is handled by CSS scroll timelines; no scroll listener or
 *  requestAnimationFrame loop writes background values here. */
export function initAura() {
  const root = document.documentElement;
  if (root.dataset.auraBound === "1") return;
  root.dataset.auraBound = "1";
  const body = document.body;
  const make = (tag, cls) => {
    const el = document.createElement(tag);
    el.className = cls;
    el.setAttribute("aria-hidden", "true");
    return el;
  };
  if (body && !document.querySelector(".aura")) {
    const aura = make("div", "aura");
    for (const name of ["one", "two", "three"]) aura.append(make("span", `aura__${name}`));
    body.prepend(aura);
  }
  const aura = document.querySelector(".aura");
  if (aura) {
    const veil = aura.querySelector(".aura__veil") || make("span", "aura__veil");
    aura.prepend(veil);
    if (!aura.querySelector(".aura__sweep")) aura.append(make("span", "aura__sweep"));
    initStars(aura);
  }
  if (body && !document.querySelector(".scene")) {
    const scene = make("div", "scene");
    scene.append(make("span", "scene__wash"));
    body.prepend(scene);
  }
  if (body && !document.querySelector(".grain")) body.prepend(make("div", "grain"));

  // Scroll depth and the light drift run on CSS scroll timelines in the
  // browser's compositor. No scroll listener and no root custom properties
  // are written here, so a flick never recalculates the whole page.
  const pause = () => {
    root.classList.toggle("is-paused", document.hidden);
  };
  document.addEventListener("visibilitychange", pause);
  pause();
}
