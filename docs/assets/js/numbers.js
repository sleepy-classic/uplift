// Uplift — the public numbers. One cached answer from the worker feeds the
// home strip and the plain /numbers page. No key, no owner data, no guesses.
import { VERSION } from "./config.js?v=1.41.8";
import { dateLocale, getLang, initLanguage, numberLocale, t } from "./i18n.js?v=1.41.8";
import { initAura, initTheme, registerServiceWorker } from "./ui.js?v=1.41.8";
import { initPageView } from "./stats.js?v=1.41.8";

const API = "/numbers/api";

/** The three public numbers, or null when there is nothing true to show. */
export function visibleNumbers(data) {
  const checks = Math.max(0, Number(data?.checks?.total) || 0);
  const upgrades = Math.max(0, Number(data?.upgrades?.total) || 0);
  const published = Math.max(0, Number(data?.published) || 0);
  if (checks === 0 && upgrades === 0 && published === 0) return null;
  return { checks, upgrades, published };
}

/** Ease-out count value. At progress 1 it is exactly the target. */
export function countAt(target, progress) {
  const value = Math.max(0, Number(target) || 0);
  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  return Math.round(value * (1 - (1 - p) ** 3));
}

export function weekSeries(data) {
  return Array.isArray(data?.days) ? data.days.slice(-7) : [];
}

function formatCount(value) {
  return new Intl.NumberFormat(numberLocale()).format(Number(value) || 0);
}

function formatDate(value, options = { day: "numeric", month: "short" }) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(dateLocale(), { ...options, timeZone: "UTC" }).format(date);
}

function formatDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(dateLocale(), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date);
}

function setNumber(node, value) {
  if (node) node.textContent = formatCount(value);
}

function animateNumber(node, target, duration = 900) {
  if (!node) return;
  if (document.hidden) {
    setNumber(node, target);
    return;
  }
  const box = node.closest(".live-numbers__item, .number-card");
  if (box) {
    box.classList.add("is-counting");
    window.setTimeout(() => box.classList.remove("is-counting"), 900);
  }
  const start = performance.now();
  const step = (now) => {
    const p = Math.min((now - start) / duration, 1);
    node.textContent = formatCount(countAt(target, p));
    if (p < 1) window.requestAnimationFrame(step);
  };
  window.requestAnimationFrame(step);
}

