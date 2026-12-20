// Uplift — landing page: scene, categories, examples, small features, intake.
import { COMMUNITY_URL, VERSION } from "./config.js?v=1.51.0";
import { categoryFromSearch, rememberCategory, storedCategory, withCategory } from "./categories.js?v=1.51.0";
import { getSession } from "./auth.js?v=1.51.0";
import { initInstall } from "./install.js?v=1.51.0";
// The home page shows its own copy. The file comes with this script, so the
// first headline never waits for a second round trip.
import { HOME_WORDS as EN_HOME } from "./i18n-en-home.js?v=1.51.0";
import "./support.js?v=1.51.0";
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
} from "./ui.js?v=1.51.0";
import { initAllCompare } from "./slider.js?v=1.51.0";
import { addStrings, initLanguage, t, translationsReady } from "./i18n.js?v=1.51.0";

addStrings({ en: EN_HOME });
import { demoUrl, initDesigns } from "./design.js?v=1.51.0";
import { initPageView } from "./stats.js?v=1.51.0";
import { initSettings } from "./settings.js?v=1.51.0";
import { initTour } from "./tour.js?v=1.51.0";
import { initWords } from "./live.js?v=1.51.0";
import { afterFirstPaint, paintFirst } from "./paint.js?v=1.51.0";

// Only what the first screen needs runs before paint. Everything else waits
// until the browser has painted the hero, so first paint is not delayed.
initLanguage();
void translationsReady().then(() => initWords(document.querySelector(".hero h1")));
initTheme();
initAura();
initReveal();
initScrollScene();
afterFirstPaint(() => {
  void initSettings();
  initPageView();
  initWaitlist();
  initAllCompare();
  initDesigns();
  initMagnetic();
  initGlassLit();
  initTilt();
  initCatbar();
  initTicker();
  initInstall();
  initTour();
  registerServiceWorker();
  void showMySites();
  initCounter();
  initFilter();
  initExamples();
  initPlayer();
});

async function showMySites() {
  const links = [...document.querySelectorAll("[data-my-sites]")];
  if (!links.length) return;
  let any = false;
  try {
    any = Boolean(localStorage.getItem("uplift:publish:last"));
  } catch {
    any = false;
  }
  const session = await getSession();
  if (session?.access_token) {
    try {
      const response = await fetch("/publish/api?action=list", {
        headers: { authorization: `Bearer ${session.access_token}`, accept: "application/json" },
        credentials: "same-origin",
      });
      const payload = await response.json();
      if (Array.isArray(payload?.sites) && payload.sites.length) any = true;
    } catch {
      // The home page does not depend on the little link.
    }
  }
  for (const link of links) link.hidden = !any;
}

/* ---------- Hero: checks counter, once ---------- */
function initCounter() {
  const node = document.querySelector("[data-checks-count]");
  if (!node) return;
  const total = Number(node.getAttribute("data-total")) || 12;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    node.textContent = String(total);
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const p = Math.min((now - start) / 900, 1);
    node.textContent = String(Math.round(total * (1 - (1 - p) ** 3)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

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

/* ---------- Examples: one slider, three honest pairs ---------- */
function initExamples() {
  const tabs = Array.from(document.querySelectorAll("[data-example]"));
  const before = document.querySelector("[data-demo-before]");
  const after = document.querySelector("[data-demo-after]");
  const frame = before.closest("[data-compare-frame]");
  const caption = document.querySelector("[data-example-caption]");
  const open = document.querySelector("[data-open-demo]");
  if (!tabs.length || !before || !after) return;

  let active = tabs.find((tab) => tab.getAttribute("aria-selected") === "true") || tabs[0];

  // Both demo frames stay unloaded until they are close to the viewport (or
  // a short timeout passes), so they never compete with first paint.
  let stop = () => {};
  const loadFrames = () => {
    stop();
    if (before.hasAttribute("src")) return;
    before.src = before.dataset.src;
    after.src = demoUrl(after.dataset.src);
  };
  const timer = setTimeout(loadFrames, 1400);
  let observer;
  if ("IntersectionObserver" in window) {
    observer = new IntersectionObserver(
      (entries) => { if (entries.some((entry) => entry.isIntersecting)) loadFrames(); },
      { rootMargin: "700px 0px" },
    );
    observer.observe(before.closest(".compare") || before.parentElement);
  }
  stop = () => { clearTimeout(timer); observer?.disconnect(); };

  const setCaption = () => {
    const key = active?.getAttribute("data-caption");
    if (!key) return;
    if (caption) caption.textContent = t(key);
    if (frame) frame.dataset.altName = key, frame._cr?.();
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
    setCaption();
    setOpen();
    if (focus) tab.focus();
    // The chosen tab lands on this paint; the two frames load after the yield.
    stop();
    void paintFirst().then(() => {
      before.src = tab.dataset.before;
      const base = tab.dataset.after;
      after.dataset.src = base;
      after.src = demoUrl(base);
    });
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

  setCaption();
  setOpen();
  document.addEventListener("uplift:lang", setCaption);
}

/* ---------- How it works: a short player that steps itself ---------- */
function initPlayer() {
  const player = document.querySelector("[data-player]");
  if (!player) return;
  const steps = Array.from(player.querySelectorAll("[data-step]"));
  const bar = player.querySelector("[data-player-bar]");
  if (!steps.length) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let index = 0;
  let timer = 0;
  let visible = false;

  const schedule = () => {
    clearTimeout(timer);
    if (reduce || !visible) return;
    timer = setTimeout(() => set(index + 1), 4200);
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
        else clearTimeout(timer);
      },
      { threshold: 0.3 },
    );
    observer.observe(player);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearTimeout(timer);
    else schedule();
  });
  set(0, false);
}

/* ---------- Community link lives in config.js ---------- */
for (const link of document.querySelectorAll("[data-community]")) {
  if (COMMUNITY_URL) link.href = COMMUNITY_URL;
}

/* ---------- Intake ---------- */
const fromLink = categoryFromSearch(window.location.search);
const category = fromLink || storedCategory();
if (fromLink) rememberCategory(fromLink);

/** True when the field holds a full public web address or a domain name. */
function hasAddress(value) {
  if (!value || /\s/.test(value)) return false;
  try {
    const parsed = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.hostname.includes(".");
  } catch {
    return false;
  }
}

const form = document.querySelector("[data-intake]");
if (form) {
  form.dataset.for = category;
  const input = form.querySelector('input[name="url"]');
  const message = form.querySelector("[data-intake-msg]");
  const button = form.querySelector("button[type='submit']");
  input?.addEventListener("input", () => {
    input.removeAttribute("aria-invalid");
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button?.disabled) return;
    const value = (input?.value || "").trim();
    if (!hasAddress(value)) {
      input?.setAttribute("aria-invalid", "true");
      if (message) message.textContent = t("hero.empty");
      input?.focus();
      return;
    }
    input?.removeAttribute("aria-invalid");
    const hash = withCategory(`u=${encodeURIComponent(value)}`, category);
    await paintFirst(() => {
      if (message) message.textContent = "";
      if (button) {
        button.disabled = true;
        progressStart();
      }
    });
    window.location.href = `/result#${hash}`;
  });
}

document.querySelectorAll("[data-version]").forEach((node) => {
  node.textContent = VERSION;
});
