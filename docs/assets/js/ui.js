// Uplift — shared UI: theme, reveal, waitlist, small format helpers.
import { WAITLIST_ENDPOINT } from "./config.js?v=1.49.0";
import { dateLocale, numberLocale, t } from "./i18n.js?v=1.49.0";
import { initStars } from "./stars.js?v=1.49.0";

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
      // The root tokens and the pressed state land on this paint; the save follows.
      void paintFirst(() => {
        root.dataset.theme = next;
        sync();
      }).then(() => {
        try {
          localStorage.setItem(THEME_KEY, next);
        } catch {
          /* private mode: the choice lasts for this page only */
        }
      });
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

const FONT_KEY = "uplift:font";
const FONT_NAMES = ["bricolage", "fraunces", "instrument", "space", "unbounded"];

/** The font chooser in the footer. Fraunces is the default and sets no
 *  attribute. The choice is stored like the theme, and a small inline script
 *  in each page reads it before first paint. */
import { paintFirst } from "./paint.js?v=1.49.0";

export function initFont() {
  const root = document.documentElement;
  const buttons = Array.from(document.querySelectorAll("[data-font-option]"));
  if (!buttons.length) return;

  const apply = (name, save) => {
    const font = FONT_NAMES.includes(name) ? name : "fraunces";
    if (font === "fraunces") delete root.dataset.font;
    else root.dataset.font = font;
    for (const button of buttons) {
      button.setAttribute("aria-pressed", button.dataset.fontOption === font ? "true" : "false");
    }
    if (!save) return;
    try {
      if (font === "fraunces") localStorage.removeItem(FONT_KEY);
      else localStorage.setItem(FONT_KEY, font);
    } catch {
      /* private mode: the choice lasts for this page only */
    }
  };

  let saved = "fraunces";
  try {
    saved = localStorage.getItem(FONT_KEY) || "fraunces";
  } catch {
    saved = root.dataset.font || "fraunces";
  }
  apply(saved, false);

  for (const button of buttons) {
    button.addEventListener("click", () => {
      // The chosen face is set on this paint; the boots and the reflow follow.
      void paintFirst(() => apply(button.dataset.fontOption, true));
    });
  }

  // The names are set in their own faces. Wait until the row is near the
  // screen, so the four other families are not fetched on first paint.
  const picker = buttons[0].closest(".font-picker") || buttons[0].parentElement;
  if (!picker) return;
  const ready = () => picker.classList.add("is-ready");
  if (!("IntersectionObserver" in window)) {
    ready();
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        ready();
        observer.disconnect();
      }
    },
    { rootMargin: "300px 0px" },
  );
  observer.observe(picker);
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

/** The live background on every page: three light layers, one scroll depth,
 *  no frames while the tab is hidden, and a still picture for less motion. */
