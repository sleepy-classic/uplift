// Uplift — shared UI: theme, reveal, waitlist, small format helpers.
import { WAITLIST_ENDPOINT } from "./config.js?v=1.50.0";
import { dateLocale, numberLocale, t } from "./i18n.js?v=1.50.0";
import { initStars } from "./stars.js?v=1.50.0";
import { afterFirstPaint, paintFirst } from "./paint.js?v=1.50.0";

/** Yield to the next task only when the current slice passes its budget. */
export function yieldBudget(ms = 40) {
  let deadline = performance.now() + ms;
  return async () => {
    if (performance.now() < deadline) return;
    await (globalThis.scheduler && globalThis.scheduler.yield ? globalThis.scheduler.yield() : new Promise(r => setTimeout(r, 0)));
    deadline = performance.now() + ms;
  };
}

const THEME_KEY = "uplift:theme";
const reduceMotion = () => matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const canTilt = () =>
  !reduceMotion() && matchMedia("(hover: hover) and (pointer: fine)").matches;

export function initTheme() {
  const root = document.documentElement;
  const toggles = Array.from(document.querySelectorAll("[data-theme-toggle]"));
  if (!toggles.length) return;

  const isLight = () =>
    root.dataset.theme === "light" ||
    (!root.dataset.theme && matchMedia("(prefers-color-scheme: light)").matches);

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
      // The root tokens and the pressed state land on this paint; the save
      // and the star repaint follow it.
      void paintFirst(() => {
        root.dataset.theme = next;
        sync();
      }).then(() => {
        try {
          localStorage.setItem(THEME_KEY, next);
        } catch {
          /* private mode: the choice lasts for this page only */
        }
        afterFirstPaint(() => document.dispatchEvent(new CustomEvent("uplift:theme")));
      });
    });
  }

  const media = matchMedia("(prefers-color-scheme: light)");
  if (typeof media.addEventListener === "function") {
    media.addEventListener("change", () => {
      if (!root.dataset.theme) sync();
    });
  }
  document.addEventListener("uplift:lang", sync);
  sync();
}

const REVEAL_SELECTOR =
  ".reveal,[data-reveal],.section__head,.compare-head,.faq-head,.design-card,.who-card,.demo-card,.step,.best-item,.plan,.plan-card,.code-line,.offer,.quality,.features,.finding,.plan-line,.research-report,.result-toolbar,.upgrade-progress,.builder";
/** Each block gets the move that helps the eye: headings rise, ledes follow,
 *  cards lift into place and thin rows settle. */
export function revealKind(el) {
  if (el.matches(".lede,.for-band__lede")) return "lede";
  if (el.matches(".h2,.h3,.for-band__title")) return "rise";
  if (el.matches(".step,.offer,.finding,.plan-line,.best-item")) return "row";
  return "lift";
}

/** Expand section heads into heading and lede, and drop nested duplicates. */
export function revealTargets(items) {
  return [...items].flatMap((item) => {
    const heads = item.matches(".section__head,.compare-head,.faq-head,.for-band__head")
      ? [...item.children].filter((c) => c.matches(".h2,.h3,.lede,.for-band__title,.for-band__lede"))
      : [];
    return heads.length ? heads : [item];
  }).filter((item, _, all) => !all.some((other) => other !== item && other.contains(item)));
}

/** Keep only targets below the fold and tag each one with its move. */
export function readyReveals(targets) {
  const items = targets.filter((item) => item.getBoundingClientRect().top > innerHeight);
  for (const item of items) item.dataset.reveal = revealKind(item);
  document.documentElement.classList.add("reveal-ready");
  return items;
}

/** Scroll-driven reveal. Modern engines run it on the compositor through
 *  CSS animation-timeline: view(); older ones get a direct, scroll-glued
 *  transform/opacity fallback. Only transform and opacity ever change. */
