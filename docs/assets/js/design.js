// Uplift — the design picker. One choice restyles every demo page and is
// remembered on this device. Demo pages read ?design= themselves.
import { paintFirst } from "./paint.js?v=1.50.0";

export const DESIGNS = ["quiet", "editorial", "noir", "soft"];
const STORE_KEY = "uplift:design";

export function getDesign() {
  try {
    const saved = localStorage.getItem(STORE_KEY);
    if (DESIGNS.includes(saved)) return saved;
  } catch {
    /* private mode */
  }
  return "quiet";
}

/** Add the current design to one demo URL. */
export function demoUrl(path) {
  const design = getDesign();
  const url = new URL(path, window.location.href);
  if (design === "quiet") url.searchParams.delete("design");
  else url.searchParams.set("design", design);
  return url.toString();
}

/** Rebuild every after-frame from its base URL. */
export function refreshDemo() {
  for (const frame of document.querySelectorAll("[data-demo-after], [data-split-after]")) {
    const base = frame.getAttribute("data-src");
    if (!base || !frame.hasAttribute("src")) continue;
    const next = demoUrl(base);
    if (frame.src !== next) frame.src = next;
  }
}

export function initDesigns() {
  const root = document.documentElement;
  const buttons = Array.from(document.querySelectorAll("button[data-design]"));
  if (!buttons.length) return;

  const apply = (design, save, deferFrames = false) => {
    // The chosen card lands on this paint; the demo frames and save follow.
    const paint = () => {
      root.dataset.design = design;
      for (const button of buttons) {
        const active = button.getAttribute("data-design") === design;
        button.setAttribute("aria-checked", active ? "true" : "false");
        button.tabIndex = active ? 0 : -1;
      }
    };
    if (!deferFrames) {
      paint();
      if (save) {
        try {
          localStorage.setItem(STORE_KEY, design);
        } catch {
          /* private mode */
        }
      }
      refreshDemo();
      document.dispatchEvent(new CustomEvent("uplift:design", { detail: { design } }));
      return;
    }
    void paintFirst(paint).then(() => {
      if (save) {
        try {
          localStorage.setItem(STORE_KEY, design);
        } catch {
          /* private mode */
        }
      }
      refreshDemo();
      document.dispatchEvent(new CustomEvent("uplift:design", { detail: { design } }));
    });
  };

  for (const button of buttons) {
    button.addEventListener("click", () => apply(button.getAttribute("data-design"), true, true));
    button.addEventListener("keydown", (event) => {
      const index = DESIGNS.indexOf(button.getAttribute("data-design"));
      let next = null;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") next = DESIGNS[(index + 1) % DESIGNS.length];
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = DESIGNS[(index - 1 + DESIGNS.length) % DESIGNS.length];
      else if (event.key === "Home") next = DESIGNS[0];
      else if (event.key === "End") next = DESIGNS[DESIGNS.length - 1];
      if (!next) return;
      event.preventDefault();
      apply(next, true);
      buttons.find((item) => item.getAttribute("data-design") === next)?.focus();
    });
  }

  apply(getDesign(), false);
}
