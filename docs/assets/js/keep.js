// Uplift — keep one upgraded page free. One name, no account, one key.
import { VERSION } from "./config.js?v=1.41.1";
import { initLanguage, t } from "./i18n.js?v=1.41.1";
import { initAura, initTheme, registerServiceWorker } from "./ui.js?v=1.41.1";

const API = "/publish/api";
const HTML_KEY = "uplift:keep:html";
const KEY_PREFIX = "uplift:keep:";
const SLUG_MIN = 3;
const SLUG_MAX = 40;

const els = {
  ui: document.querySelector("[data-keep-ui]"),
  empty: document.querySelector("[data-keep-empty]"),
  form: document.querySelector("[data-keep-form]"),
  input: document.querySelector("#keep-name"),
  submit: document.querySelector("[data-keep-submit]"),
  message: document.querySelector("[data-keep-msg]"),
};

initLanguage();
initTheme();
initAura();
registerServiceWorker();
document.querySelectorAll("[data-version]").forEach((node) => {
  node.textContent = VERSION;
});

let html = "";
try {
  html = sessionStorage.getItem(HTML_KEY) || "";
} catch {
  html = "";
}

if (!html) {
  if (els.ui) els.ui.hidden = true;
  if (els.empty) els.empty.hidden = false;
} else if (els.input) {
  window.setTimeout(() => els.input.focus(), 40);
}

function slugify(value) {
  return String(value ?? "")
    .replace(/ä/gi, "ae")
    .replace(/ö/gi, "oe")
    .replace(/ü/gi, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, SLUG_MAX);
}

function makeKey() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function setMessage(text, state = "") {
  if (!els.message) return;
  els.message.textContent = text;
  els.message.dataset.state = state;
}

function saveKeys(slug, key) {
  try {
    localStorage.setItem(`${KEY_PREFIX}${slug}`, key);
    localStorage.setItem("uplift:keep:last", key);
  } catch {
    /* private mode: the edit address still carries the key */
  }
}

els.input?.addEventListener("input", () => {
  const clean = slugify(els.input.value);
  if (els.input.value !== clean) els.input.value = clean;
  setMessage("");
});

els.form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!html) return;
  const slug = slugify(els.input?.value || "");
  if (slug.length < SLUG_MIN) {
    setMessage(t("freeKeep.rules"), "error");
    els.input?.focus();
    return;
  }
  if (els.submit) els.submit.disabled = true;
  setMessage(t("freeKeep.working"), "working");
  const key = makeKey();
  try {
    const response = await fetch(`${API}?action=keep`, {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ slug, html, key }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.ok) {
      setMessage(payload?.error?.message || t("freeKeep.error"), "error");
      if (els.submit) els.submit.disabled = false;
      return;
    }
    saveKeys(payload.site?.slug || slug, key);
    try {
      sessionStorage.removeItem(HTML_KEY);
    } catch {
      /* nothing to clean */
    }
    window.location.href = `/edit/${key}`;
  } catch {
    setMessage(t("freeKeep.error"), "error");
    if (els.submit) els.submit.disabled = false;
  }
});
