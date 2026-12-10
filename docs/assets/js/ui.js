// Uplift — shared UI: theme, reveal, waitlist, small format helpers.
import { WAITLIST_ENDPOINT } from "./config.js?v=1.3.0";
import { dateLocale, numberLocale, t } from "./i18n.js?v=1.3.0";

const THEME_KEY = "uplift:theme";

export function initTheme() {
  const root = document.documentElement;
  const toggles = Array.from(document.querySelectorAll("[data-theme-toggle]"));
  if (!toggles.length) return;

  const isLight = () =>
    root.dataset.theme === "light" ||
    (!root.dataset.theme && window.matchMedia("(prefers-color-scheme: light)").matches);

  const sync = () => {
    const light = isLight();
    for (const button of toggles) {
      button.setAttribute("aria-pressed", light ? "true" : "false");
      button.setAttribute("aria-label", light ? t("theme.dark") : t("theme.light"));
      button.title = light ? t("theme.darkTitle") : t("theme.lightTitle");
    }
  };

  for (const button of toggles) {
    button.addEventListener("click", () => {
      const next = isLight() ? "dark" : "light";
      root.dataset.theme = next;
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        /* private mode: the choice lasts for this page only */
      }
      sync();
    });
  }

  const media = window.matchMedia("(prefers-color-scheme: light)");
  if (typeof media.addEventListener === "function") {
    media.addEventListener("change", () => {
      if (!root.dataset.theme) sync();
    });
  }
  document.addEventListener("uplift:lang", sync);
  sync();
}

export function initReveal() {
  const items = Array.from(document.querySelectorAll(".reveal"));
  if (!items.length) return;
  if (!("IntersectionObserver" in window)) {
    items.forEach((item) => item.classList.add("is-in"));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        }
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
  );
  items.forEach((item) => observer.observe(item));
}

/** Stop the background drift when the tab is hidden: no frames, no battery. */
export function initAura() {
  if (!document.querySelector(".aura")) return;
  const sync = () => document.documentElement.classList.toggle("is-paused", document.hidden);
  document.addEventListener("visibilitychange", sync);
  sync();
}

/** A small pull toward the pointer on the primary button. Fine pointers only. */
export function initMagnetic() {
  const buttons = Array.from(document.querySelectorAll("[data-magnetic]"));
  if (!buttons.length) return;
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  for (const button of buttons) {
    let frame = 0;
    const move = (event) => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const rect = button.getBoundingClientRect();
        const x = Math.max(-1, Math.min(1, (event.clientX - rect.left - rect.width / 2) / (rect.width / 2)));
        const y = Math.max(-1, Math.min(1, (event.clientY - rect.top - rect.height / 2) / (rect.height / 2)));
        button.style.setProperty("--mx", `${(x * 6).toFixed(1)}px`);
        button.style.setProperty("--my", `${(y * 4).toFixed(1)}px`);
      });
    };
    const reset = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      button.style.setProperty("--mx", "0px");
      button.style.setProperty("--my", "0px");
    };
    button.addEventListener("pointermove", move);
    button.addEventListener("pointerleave", reset);
    button.addEventListener("blur", reset);
  }
}

let progressTimer = 0;

/** A thin line at the top while a check runs. */
export function progressStart() {
  const bar = document.querySelector("[data-progress]");
  if (!bar) return;
  bar.hidden = false;
  bar.dataset.state = "running";
  document.documentElement.dataset.busy = "true";
  window.clearTimeout(progressTimer);
  progressTimer = window.setTimeout(() => progressStop(), 45000);
}

export function progressStop() {
  const bar = document.querySelector("[data-progress]");
  window.clearTimeout(progressTimer);
  delete document.documentElement.dataset.busy;
  if (!bar) return;
  bar.dataset.state = "done";
  window.setTimeout(() => {
    bar.hidden = true;
    bar.dataset.state = "";
  }, 320);
}

/** Call once when an element first scrolls into view. */
export function onceInView(element, callback, options = {}) {
  if (!element) return;
  if (!("IntersectionObserver" in window)) {
    callback();
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.disconnect();
        callback();
        return;
      }
    },
    { threshold: 0.35, ...options },
  );
  observer.observe(element);
}

/** Scroll depth: one passive listener, one rAF, no layout reads. */
export function initScrollScene() {
  const root = document.documentElement;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.style.setProperty("--sy", "0");
    root.style.setProperty("--glow", "1");
    return;
  }
  let target = window.scrollY;
  let current = target;
  let frame = 0;

  const paint = () => {
    frame = 0;
    current += (target - current) * 0.2;
    if (Math.abs(target - current) < 0.5) current = target;
    root.style.setProperty("--sy", current.toFixed(1));
    root.style.setProperty("--glow", (1 + Math.min(current / 1100, 0.7)).toFixed(3));
    if (current !== target) frame = window.requestAnimationFrame(paint);
  };
  const onScroll = () => {
    target = window.scrollY;
    if (!frame) frame = window.requestAnimationFrame(paint);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  paint();
}

/** Glass panels brighten a little as they enter the viewport. */
export function initGlassLit() {
  const panels = Array.from(document.querySelectorAll(".glass"));
  if (!panels.length || !("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) entry.target.classList.toggle("is-lit", entry.isIntersecting);
    },
    { rootMargin: "-8% 0px -12% 0px", threshold: 0.05 },
  );
  panels.forEach((panel) => observer.observe(panel));
}

