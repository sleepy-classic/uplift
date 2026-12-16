// Uplift — pricing page: copy, language, theme, compare tabs and plan dialog.
import { WAITLIST_ENDPOINT } from "./config.js?v=1.49.0";
import { initAura } from "./ui.js?v=1.49.0";
import { COPY, LANGS } from "./pricing-copy.js?v=1.49.0";
import { paintFirst } from "./paint.js?v=1.49.0";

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
  for (const button of document.querySelectorAll("[data-lang-switch]")) {
    button.setAttribute("aria-pressed", button.getAttribute("data-lang-switch") === lang ? "true" : "false");
  }
  if (dialog?.open) setDialogCopy();
}

function setLang(next) {
  lang = LANGS.includes(next) ? next : "en";
  try {
    localStorage.setItem(STORE_KEY, lang);
  } catch {
    /* private window */
  }
  applyCopy();
}

function setDialogCopy() {
  const name = dialogPlan === "max" ? copy("plan.max.name") : dialogPlan === "code" ? copy("code.title") : copy("plan.premium.name");
  if (title) title.textContent = copy("dialog.title").replace("{plan}", name);
  if (lede) lede.textContent = copy("dialog.lede");
  if (msg) {
    msg.textContent = "";
    msg.removeAttribute("data-state");
  }
  if (form) form.hidden = false;
  if (done) done.hidden = true;
}

function openPlan(plan) {
  dialogPlan = plan === "max" ? "max" : plan === "code" ? "code" : "premium";
  if (!dialog) return;
  setDialogCopy();
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
  window.setTimeout(() => email?.focus(), 40);
}

function closeDialog() {
  if (!dialog) return;
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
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
    email?.focus();
    return;
  }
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

function initCompare() {
  const table = document.querySelector("[data-compare-table]");
  const tabs = [...document.querySelectorAll("[data-compare-tab]")];
  if (!table || !tabs.length) return;
  for (const tab of tabs) {
    tab.addEventListener("click", () => {
      const plan = tab.getAttribute("data-compare-tab") || "free";
      table.dataset.activePlan = plan;
      for (const other of tabs) {
        other.setAttribute("aria-selected", other === tab ? "true" : "false");
      }
    });
  }
}

function init() {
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
  initCompare();
  for (const button of document.querySelectorAll("[data-open-plan]")) {
    button.addEventListener("click", () => openPlan(button.getAttribute("data-open-plan")));
  }
  for (const button of document.querySelectorAll("[data-lang-switch]")) {
    button.addEventListener("click", () => {
      const next = button.getAttribute("data-lang-switch");
      // The pressed look lands on this paint; the copy follows.
      void paintFirst(() => {
        for (const other of document.querySelectorAll("[data-lang-switch]")) {
          other.setAttribute("aria-pressed", other.getAttribute("data-lang-switch") === next ? "true" : "false");
        }
      }).then(() => setLang(next));
    });
  }
  form?.addEventListener("submit", submitPlan);
  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) closeDialog();
  });
  dialog?.addEventListener("close", () => {
    if (form) form.hidden = false;
    if (done) done.hidden = true;
    if (email) email.value = "";
  });
}

init();
