// Uplift — shared UI: theme, reveal, waitlist, small format helpers.
import { WAITLIST_ENDPOINT } from "./config.js?v=1.1.0";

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
      button.setAttribute("aria-label", light ? "Use the dark theme" : "Use the light theme");
      button.title = light ? "Dark theme" : "Light theme";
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

export function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} bytes`;
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatNumber(value) {
  return new Intl.NumberFormat("de-DE").format(Number(value) || 0);
}

export function formatDate(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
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
        setMessage(message, "Check the address. It needs an @ and a dot, like you@your-shop.de.", "error");
        input.focus();
        return;
      }

      const label = button.textContent;
      button.disabled = true;
      button.textContent = "Saving…";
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
        setMessage(message, "We could not save that just now. Try again in a minute.", "error");
      } catch {
        setMessage(message, "No connection to the server. Try again in a minute.", "error");
      } finally {
        button.disabled = false;
        button.textContent = label;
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
