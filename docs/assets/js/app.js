// Uplift — landing page.
import { VERSION } from "./config.js?v=1.0.4";
import { initTheme, initReveal, initWaitlist, registerServiceWorker } from "./ui.js?v=1.0.4";
import { initAllCompare } from "./slider.js?v=1.0.4";

initTheme();
initReveal();
initWaitlist();
initAllCompare();
registerServiceWorker();

const form = document.querySelector("[data-intake]");
if (form) {
  const input = form.querySelector('input[name="url"]');
  const message = form.querySelector("[data-intake-msg]");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = (input?.value || "").trim();
    if (!value) {
      if (message) message.textContent = "Add a website address first, for example your-shop.de.";
      input?.focus();
      return;
    }
    if (message) message.textContent = "";
    window.location.href = `result.html#u=${encodeURIComponent(value)}`;
  });
}

// Keep the version visible for quick checks in the field.
document.querySelectorAll("[data-version]").forEach((node) => {
  node.textContent = VERSION;
});
