// Uplift — the /best page. The list is static; this only opens the next 24.
import { t } from "./i18n.js?v=1.41.9";
import { initAura } from "./ui.js?v=1.41.9";

const PAGE = 24;

function initMore() {
  const button = document.querySelector("[data-best-more]");
  const list = document.querySelector("[data-best-all]");
  if (!button || !list) return;
  const note = document.querySelector("[data-best-more-note]");
  button.addEventListener("click", () => {
    const hidden = Array.from(list.querySelectorAll(".best-item[hidden]")).slice(0, PAGE);
    for (const item of hidden) item.hidden = false;
    const left = list.querySelectorAll(".best-item[hidden]").length;
    if (left === 0) {
      button.parentElement?.remove();
      return;
    }
    if (note) note.textContent = t("best.moreWeek").replace("{count}", String(left));
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => { initAura(); initMore(); }, { once: true });
} else {
  initAura();
  initMore();
}
