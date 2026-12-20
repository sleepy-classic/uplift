// Uplift — pricing page: copy, language, theme and plan dialog.
import { WAITLIST_ENDPOINT } from "./config.js?v=1.51.0";
import { initAura, initReveal } from "./aura.js?v=1.51.0";
import { COPY, LANGS } from "./pricing-copy.js?v=1.51.0";
import { paintFirst } from "./paint.js?v=1.51.0";
import { hydrateFirstScreen } from "./hydrate.js?v=1.51.0";

const STORE_KEY = "uplift:lang";
const THEME_KEY = "uplift:theme";
let lang = "en";
let dialogPlan = "premium";

const dialog = document.querySelector("[data-plan-dialog]");
const form = document.querySelector("[data-plan-form]");
const email = document.querySelector("#plan-email");
const msg = document.querySelector("[data-plan-msg]");
const done = document.querySelector("[data-plan-done]");
const title = document.querySelector("[data-dialog-title]");
const lede = document.querySelector("[data-dialog-lede]");
const submit = form?.querySelector('button[type="submit"]');

function copy(key) {
  return COPY[lang]?.[key] ?? COPY.en[key] ?? key;
}

function applyCopy() {
  document.documentElement.lang = lang;
  document.title = copy("meta.title");
  document.querySelector('meta[name="description"]')?.setAttribute("content", copy("meta.description"));
  for (const node of document.querySelectorAll("[data-copy]")) {
    node.textContent = copy(node.getAttribute("data-copy"));
  }
  for (const node of document.querySelectorAll("[data-copy-html]")) {
    node.innerHTML = copy(node.getAttribute("data-copy-html"));
  }
  for (const node of document.querySelectorAll("[data-copy-attr]")) {
    const [key, attr] = String(node.getAttribute("data-copy-attr") || "").split(":");
    if (key && attr) node.setAttribute(attr, copy(key));
  }
  pressLang();
  if (dialog?.open) setDialogCopy();
}

function pressLang() {
  for (const button of document.querySelectorAll("[data-lang-switch]")) {
    button.setAttribute("aria-pressed", button.getAttribute("data-lang-switch") === lang ? "true" : "false");
  }
}

function setLang(next, { defer = false } = {}) {
  lang = LANGS.includes(next) ? next : "en";
  pressLang();
  const apply = () => {
    try {
      localStorage.setItem(STORE_KEY, lang);
    } catch {
      /* private window */
    }
    applyCopy();
  };
  if (defer) void paintFirst().then(apply);
  else apply();
}

function setDialogCopy() {
  const name = dialogPlan === "max" ? copy("plan.max.name") : dialogPlan === "code" ? copy("code.title") : copy("plan.premium.name");
  if (title) title.textContent = copy("dialog.title").replace("{plan}", name);
  if (lede) lede.textContent = copy("dialog.lede");
  if (msg) {
    msg.textContent = "";
    msg.removeAttribute("data-state");
  }
  email?.removeAttribute("aria-invalid");
  if (form) form.hidden = false;
  if (done) done.hidden = true;
}

function openPlan(plan) {
  dialogPlan = plan === "max" ? "max" : plan === "code" ? "code" : "premium";
  if (!dialog) return;
  setDialogCopy();
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
  setTimeout(() => email?.focus(), 40);
}

function closeDialog() {
  if (!dialog) return;
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}

function trapDialogFocus(box) {
  if (!box) return;
  box.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const focusable = [...box.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");
    if (!focusable.length) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || !box.contains(active) || active === box) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !box.contains(active) || active === box) {
      event.preventDefault();
      first.focus();
    }
  });
}

function isEmail(value) {
  return /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(value);
}

async function submitPlan(event) {
  event.preventDefault();
  const value = String(email?.value || "").trim().toLowerCase();
  if (!isEmail(value)) {
    if (msg) {
      msg.textContent = copy("dialog.bad");
      msg.dataset.state = "error";
    }
    email?.setAttribute("aria-invalid", "true");
    email?.focus();
    return;
  }
  email?.removeAttribute("aria-invalid");
  const label = submit?.querySelector("span") || submit;
  const old = label?.textContent || "";
  if (submit) submit.disabled = true;
  if (label) label.textContent = copy("dialog.saving");
  if (msg) {
    msg.textContent = "";
    msg.removeAttribute("data-state");
  }
  const planName = dialogPlan === "max" ? "Max" : dialogPlan === "code" ? "Code 19 EUR" : "Premium";
  try {
    const response = await fetch(WAITLIST_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: value,
        source: "pricing",
        note: `Plan: ${planName}`,
      }),
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (response.ok && payload?.ok) {
      if (form) form.hidden = true;
      if (done) {
        done.hidden = false;
        done.setAttribute("tabindex", "-1");
        done.focus();
      }
      return;
    }
    if (msg) {
      msg.textContent = payload?.error?.message || copy("dialog.failed");
      msg.dataset.state = "error";
    }
  } catch {
    if (msg) {
      msg.textContent = copy("dialog.offline");
      msg.dataset.state = "error";
    }
  } finally {
    if (submit) submit.disabled = false;
    if (label) label.textContent = old || copy("dialog.button");
  }
}

function initTheme() {
  const button = document.querySelector("[data-theme-toggle]");
  if (!button) return;
  button.addEventListener("click", () => {
    const theme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    // The root tokens and the pressed state land on this paint; the save follows.
    void paintFirst(() => {
      document.documentElement.dataset.theme = theme;
      button.setAttribute("aria-pressed", theme === "light" ? "true" : "false");
      button.setAttribute("aria-label", theme === "light" ? "Use the dark theme" : "Use the light theme");
    }).then(() => {
      try {
        localStorage.setItem(THEME_KEY, theme);
      } catch {
        /* private window */
      }
    });
  });
}

function init() {
  hydrateFirstScreen();
  let saved = "";
  let fromUrl = "";
  try {
    saved = localStorage.getItem(STORE_KEY) || "";
    fromUrl = new URLSearchParams(window.location.search).get("lang") || "";
  } catch {
    /* private window */
  }
  if (LANGS.includes(fromUrl)) {
    lang = fromUrl;
    try {
      localStorage.setItem(STORE_KEY, lang);
    } catch {
      /* private window */
    }
  } else if (LANGS.includes(saved)) {
    lang = saved;
  } else if (LANGS.includes(document.documentElement.lang)) {
    lang = document.documentElement.lang;
  }
  applyCopy();
  initTheme();
  initAura();
  initReveal();
  for (const button of document.querySelectorAll("[data-open-plan]")) {
    button.addEventListener("click", () => openPlan(button.dataset.openPlan));
  }
  for (const button of document.querySelectorAll("[data-lang-switch]")) {
    button.addEventListener("click", () => setLang(button.dataset.langSwitch, { defer: true }));
  }
  form?.addEventListener("submit", submitPlan);
  trapDialogFocus(dialog);
  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) closeDialog();
  });
  dialog?.addEventListener("close", () => {
    if (form) form.hidden = false;
    if (done) done.hidden = true;
    if (email) email.value = "";
    email?.removeAttribute("aria-invalid");
  });
}

init();