export function attachScrollReveal(items) {
  const list = Array.from(items || []).filter((el) => el && el.dataset.revealBound !== "1");
  if (!list.length) return;
  list.forEach((el) => { el.dataset.revealBound = "1"; });
  const still = reduceMotion();
  if (still) {
    list.forEach((el) => el.classList.add("is-in"));
    return;
  }
  if (CSS?.supports?.("animation-timeline: view()")) {
    // The CSS view timeline is glued to scroll position by the browser. Once
    // a block reaches the end, keep it finished so scrolling back up never
    // replays the move.
    for (const el of list) {
      el.onanimationend = (event) => event.target == el && (el.dataset.on = 1);
    }
    return;
  }
  const root = document.documentElement;
  root.classList.add("reveal-fallback");
  const riseFor = (el) => ({ lift: 24, rise: 16 })[el.dataset.reveal] || 10;
  let active = list.slice();
  let frame = 0;
  const update = () => {
    frame = 0;
    const vh = innerHeight || 1;
    const start = vh * 0.94;
    const span = Math.max(1, vh * 0.36);
    const next = [];
    for (const el of active) {
      const rect = el.getBoundingClientRect();
      if (rect.bottom <= 0) {
        el.classList.add("is-in");
        el.style.removeProperty("opacity");
        el.style.removeProperty("transform");
        continue;
      }
      if (rect.top >= start) {
        el.classList.remove("is-in");
        el.style.removeProperty("opacity");
        el.style.removeProperty("transform");
        next.push(el);
        continue;
      }
      const p = Math.min(1, Math.max(0, (start - rect.top) / span));
      if (p >= 1) {
        el.classList.add("is-in");
        el.style.removeProperty("opacity");
        el.style.removeProperty("transform");
        continue;
      }
      el.style.opacity = String(Math.round((0.04 + p * 0.96) * 1000) / 1000);
      el.style.transform = `translate3d(0, ${((1 - p) * riseFor(el)).toFixed(2)}px, 0)`;
      next.push(el);
    }
    active = next;
    if (!active.length) {
      removeEventListener("scroll", schedule);
      removeEventListener("resize", schedule);
    }
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  window.addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule, { passive: true });
  update();
}

export function initReveal() {
  // Measured and bound after the first paint: first style and layout stay
  // small, and nothing on the first screen is hidden or moved.
  afterFirstPaint(() => {
    const items = revealTargets(document.querySelectorAll(REVEAL_SELECTOR));
    if (!items.length) return;
    attachScrollReveal(readyReveals(items));
  });
}

/** The live background on every page: three light layers, one scroll depth,
 *  no frames while the tab is hidden, and a still picture for less motion.
 *  Scroll depth is handled by CSS scroll timelines; no scroll listener or
 *  requestAnimationFrame loop writes background values here. */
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

  // Scroll depth and the light drift run on CSS scroll timelines in the
  // browser's compositor. No scroll listener and no root custom properties
  // are written here, so a flick never recalculates the whole page.
  const pause = () => {
    root.classList.toggle("is-paused", document.hidden);
  };
  document.addEventListener("visibilitychange", pause);
  pause();
}

/** A small pull toward the pointer on the primary button. Fine pointers only. */
export function initMagnetic() {
  const buttons = Array.from(document.querySelectorAll("[data-magnetic]"));
  if (!buttons.length) return;
  if (!canTilt()) return;

  for (const button of buttons) {
    let frame = 0;
    const move = (event) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const rect = button.getBoundingClientRect();
        const x = Math.max(-1, Math.min(1, (event.clientX - rect.left - rect.width / 2) / (rect.width / 2)));
        const y = Math.max(-1, Math.min(1, (event.clientY - rect.top - rect.height / 2) / (rect.height / 2)));
        button.style.setProperty("--mx", `${(x * 6).toFixed(1)}px`);
        button.style.setProperty("--my", `${(y * 4).toFixed(1)}px`);
      });
    };
    const reset = () => {
      if (frame) cancelAnimationFrame(frame);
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
  clearTimeout(progressTimer);
  progressTimer = setTimeout(() => progressStop(), 45000);
}