export function initAura() {
  const root = document.documentElement;
  if (root.dataset.auraBound === "1") return;
  root.dataset.auraBound = "1";
  const body = document.body;
  const make = (tag, cls) => {
    const el = document.createElement(tag);
    el.className = cls;
    el.setAttribute("aria-hidden", "true");
    return el;
  };
  if (body && !document.querySelector(".aura")) {
    const aura = make("div", "aura");
    for (const name of ["one", "two", "three"]) aura.append(make("span", `aura__${name}`));
    body.prepend(aura);
  }
  const aura = document.querySelector(".aura");
  if (aura) {
    const veil = aura.querySelector(".aura__veil") || make("span", "aura__veil");
    aura.prepend(veil);
    if (!aura.querySelector(".aura__sweep")) aura.append(make("span", "aura__sweep"));
    initStars(aura);
  }
  if (body && !document.querySelector(".scene")) {
    const scene = make("div", "scene");
    scene.append(make("span", "scene__wash"));
    body.prepend(scene);
  }
  if (body && !document.querySelector(".grain")) body.prepend(make("div", "grain"));

  const media = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  const still = () => Boolean(media && media.matches);
  let frame = 0;
  let target = window.scrollY || 0;
  let current = target;

  const paint = () => {
    frame = 0;
    current += (target - current) * 0.18;
    if (Math.abs(target - current) < 0.5) current = target;
    const max = Math.max(1, (root.scrollHeight || 0) - window.innerHeight);
    root.style.setProperty("--sy", current.toFixed(1));
    root.style.setProperty("--bgp", Math.min(1, Math.max(0, current / max)).toFixed(4));
    if (current !== target && !document.hidden) frame = window.requestAnimationFrame(paint);
  };
  const onScroll = () => {
    target = window.scrollY || 0;
    if (!frame && !document.hidden) frame = window.requestAnimationFrame(paint);
  };
  const bind = () => {
    if (still()) {
      window.removeEventListener("scroll", onScroll);
      root.style.setProperty("--sy", "0");
      root.style.setProperty("--bgp", "0");
      return;
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  };
  const pause = () => {
    root.classList.toggle("is-paused", document.hidden);
    if (!document.hidden) onScroll();
  };
  document.addEventListener("visibilitychange", pause);
  if (media && typeof media.addEventListener === "function") media.addEventListener("change", bind);
  pause();
  bind();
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

/** The section scene follows the scroll. Offsets are cached on resize. */
export function initScrollScene() {
  const root = document.documentElement;
  const sections = Array.from(document.querySelectorAll("[data-section]"));
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.style.setProperty("--glow", "1");
    if (sections[0]) root.dataset.scene = sections[0].dataset.section;
    return;
  }
  let tops = [];
  const measure = () => {
    tops = sections.map((section) => section.offsetTop);
  };
  measure();

  let sceneTarget = -1;
  const onScroll = () => {
    if (!sections.length) return;
    const mid = window.scrollY + window.innerHeight * 0.45;
    let index = 0;
    for (let i = 0; i < tops.length; i += 1) {
      if (mid >= tops[i]) index = i;
    }
    if (index !== sceneTarget) {
      sceneTarget = index;
      root.dataset.scene = sections[index].dataset.section;
    }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", measure, { passive: true });
  onScroll();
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

/** The category bar: sliding pill, smooth jump, pop on tap, swipe on phones. */
export function initCatbar() {
  const bar = document.querySelector("[data-catbar]");
  const links = Array.from(document.querySelectorAll(".catbar a[href^='#']"));
  if (!bar || !links.length) return;
  const nav = bar.closest(".catbar") || bar;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const pill = document.createElement("span");
  pill.className = "catbar__pill";
  pill.setAttribute("aria-hidden", "true");
  bar.prepend(pill);

  const sections = new Map();
  for (const link of links) {
    const section = document.getElementById(link.getAttribute("href").slice(1));
    if (section) sections.set(section, link);
  }
  let currentLink = null;
  let suppressClick = 0;

  const place = (link) => {
    if (!link) return;
    pill.style.width = `${link.offsetWidth}px`;
    pill.style.transform = `translate(${link.offsetLeft}px, -50%)`;
  };

  const setActive = (link, scrollIntoView = true) => {
    if (!link) return;
    currentLink = link;
    for (const item of links) item.setAttribute("aria-current", item === link ? "true" : "false");
    place(link);
    if (scrollIntoView && bar.scrollWidth > bar.clientWidth) {
      const left = link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2;
      bar.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
    }
  };

  const pop = () => {
    if (reduce) return;
    nav.classList.remove("is-pop");
    void nav.offsetWidth;
    nav.classList.add("is-pop");
    window.setTimeout(() => nav.classList.remove("is-pop"), 300);
  };

  const jump = (link) => {
    const section = document.getElementById(link.getAttribute("href").slice(1));
    if (!section) return;
    setActive(link);
    section.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    try {
      history.replaceState(null, "", link.getAttribute("href"));
    } catch {
      /* file URLs */
    }
    pop();
  };

  for (const link of links) {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      if (Date.now() < suppressClick) return;
      jump(link);
    });
  }

  if ("IntersectionObserver" in window && sections.size) {
    const observer = new IntersectionObserver(
      (entries) => {
        let best = null;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          if (!best || entry.intersectionRatio > best.intersectionRatio) best = entry;
        }
        const link = best && sections.get(best.target);
        if (link && link !== currentLink) setActive(link);
      },
      { rootMargin: "-42% 0px -50% 0px", threshold: [0, 0.15, 0.4, 0.75] },
    );
    sections.forEach((link, section) => observer.observe(section));
  }

  const byHash = location.hash && links.find((link) => link.getAttribute("href") === location.hash);
  setActive(byHash || links[0], false);

  window.addEventListener("resize", () => place(currentLink), { passive: true });
  document.addEventListener("uplift:lang", () => window.setTimeout(() => place(currentLink), 60));

  // Swipe the bar: one category left or right. Vertical panning still scrolls.
  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let tracking = false;
  bar.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType === "mouse") return;
      tracking = true;
      startX = event.clientX;
      startY = event.clientY;
      startTime = Date.now();
    },
    { passive: true },
  );
  bar.addEventListener(
    "pointerup",
    (event) => {
      if (!tracking) return;
      tracking = false;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.3 || Date.now() - startTime > 700) return;
      const index = links.indexOf(currentLink);
      const next = links[index + (dx < 0 ? 1 : -1)];
      if (!next) return;
      suppressClick = Date.now() + 400;
      jump(next);
    },
    { passive: true },
  );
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

function waitlistHost() {
  const raw = new URLSearchParams(location.hash.replace(/^#/, "")).get("u") || new URLSearchParams(location.search).get("u") || "";
  if (!raw) return "";
  try {
    return new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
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
          body: JSON.stringify({
            email,
            source: root.dataset.source || "landing",
            ...(waitlistHost() ? { host: waitlistHost() } : {}),
          }),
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
    navigator.serviceWorker.register("sw.js?v=1.49.0", { updateViaCache: "none" }).then((registration) => {
      // Ask for a new worker now, and again when the tab comes back. A deploy
      // then reaches the phone without a manual cache clear.
      registration.update().catch(() => {});
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") registration.update().catch(() => {});
      });
    }).catch(() => {
      /* Old browsers and offline first visits can skip the worker. */
    });
  });
}
