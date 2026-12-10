// Uplift — the design picker. One choice restyles the demo page in the slider
// and is remembered on this device. The demo pages read ?design= themselves.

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

function demoSources(design) {
  if (design === "quiet") return [];
  return Array.from(document.querySelectorAll("[data-demo-after]"));
}

function setDemo(design) {
  for (const frame of demoSources(design)) {
    const url = new URL(frame.getAttribute("src"), window.location.href);
    if (design === "quiet") url.searchParams.delete("design");
    else url.searchParams.set("design", design);
    if (url.toString() !== frame.src) frame.src = url.toString();
  }
}

export function initDesigns() {
  const root = document.documentElement;
  const buttons = Array.from(document.querySelectorAll("[data-design]"));
  if (!buttons.length) return;

  const apply = (design, save) => {
    root.dataset.design = design;
    for (const button of buttons) {
      const active = button.getAttribute("data-design") === design;
      button.setAttribute("aria-checked", active ? "true" : "false");
      button.tabIndex = active ? 0 : -1;
    }
    setDemo(design);
    if (save) {
      try {
        localStorage.setItem(STORE_KEY, design);
      } catch {
        /* private mode */
      }
    }
  };

  for (const button of buttons) {
    button.addEventListener("click", () => apply(button.getAttribute("data-design"), true));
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