/** Small 3D tilt on cards. Fine pointers only, never on touch. */
export function initTilt() {
  const cards = Array.from(document.querySelectorAll("[data-tilt]"));
  if (!cards.length) return;
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const MAX = 6;

  for (const card of cards) {
    let frame = 0;
    let rx = 0;
    let ry = 0;
    const apply = () => {
      frame = 0;
      card.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
      card.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
    };
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      rx = (0.5 - y) * 2 * MAX;
      ry = (x - 0.5) * 2 * MAX;
      card.classList.add("is-tilting");
      if (!frame) frame = window.requestAnimationFrame(apply);
    });
    const reset = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      rx = 0;
      ry = 0;
      card.classList.remove("is-tilting");
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
    };
    card.addEventListener("pointerleave", reset);
    card.addEventListener("blur", reset, true);
  }
}

/** The category bar follows the section in the middle of the screen. */
export function initSectionSpy() {
  const links = Array.from(document.querySelectorAll(".catbar a[href^='#']"));
  if (!links.length || !("IntersectionObserver" in window)) return;
  const bar = document.querySelector("[data-catbar]");
  const byId = new Map();
  for (const link of links) {
    const id = link.getAttribute("href").slice(1);
    const section = document.getElementById(id);
    if (section) byId.set(section, link);
  }
  if (!byId.size) return;

  const setActive = (link) => {
    for (const item of links) item.setAttribute("aria-current", item === link ? "true" : "false");
    if (bar && link && bar.scrollWidth > bar.clientWidth) {
      bar.scrollTo({ left: link.offsetLeft - bar.clientWidth / 2 + link.clientWidth / 2, behavior: "smooth" });
    }
  };
  const observer = new IntersectionObserver(
    (entries) => {
      let best = null;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (!best || entry.intersectionRatio > best.intersectionRatio) best = entry;
      }
      const link = best && byId.get(best.target);
      if (link) setActive(link);
    },
    { rootMargin: "-42% 0px -50% 0px", threshold: [0, 0.15, 0.4, 0.75] },
  );
  byId.forEach((link, section) => observer.observe(section));
  links.forEach((link) => link.addEventListener("click", () => setActive(link)));
}

/** Touch pauses a ticker for a moment; hover pause is in CSS.
 *  Offscreen strips stop too: no compositing work while you read. */
export function initTicker() {
  const strips = Array.from(document.querySelectorAll("[data-ticker]"));
  for (const ticker of strips) {
    let timer = 0;
    ticker.addEventListener(
      "pointerdown",
      () => {
        ticker.classList.add("is-paused");
        window.clearTimeout(timer);
        timer = window.setTimeout(() => ticker.classList.remove("is-paused"), 2600);
      },
      { passive: true },
    );
  }
  if (!strips.length || !("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) entry.target.classList.toggle("is-idle", !entry.isIntersecting);
    },
    { rootMargin: "64px 0px" },
  );
  strips.forEach((strip) => observer.observe(strip));
}

export function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} bytes`;
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatNumber(value) {
  return new Intl.NumberFormat(numberLocale()).format(Number(value) || 0);
}

export function formatDate(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(dateLocale(), { day: "numeric", month: "short", year: "numeric" });
}

export function isEmail(value) {
  const email = String(value || "").trim();
  return email.length >= 6 && email.length <= 254 && /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email);
}

function setMessage(element, text, state) {
  if (!element) return;
  element.textContent = text || "";
  if (state) element.dataset.state = state;
  else delete element.dataset.state;
}

export function initWaitlist() {
  const forms = Array.from(document.querySelectorAll("[data-waitlist]"));
  for (const root of forms) {
    const form = root.querySelector("form");
    const input = root.querySelector('input[type="email"]');
    const button = root.querySelector('button[type="submit"]');
    const message = root.querySelector("[data-waitlist-msg]");
    const done = root.querySelector("[data-waitlist-done]");
    if (!form || !input || !button) continue;

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const email = input.value.trim();
      if (!isEmail(email)) {
        setMessage(message, t("wait.bad"), "error");
        input.focus();
        return;
      }

      const labelNode = button.querySelector("span") || button;
      const label = labelNode.textContent;
      button.disabled = true;
      labelNode.textContent = t("wait.saving");
      setMessage(message, "", null);

      try {
        const response = await fetch(WAITLIST_ENDPOINT, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, source: root.dataset.source || "landing" }),
        });
        let payload = null;
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }

        if (response.ok && payload?.ok) {
          root.dataset.done = "true";
          setMessage(message, "", null);
          if (done) {
            done.setAttribute("tabindex", "-1");
            done.focus();
          }
          return;
        }
        if (response.status === 400 && payload?.error?.message) {
          setMessage(message, payload.error.message, "error");
          return;
        }
        setMessage(message, t("wait.failed"), "error");
      } catch {
        setMessage(message, t("wait.offline"), "error");
      } finally {
        button.disabled = false;
        labelNode.textContent = label;
      }
    });
  }
}

export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {
      /* Old browsers and offline first visits can skip the worker. */
    });
  });
}
