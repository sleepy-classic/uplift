// Uplift — landing page: scene, categories, examples, small features, intake.
import { COMMUNITY_URL, VERSION } from "./config.js?v=1.4.0";
import {
  initTheme,
  initReveal,
  initWaitlist,
  initAura,
  initMagnetic,
  initScrollScene,
  initGlassLit,
  initTilt,
  initCatbar,
  initTicker,
  progressStart,
  registerServiceWorker,
} from "./ui.js?v=1.4.0";
import { initAllCompare } from "./slider.js?v=1.4.0";
import { initLanguage, t } from "./i18n.js?v=1.4.0";
import { demoUrl, initDesigns } from "./design.js?v=1.4.0";

initLanguage();
initTheme();
initReveal();
initWaitlist();
initAllCompare();
initDesigns();
initAura();
initMagnetic();
initScrollScene();
initGlassLit();
initTilt();
initCatbar();
initTicker();
registerServiceWorker();

/* ---------- Hero: checks counter, once ---------- */
function initCounter() {
  const node = document.querySelector("[data-checks-count]");
  if (!node) return;
  const total = Number(node.getAttribute("data-total")) || 12;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    node.textContent = String(total);
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const p = Math.min((now - start) / 900, 1);
    node.textContent = String(Math.round(total * (1 - (1 - p) ** 3)));
    if (p < 1) window.requestAnimationFrame(step);
  };
  window.requestAnimationFrame(step);
}
initCounter();

/* ---------- Designs: coarse / fine filter ---------- */
function initFilter() {
  const group = document.querySelector("[data-design-filter]");
  if (!group) return;
  const buttons = Array.from(group.querySelectorAll("[data-filter]"));
  const cards = Array.from(document.querySelectorAll(".design-card[data-design]"));
  if (!buttons.length || !cards.length) return;
  const apply = (value) => {
    for (const button of buttons) {
      button.setAttribute("aria-pressed", button.getAttribute("data-filter") === value ? "true" : "false");
    }
    for (const card of cards) {
      card.hidden = value !== "all" && card.getAttribute("data-weight") !== value;
    }
  };
  for (const button of buttons) {
    button.addEventListener("click", () => apply(button.getAttribute("data-filter")));
  }
}
initFilter();

/* ---------- Examples: one slider, three honest pairs, split view ---------- */
function initExamples() {
  const tabs = Array.from(document.querySelectorAll("[data-example]"));
  const examples = document.querySelector(".examples");
  const before = document.querySelector("[data-demo-before]");
  const after = document.querySelector("[data-demo-after]");
  const caption = document.querySelector("[data-example-caption]");
  const open = document.querySelector("[data-open-demo]");
  const toggle = document.querySelector("[data-compare-toggle]");
  const split = document.querySelector("[data-split]");
  const splitBefore = document.querySelector("[data-split-before]");
  const splitAfter = document.querySelector("[data-split-after]");
  if (!tabs.length || !before || !after) return;

  let active = tabs.find((tab) => tab.getAttribute("aria-selected") === "true") || tabs[0];

  const setCaption = () => {
    if (!caption || !active) return;
    const key = active.getAttribute("data-caption");
    if (key) caption.textContent = t(key);
  };

  const syncSplit = () => {
    if (!active || !splitBefore || !splitAfter) return;
    const beforeSrc = active.getAttribute("data-before");
    const afterSrc = active.getAttribute("data-after");
    if (beforeSrc) splitBefore.src = beforeSrc;
    if (afterSrc) {
      splitAfter.setAttribute("data-src", afterSrc);
      splitAfter.src = demoUrl(afterSrc);
    }
  };

  const setOpen = () => {
    if (!open || !active) return;
    const demo = active.getAttribute("data-demo");
    if (demo) open.href = demo;
  };

  const select = (tab, focus = false) => {
    active = tab;
    for (const item of tabs) {
      const on = item === tab;
      item.setAttribute("aria-selected", on ? "true" : "false");
      item.tabIndex = on ? 0 : -1;
    }
    before.src = tab.getAttribute("data-before");
    const base = tab.getAttribute("data-after");
    after.setAttribute("data-src", base);
    after.src = demoUrl(base);
    syncSplit();
    setCaption();
    setOpen();
    if (focus) tab.focus();
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", (event) => {
      let next = null;
      if (event.key === "ArrowRight") next = tabs[(index + 1) % tabs.length];
      else if (event.key === "ArrowLeft") next = tabs[(index - 1 + tabs.length) % tabs.length];
      else if (event.key === "Home") next = tabs[0];
      else if (event.key === "End") next = tabs[tabs.length - 1];
      if (!next) return;
      event.preventDefault();
      select(next, true);
    });
  });

  if (toggle && split) {
    toggle.addEventListener("click", () => {
      const on = toggle.getAttribute("aria-pressed") !== "true";
      toggle.setAttribute("aria-pressed", on ? "true" : "false");
      split.hidden = !on;
      examples?.classList.toggle("is-split", on);
      if (on) syncSplit();
    });
  }

  setCaption();
  setOpen();
  document.addEventListener("uplift:lang", setCaption);
}
initExamples();

/* ---------- How it works: a short player that steps itself ---------- */
function initPlayer() {
  const player = document.querySelector("[data-player]");
  if (!player) return;
  const steps = Array.from(player.querySelectorAll("[data-step]"));
  const bar = player.querySelector("[data-player-bar]");
  if (!steps.length) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let index = 0;
  let timer = 0;
  let visible = false;

  const schedule = () => {
    window.clearTimeout(timer);
    if (reduce || !visible) return;
    timer = window.setTimeout(() => set(index + 1), 4200);
  };
  const set = (next, restart = true) => {
    index = (next + steps.length) % steps.length;
    steps.forEach((step, i) => step.setAttribute("aria-pressed", i === index ? "true" : "false"));
    if (bar) bar.style.transform = `scaleX(${(index + 1) / steps.length})`;
    if (restart) schedule();
  };

  steps.forEach((step, i) => step.addEventListener("click", () => set(i)));
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting || false;
        if (visible) schedule();
        else window.clearTimeout(timer);
      },
      { threshold: 0.3 },
    );
    observer.observe(player);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) window.clearTimeout(timer);
    else schedule();
  });
  set(0, false);
}
initPlayer();

/* ---------- Community link lives in config.js ---------- */
for (const link of document.querySelectorAll("[data-community]")) {
  if (COMMUNITY_URL) link.href = COMMUNITY_URL;
}

/* ---------- Intake ---------- */
const form = document.querySelector("[data-intake]");
if (form) {
  const input = form.querySelector('input[name="url"]');
  const message = form.querySelector("[data-intake-msg]");
  const button = form.querySelector("button[type='submit']");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = (input?.value || "").trim();
    if (!value) {
      if (message) message.textContent = t("hero.empty");
      input?.focus();
      return;
    }
    if (message) message.textContent = "";
    if (button) {
      button.disabled = true;
      progressStart();
    }
    window.location.href = `result.html#u=${encodeURIComponent(value)}`;
  });
}

document.querySelectorAll("[data-version]").forEach((node) => {
  node.textContent = VERSION;
});
