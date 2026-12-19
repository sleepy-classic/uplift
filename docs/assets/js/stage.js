// Uplift — the stage layer (v1.43): a phone menu, pointer depth on the hero
// slab, and a password reveal. Small, interruptible, and still for less motion.
import { paintFirst } from "./paint.js?v=1.50.0";

const reduceQuery = matchMedia("(prefers-reduced-motion: reduce)");
const fineQuery = matchMedia("(hover: hover) and (pointer: fine)");

/* ------------------------------------------------------------------- menu */

function initNav() {
  const toggle = document.querySelector("[data-nav-toggle]");
  const panel = document.getElementById("site-nav");
  if (!toggle || !panel || panel.dataset.navBound === "true") return;
  panel.dataset.navBound = "true";
  const close = panel.querySelector("[data-nav-close]");
  const links = [...panel.querySelectorAll("a")];
  let lastFocus = null;

  panel.inert = true;

  const setOpen = (open) => {
    if (open === panel.classList.contains("is-open")) return;
    if (open) lastFocus = document.activeElement;
    void paintFirst(() => {
      panel.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      panel.inert = !open;
    }).then(() => {
      if (open && panel.classList.contains("is-open")) {
        close?.focus({ preventScroll: true });
      } else if (!open && !panel.classList.contains("is-open")) {
        (lastFocus instanceof HTMLElement ? lastFocus : toggle).focus({ preventScroll: true });
      }
    });
  };

  toggle.addEventListener("click", () => setOpen(true));
  close?.addEventListener("click", () => setOpen(false));
  links.forEach((link) => link.addEventListener("click", () => setOpen(false)));

  document.addEventListener("keydown", (event) => {
    if (!panel.classList.contains("is-open")) return;
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...new Set([close, ...panel.querySelectorAll("a[href], button:not([disabled])")])].filter(
      (node) => node && !node.hidden && node.getClientRects().length > 0,
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  const wide = matchMedia("(min-width: 901px)");
  const onChange = () => {
    if (wide.matches) setOpen(false);
  };
  wide.addEventListener?.("change", onChange);
}

/* ------------------------------------------------------- hero slab depth */

function initPortal() {
  const portal = document.querySelector("[data-hero-portal]");
  if (!portal) return;
  if (!fineQuery.matches || reduceQuery.matches) return;
  const hero = portal.closest(".hero") || portal;
  let frame = 0;
  let x = 0;
  let y = 0;

  const paint = () => {
    frame = 0;
    portal.style.setProperty("--pry", `${(x * 3.2).toFixed(2)}deg`);
    portal.style.setProperty("--prx", `${(-y * 2.2).toFixed(2)}deg`);
    portal.style.setProperty("--px", `${(x * 9).toFixed(1)}px`);
    portal.style.setProperty("--py", `${(y * 7).toFixed(1)}px`);
  };

  hero.addEventListener(
    "pointermove",
    (event) => {
      const rect = hero.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      x = (event.clientX - rect.left) / rect.width - 0.5;
      y = (event.clientY - rect.top) / rect.height - 0.5;
      if (!frame) frame = requestAnimationFrame(paint);
    },
    { passive: true },
  );

  const reset = () => {
    x = 0;
    y = 0;
    if (!frame) frame = requestAnimationFrame(paint);
  };
  hero.addEventListener("pointerleave", reset);
  addEventListener("blur", reset);
}


initNav();
initPortal();
