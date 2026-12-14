// Uplift — first-visit tour. Three small cards beside the real controls.
// It never covers the page, and it is done for this browser once it is
// finished, skipped or closed with Escape.

import { t } from "./i18n.js?v=1.44.0";

export const TOUR_KEY = "uplift:tour:done";
export const CARD_TEXT = {
  en: {
    address: "Put your address in. It reads the page, not your account.",
    style: "Pick a look. You can try another one.",
    price: "Free to look. 19 EUR to keep the code.",
  },
  de: {
    address: "Tragen Sie Ihre Adresse ein. Wir lesen die Seite, nicht Ihr Konto.",
    style: "Wählen Sie einen Look. Sie können einen anderen probieren.",
    price: "Ansehen kostenlos. 19 EUR für den Code.",
  },
  es: {
    address: "Escribe tu dirección. Lee la página, no tu cuenta.",
    style: "Elige un estilo. Puedes probar otro.",
    price: "Mirar es gratis. 19 EUR para quedarte con el código.",
  },
  fr: {
    address: "Mettez votre adresse. Il lit la page, pas votre compte.",
    style: "Choisissez un style. Vous pouvez en essayer un autre.",
    price: "Regarder est gratuit. 19 EUR pour garder le code.",
  },
  tr: {
    address: "Adresinizi girin. Hesabınızı değil, sayfayı okur.",
    style: "Bir stil seçin. Başka bir tane deneyebilirsiniz.",
    price: "Bakmak ücretsiz. Kodu saklamak 19 EUR.",
  },
};

const STEPS = [
  { target: "#site-url", key: "address" },
  { target: "[data-design-filter]", key: "style" },
  { target: "[data-price-line]", key: "price" },
];

export function tourEnabled(search = "") {
  return new URLSearchParams(search).get("tour") !== "off";
}

function read(storage) {
  try {
    return storage.getItem(TOUR_KEY) === "1";
  } catch {
    return false;
  }
}

function write(storage) {
  try {
    storage.setItem(TOUR_KEY, "1");
  } catch {
    /* private mode: the tour can show again after a reload */
  }
}

/** Small pure state for the tests and for the page. */
export function createTourState(storage, search = "") {
  const allowed = tourEnabled(search);
  let seen = read(storage);
  let forced = false;
  return {
    canShow: () => allowed && (forced || !seen),
    done() {
      seen = true;
      forced = false;
      write(storage);
    },
    restart() {
      forced = true;
      return allowed;
    },
  };
}

function cardText(key) {
  const lang = String(document.documentElement.lang || "en").slice(0, 2);
  return (CARD_TEXT[lang] || CARD_TEXT.en)[key];
}

function uiText(name) {
  return t(`tour.${name}`);
}

