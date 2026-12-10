// Uplift — landing page.
import { VERSION } from "./config.js?v=1.2.0";
import { initTheme, initReveal, initWaitlist, initAura, initMagnetic, progressStart, registerServiceWorker } from "./ui.js?v=1.2.0";
import { initAllCompare } from "./slider.js?v=1.2.0";
import { initLanguage, t } from "./i18n.js?v=1.2.0";
import { initDesigns } from "./design.js?v=1.2.0";

initLanguage();
initTheme();
initReveal();
initWaitlist();
initAllCompare();
initDesigns();
initAura();
initMagnetic();
registerServiceWorker();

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

// Keep the version visible for quick checks in the field.
document.querySelectorAll("[data-version]").forEach((node) => {
  node.textContent = VERSION;
});