async function readNumbers() {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(API, {
      headers: { accept: "application/json" },
      credentials: "omit",
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

function initLiveNumbers() {
  const strip = document.querySelector("[data-live-numbers]");
  if (!strip) return;
  const link = strip.querySelector("[data-numbers-link]");
  if (link) link.href = `/numbers?lang=${encodeURIComponent(getLang())}`;

  void readNumbers().then((data) => {
    const numbers = visibleNumbers(data);
    if (!numbers) {
      strip.hidden = true;
      return;
    }
    strip.hidden = false;
    strip.dataset.state = "ready";
    const nodes = {
      checks: strip.querySelector('[data-number="checks"]'),
      upgrades: strip.querySelector('[data-number="upgrades"]'),
      published: strip.querySelector('[data-number="published"]'),
    };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const run = () => {
      if (reduced) {
        setNumber(nodes.checks, numbers.checks);
        setNumber(nodes.upgrades, numbers.upgrades);
        setNumber(nodes.published, numbers.published);
        return;
      }
      animateNumber(nodes.checks, numbers.checks);
      animateNumber(nodes.upgrades, numbers.upgrades);
      animateNumber(nodes.published, numbers.published);
    };
    if (!("IntersectionObserver" in window)) {
      run();
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        observer.disconnect();
        run();
      },
      { threshold: 0.35 },
    );
    observer.observe(strip);
  });
}

function initNumbersPage() {
  const page = document.querySelector("[data-numbers-page]");
  if (!page) return;
  const loading = page.querySelector("[data-numbers-loading]");
  const empty = page.querySelector("[data-numbers-empty]");
  const grid = page.querySelector("[data-numbers-grid]");
  const updated = page.querySelector("[data-numbers-updated]");
  const week = page.querySelector("[data-numbers-week]");
  const weekBars = page.querySelector("[data-week-bars]");
  const weekEmpty = page.querySelector("[data-week-empty]");
  const newest = page.querySelector("[data-numbers-newest]");
  const newestBody = page.querySelector("[data-newest-body]");
  const last = page.querySelector("[data-numbers-last]");
  const lastBody = page.querySelector("[data-last-body]");

  const showEmpty = () => {
    if (loading) loading.hidden = true;
    if (empty) empty.hidden = false;
    if (grid) grid.hidden = true;
    if (updated) updated.hidden = true;
    for (const section of [week, newest, last]) if (section) section.hidden = true;
  };

  void readNumbers().then((data) => {
    const numbers = visibleNumbers(data);
    if (!numbers) {
      showEmpty();
      return;
    }
    if (loading) loading.hidden = true;
    if (empty) empty.hidden = true;
    if (grid) grid.hidden = false;
    const countNodes = [
      [page.querySelector('[data-number="checks"]'), numbers.checks],
      [page.querySelector('[data-number="upgrades"]'), numbers.upgrades],
      [page.querySelector('[data-number="published"]'), numbers.published],
    ];
    const showCounts = () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        countNodes.forEach(([node, value]) => setNumber(node, value));
      } else {
        countNodes.forEach(([node, value]) => animateNumber(node, value));
      }
    };
    if (grid && "IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        if (!entries[0]?.isIntersecting) return;
        observer.disconnect();
        showCounts();
      }, { threshold: 0.3 });
      observer.observe(grid);
    } else {
      showCounts();
    }

    if (updated) {
      const when = formatDateTime(data.updatedAt);
      updated.textContent = when ? t("numbers.updated").replace("{time}", when) : "";
      updated.hidden = !when;
    }

    if (week && weekBars) {
      const days = weekSeries(data);
      const total = days.reduce((sum, day) => sum + (Number(day.checks) || 0), 0);
      week.hidden = false;
      if (!days.length || total === 0) {
        weekBars.replaceChildren();
        if (weekEmpty) {
          weekEmpty.hidden = false;
          weekEmpty.textContent = t("numbers.weekEmpty");
        }
      } else {
        if (weekEmpty) weekEmpty.hidden = true;
        const max = Math.max(...days.map((day) => Number(day.checks) || 0), 1);
        weekBars.replaceChildren(
          ...days.map((day) => {
            const count = Number(day.checks) || 0;
            const item = document.createElement("li");
            item.className = "numbers-bar";
            const fullDate = formatDate(day.date, { dateStyle: "medium" });
            item.setAttribute(
              "aria-label",
              t("numbers.day")
                .replace("{date}", fullDate)
                .replace("{count}", formatCount(count)),
            );
            const fill = document.createElement("span");
            fill.className = "numbers-bar__fill";
            fill.style.setProperty("--h", `${Math.max(2, Math.round((count / max) * 100))}%`);
            const label = document.createElement("span");
            label.className = "numbers-bar__label";
            label.textContent = formatDate(day.date, { day: "numeric" });
            item.append(fill, label);
            return item;
          }),
        );
      }
    }

    if (newest && newestBody) {
      newest.hidden = false;
      const site = data.newest;
      if (!site?.host) {
        newestBody.replaceChildren(Object.assign(document.createElement("p"), {
          className: "numbers-muted",
          textContent: t("numbers.noNewest"),
        }));
      } else {
        const host = document.createElement(site.slug ? "a" : "span");
        host.className = "numbers-site__host";
        host.textContent = site.host;
        if (site.slug) host.href = `/s/${encodeURIComponent(site.slug)}`;
        const parts = [host];
        if (site.title) {
          const title = document.createElement("p");
          title.className = "numbers-site__title";
          title.textContent = site.title;
          parts.push(title);
        }
        if (site.when) {
          const time = document.createElement("time");
          time.dateTime = site.when;
          time.textContent = formatDate(site.when, { dateStyle: "medium" });
          parts.push(time);
        }
        newestBody.replaceChildren(...parts);
      }
    }

    if (last && lastBody) {
      last.hidden = false;
      const check = data.lastCheck;
      if (!check?.host) {
        lastBody.replaceChildren(Object.assign(document.createElement("p"), {
          className: "numbers-muted",
          textContent: t("numbers.noCheck"),
        }));
      } else {
        const host = document.createElement("p");
        host.className = "numbers-site__host";
        host.textContent = check.host;
        const score = document.createElement("p");
        score.className = "numbers-site__score";
        score.textContent = t("numbers.score").replace("{score}", formatCount(check.score));
        const parts = [host, score];
        if (check.when) {
          const time = document.createElement("time");
          time.dateTime = check.when;
          time.textContent = formatDate(check.when, { dateStyle: "medium" });
          parts.push(time);
        }
        lastBody.replaceChildren(...parts);
      }
    }
  });
}

if (typeof document !== "undefined") {
  document.querySelectorAll("[data-version]").forEach((node) => {
    node.textContent = VERSION;
  });
  if (document.querySelector("[data-numbers-page]")) {
    initLanguage();
    initAura();
    initTheme();
    initPageView();
    registerServiceWorker();
    initNumbersPage();
  } else {
    initAura();
    initLiveNumbers();
  }
}