/** Start the tour when the page is ready. */
export function initTour({ storage } = {}) {
  if (!storage) {
    try {
      storage = window.localStorage;
    } catch {
      storage = { getItem: () => null, setItem: () => {} };
    }
  }
  const restart = document.querySelector("[data-tour-restart]");
  const state = createTourState(storage, window.location.search);
  if (!tourEnabled(window.location.search)) {
    restart?.remove();
    return;
  }

  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reduced = reducedQuery.matches;
  let step = 0;
  let root = null;
  let card = null;
  let arrow = null;
  let text = null;
  let count = null;
  let open = false;
  let frame = 0;
  let settle = 0;

  const onReduced = () => {
    reduced = reducedQuery.matches;
  };
  if (typeof reducedQuery.addEventListener === "function") {
    reducedQuery.addEventListener("change", onReduced);
  }

  function build() {
    root = document.createElement("div");
    root.className = "tour";
    root.dataset.tour = "";
    root.hidden = true;
    root.innerHTML = `
      <span class="tour__arrow" data-tour-arrow aria-hidden="true"></span>
      <div class="tour__card" data-tour-card role="region" aria-label="${uiText("label")}" tabindex="-1">
        <p class="tour__count" data-tour-count></p>
        <p class="tour__text" data-tour-text aria-live="polite"></p>
        <div class="tour__row">
          <button class="tour__next" type="button" data-tour-next>${uiText("next")}</button>
          <button class="tour__skip" type="button" data-tour-skip>${uiText("skip")}</button>
        </div>
      </div>`;
    document.body.append(root);
    card = root.querySelector("[data-tour-card]");
    arrow = root.querySelector("[data-tour-arrow]");
    text = root.querySelector("[data-tour-text]");
    count = root.querySelector("[data-tour-count]");
    root.querySelector("[data-tour-next]").addEventListener("click", next);
    root.querySelector("[data-tour-skip]").addEventListener("click", () => close(true));
  }

  function targetOf(index) {
    return document.querySelector(STEPS[index]?.target || "");
  }

  function draw() {
    if (!open) return;
    const target = targetOf(step);
    if (!target) {
      close(false);
      return;
    }
    const box = target.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardBox = card.getBoundingClientRect();
    const width = cardBox.width;
    const height = cardBox.height;
    const pad = 12;
    const gap = 16;
    const phone = vw <= 640;
    let left;
    let top;
    let side;
    let ax;
    let ay;

    if (phone) {
      left = Math.round((vw - width) / 2);
      top = Math.round(vh - height - Math.max(16, 12 + (window.visualViewport?.height ? 0 : 0)));
      side = "up";
      ax = Math.max(18, Math.min(vw - 30, box.left + box.width / 2 - 9));
      ay = top - 10;
    } else {
      top = Math.round(Math.max(pad, Math.min(vh - height - pad, box.top + box.height / 2 - height / 2)));
      left = Math.round(box.right + gap);
      side = "left";
      if (left + width > vw - pad) {
        left = Math.round(box.left - gap - width);
        side = "right";
      }
      if (left < pad) {
        left = Math.round(Math.max(pad, Math.min(vw - width - pad, box.left + box.width / 2 - width / 2)));
        top = Math.round(box.bottom + gap);
        side = "up";
        if (top + height > vh - pad) {
          top = Math.round(box.top - gap - height);
          side = "down";
        }
      }
      if (side === "left" || side === "right") {
        ay = Math.round(Math.max(top + 10, Math.min(top + height - 28, box.top + box.height / 2 - 9)));
        ax = side === "left" ? left - 10 : left + width + 10;
      } else {
        ax = Math.round(Math.max(pad, Math.min(vw - 30, box.left + box.width / 2 - 9)));
        ay = side === "up" ? top - 10 : top + height + 10;
      }
    }

    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
    arrow.dataset.side = side;
    arrow.style.left = `${ax}px`;
    arrow.style.top = `${ay}px`;
  }

  function scheduleDraw() {
    if (frame) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      draw();
    });
  }

  function show(index) {
    step = Math.max(0, Math.min(STEPS.length - 1, index));
    const item = STEPS[step];
    const target = targetOf(step);
    if (!target) {
      close(false);
      return;
    }
    text.textContent = cardText(item.key);
    count.textContent = `${step + 1} / ${STEPS.length}`;
    root.hidden = false;
    root.classList.toggle("is-reduced", reduced);
    target.scrollIntoView({ block: "center", inline: "nearest", behavior: reduced ? "auto" : "smooth" });
    scheduleDraw();
    window.clearTimeout(settle);
    settle = window.setTimeout(draw, reduced ? 0 : 700);
  }

  function next() {
    if (!open) return;
    if (step >= STEPS.length - 1) {
      close(true);
      return;
    }
    show(step + 1);
  }

  function previous() {
    if (!open) return;
    show(step - 1);
  }

  function onKey(event) {
    if (!open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
      return;
    }
    const tag = document.activeElement?.tagName || "";
    const field = /^(INPUT|TEXTAREA|SELECT)$/.test(tag);
    if (field) return;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      next();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      previous();
    } else if (event.key === "Enter" && tag !== "BUTTON" && tag !== "A") {
      event.preventDefault();
      next();
    }
  }

  function close(remember) {
    if (!open) return;
    open = false;
    root.hidden = true;
    window.clearTimeout(settle);
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("scroll", scheduleDraw, true);
    window.removeEventListener("resize", scheduleDraw);
    if (remember) state.done();
  }

  function start() {
    if (open) return;
    if (!document.querySelector(STEPS[0].target)) return;
    if (!root) build();
    open = true;
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", scheduleDraw, { passive: true, capture: true });
    window.addEventListener("resize", scheduleDraw);
    show(0);
    card.focus({ preventScroll: true });
  }

  if (restart) {
    restart.addEventListener("click", () => {
      if (!state.restart()) return;
      start();
    });
  }

  // No auto-start: the tour used to scroll the page and cover the hero on
  // first visit. It opens from the footer link, or with ?tour=on.
  const auto = new URLSearchParams(window.location.search).get("tour") === "on";
  if (auto) {
    const ready = () => {
      if (!state.canShow()) return;
      window.requestAnimationFrame(() => window.requestAnimationFrame(start));
    };
    if (document.readyState === "complete") window.setTimeout(ready, 120);
    else window.addEventListener("load", () => window.setTimeout(ready, 120), { once: true });
  }
}