export function progressStop() {
  const bar = document.querySelector("[data-progress]");
  clearTimeout(progressTimer);
  delete document.documentElement.dataset.busy;
  if (!bar) return;
  bar.dataset.state = "done";
  setTimeout(() => {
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

/** The section scene follows the scroll without a scroll listener. The wash
 *  palette switches when the 45% line crosses into the next section. */
export function initScrollScene() {
  const sections = Array.from(document.querySelectorAll("[data-section]"));
  const wash = document.querySelector(".scene__wash");
  if (!sections.length || !wash) return;
  const apply = (index) => {
    const scene = sections[index]?.dataset.section || "";
    if (scene && wash.dataset.scene !== scene) wash.dataset.scene = scene;
  };
  if (reduceMotion()) {
    apply(0);
    return;
  }
  let current = -1;
  let tops = [];
  const measure = () => {
    const y = scrollY || 0;
    tops = sections.map((section) => section.getBoundingClientRect().top + y);
  };
  const update = () => {
    const y = scrollY || 0;
    const mid = y + innerHeight * 0.45;
    let index = 0;
    for (let i = 0; i < tops.length; i += 1) {
      if (mid >= tops[i]) index = i;
    }
    if (index !== current) {
      current = index;
      apply(index);
    }
  };
  measure();
  update();
  if (!("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver(() => update(), {
    rootMargin: "-44.8% 0px -55% 0px",
    threshold: 0,
  });
  for (const section of sections) observer.observe(section);
  const remeasure = () => {
    measure();
    update();
  };
  addEventListener("resize", remeasure, { passive: true });
  addEventListener("load", remeasure, { passive: true });
}

/** Glass panels brighten a little as they enter the viewport. */
export function initGlassLit() {
  const panels = Array.from(document.querySelectorAll(".glass"));
  if (!panels.length || !("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-lit");
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "-8% 0px -12% 0px", threshold: 0.05 },
  );
  panels.forEach((panel) => observer.observe(panel));
}

/** Small 3D tilt on cards. Fine pointers only, never on touch. */
export function initTilt() {
  const cards = Array.from(document.querySelectorAll("[data-tilt]"));
  if (!cards.length) return;
  if (!canTilt()) return;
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
      if (!frame) frame = requestAnimationFrame(apply);
    });
    const reset = () => {
      if (frame) cancelAnimationFrame(frame);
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
  const reduce = reduceMotion();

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
    setTimeout(() => nav.classList.remove("is-pop"), 300);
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

  addEventListener("resize", () => place(currentLink), { passive: true });
  document.addEventListener("uplift:lang", () => setTimeout(() => place(currentLink), 60));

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
        clearTimeout(timer);
        timer = setTimeout(() => ticker.classList.remove("is-paused"), 2600);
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

const MONTHS = {
  "en-GB": "Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept|Oct|Nov|Dec",
  "de-DE": "Jan.|Feb.|März|Apr.|Mai|Juni|Juli|Aug.|Sept.|Okt.|Nov.|Dez.",
  "es-ES": "ene|feb|mar|abr|may|jun|jul|ago|sept|oct|nov|dic",
  "fr-FR": "janv.|févr.|mars|avr.|mai|juin|juil.|août|sept.|oct.|nov.|déc.",
  "tr-TR": "Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara",
};

export function formatDay(date, locale = dateLocale(), utc = false) {
  const month = utc ? date.getUTCMonth() : date.getMonth();
  const day = utc ? date.getUTCDate() : date.getDate();
  const year = utc ? date.getUTCFullYear() : date.getFullYear();
  const name = (MONTHS[locale] || MONTHS["en-GB"]).split("|")[month];
  return `${day}${locale === "de-DE" ? "." : ""} ${name} ${year}`;
}

export function formatDate(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return formatDay(date, dateLocale());
}

export function formatNumber(value, locale = numberLocale(), digits = 3) {
  const number = Number(value) || 0;
  if (!Number.isFinite(number)) return String(number);
  const marks = {
    "en-GB": [",", "."],
    "de-DE": [".", ","],
    "es-ES": [".", ","],
    "fr-FR": ["\u202f", ","],
    "tr-TR": [".", ","],
  }[locale] || [",", "."];
  const factor = 10 ** digits;
  const scaled = Math.round(Math.abs(number) * factor + 1e-9);
  const wholeRaw = String(Math.floor(scaled / factor));
  const frac = digits ? String(scaled % factor).padStart(digits, "0").replace(/0+$/, "") : "";
  const whole = wholeRaw.length >= (locale === "es-ES" ? 5 : 4)
    ? wholeRaw.replace(/\B(?=(\d{3})+(?!\d))/g, marks[0])
    : wholeRaw;
  const out = whole + (frac ? marks[1] + frac : "");
  return (number < 0 && out !== "0" ? "-" : "") + out;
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

    input.addEventListener("input", () => {
      input.removeAttribute("aria-invalid");
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const email = input.value.trim();
      if (!isEmail(email)) {
        input.setAttribute("aria-invalid", "true");
        setMessage(message, t("wait.bad"), "error");
        input.focus();
        return;
      }

      const labelNode = button.querySelector("span") || button;
      const label = labelNode.textContent;
      button.disabled = true;
      labelNode.textContent = t("wait.saving");
      setMessage(message, "", null);
      input.removeAttribute("aria-invalid");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort("timeout"), 15000);
      let timedOut = false;

      try {
        const response = await fetch(WAITLIST_ENDPOINT, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            email,
            source: root.dataset.source || "landing",
            ...(waitlistHost() ? { host: waitlistHost() } : {}),
          }),
          signal: controller.signal,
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
        if (response.status === 400) {
          input.setAttribute("aria-invalid", "true");
          setMessage(message, t("wait.bad"), "error");
          input.focus();
          return;
        }
        if (response.status === 429) {
          setMessage(message, t("wait.rate"), "error");
          return;
        }
        setMessage(message, t("wait.failed"), "error");
      } catch (error) {
        timedOut = error?.name === "AbortError" && controller.signal.reason === "timeout";
        setMessage(message, t(timedOut ? "wait.timeout" : "wait.offline"), "error");
      } finally {
        clearTimeout(timer);
        button.disabled = false;
        labelNode.textContent = label;
      }
    });
  }
}

export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js?v=1.50.0", { updateViaCache: "none" }).then((registration) => {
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
