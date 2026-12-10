// Uplift — landing page: categories, examples, motion, intake.
import { COMMUNITY_URL, VERSION } from "./config.js?v=1.3.0";
import {
  initTheme,
  initReveal,
  initWaitlist,
  initAura,
  initMagnetic,
  initScrollScene,
  initGlassLit,
  initTilt,
  initSectionSpy,
  initTicker,
  progressStart,
  registerServiceWorker,
} from "./ui.js?v=1.3.0";
import { initAllCompare } from "./slider.js?v=1.3.0";
import { initLanguage, t } from "./i18n.js?v=1.3.0";
import { demoUrl, initDesigns } from "./design.js?v=1.3.0";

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
initSectionSpy();
initTicker();
registerServiceWorker();

/* ---------- Examples: one slider, three honest pairs ---------- */
function initExamples() {
  const tabs = Array.from(document.querySelectorAll("[data-example]"));
  const before = document.querySelector("[data-demo-before]");
  const after = document.querySelector("[data-demo-after]");
  const caption = document.querySelector("[data-example-caption]");
  if (!tabs.length || !before || !after) return;

  let active = tabs.find((tab) => tab.getAttribute("aria-selected") === "true") || tabs[0];

  const setCaption = () => {
    if (!caption || !active) return;
    const key = active.getAttribute("data-caption");
    if (key) caption.textContent = t(key);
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
    setCaption();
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

  document.addEventListener("uplift:lang", setCaption);
  setCaption();
}
initExamples();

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
