// Uplift — the stage layer (v1.43): a phone menu, pointer depth on the hero
// slab, and a password reveal. Small, interruptible, and still for less motion.
import { paintFirst } from "./paint.js?v=1.50.0";

const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const fineQuery = window.matchMedia("(hover: hover) and (pointer: fine)");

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

  const wide = window.matchMedia("(min-width: 901px)");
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
      if (!frame) frame = window.requestAnimationFrame(paint);
    },
    { passive: true },
  );

  const reset = () => {
    x = 0;
    y = 0;
    if (!frame) frame = window.requestAnimationFrame(paint);
  };
  hero.addEventListener("pointerleave", reset);
  window.addEventListener("blur", reset);
}

/* ------------------------------------------------------- password reveal */

const REVEAL_COPY = {
  en: ["Show password", "Hide password"],
  de: ["Passwort zeigen", "Passwort verbergen"],
  es: ["Mostrar contraseña", "Ocultar contraseña"],
  fr: ["Afficher le mot de passe", "Masquer le mot de passe"],
  tr: ["Parolayı göster", "Parolayı gizle"],
};

function initPasswordReveal() {
  const input = document.querySelector("#account-password");
  if (!input) return;
  let wrap = input.closest(".password-wrap");
  if (wrap?.querySelector(".password-toggle")) return;
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.className = "password-wrap";
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
  }

  const button = document.createElement("button");
  button.type = "button";
  button.className = "password-toggle";
  button.setAttribute("aria-pressed", "false");
  button.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"></path><circle cx="12" cy="12" r="3"></circle></svg>';

  const label = () => {
    const lang = String(document.documentElement.lang || "en").slice(0, 2);
    const pair = REVEAL_COPY[lang] || REVEAL_COPY.en;
    return pair[input.type === "password" ? 0 : 1];
  };
  const sync = () => {
    button.setAttribute("aria-pressed", input.type === "text" ? "true" : "false");
    button.setAttribute("aria-label", label());
    button.title = label();
  };

  button.addEventListener("click", () => {
    input.type = input.type === "password" ? "text" : "password";
    sync();
    input.focus({ preventScroll: true });
  });

  wrap.appendChild(button);
  sync();
  document.addEventListener("uplift:lang", sync);
}

function initForgot() {
  const forgot = document.querySelector("[data-forgot]");
  const reset = document.querySelector("[data-auth-action-reset]");
  if (!forgot || !reset) return;
  forgot.addEventListener("click", () => reset.click());
}

initNav();
initPortal();
initPasswordReveal();
initForgot();
