// Uplift — the private edit page. The key is sent to the server and checked
// there; this page never decides who may edit.
import { VERSION } from "./config.js?v=1.41.1";
import { initLanguage, t } from "./i18n.js?v=1.41.1";
import { initAura, initTheme, registerServiceWorker } from "./ui.js?v=1.41.1";

const API = "/publish/api";
const KEY_PREFIX = "uplift:keep:";

const els = {
  ui: document.querySelector("[data-edit-ui]"),
  unknown: document.querySelector("[data-edit-unknown]"),
  loading: document.querySelector("[data-edit-loading]"),
  loaded: document.querySelector("[data-edit-loaded]"),
  form: document.querySelector("[data-edit-form]"),
  live: document.querySelector("[data-edit-live]"),
  copy: document.querySelector("[data-edit-copy]"),
  headline: document.querySelector("#edit-headline"),
  line: document.querySelector("#edit-line"),
  bg: document.querySelector('input[name="bg"]'),
  ink: document.querySelector('input[name="ink"]'),
  accent: document.querySelector('input[name="accent"]'),
  save: document.querySelector("[data-edit-save]"),
  message: document.querySelector("[data-edit-msg]"),
};

initLanguage();
initTheme();
initAura();
registerServiceWorker();
document.querySelectorAll("[data-version]").forEach((node) => {
  node.textContent = VERSION;
});

const fromPath = window.location.pathname.match(/\/edit\/([a-f0-9]{32,128})/i)?.[1] || "";
const fromHash = window.location.hash.replace(/^#/, "").trim();
const key = /^[a-f0-9]{32,128}$/i.test(fromPath) ? fromPath : (/^[a-f0-9]{32,128}$/i.test(fromHash) ? fromHash : "");
let site = null;

function setMessage(text, state = "") {
  if (!els.message) return;
  els.message.textContent = text;
  els.message.dataset.state = state;
}

function showUnknown() {
  document.body.classList.add("is-unknown");
  if (els.ui) els.ui.hidden = true;
  if (els.unknown) els.unknown.hidden = false;
  document.title = t("edit.unknown");
}

function colour(value, fallback) {
  return /^#[0-9a-f]{6}$/i.test(String(value || "")) ? String(value).toLowerCase() : fallback;
}

function remember(slug) {
  try {
    if (!localStorage.getItem(`${KEY_PREFIX}${slug}`)) localStorage.setItem(`${KEY_PREFIX}${slug}`, key);
    localStorage.setItem("uplift:keep:last", key);
  } catch {
    /* the address still carries the key */
  }
}

function fill(edit = {}) {
  if (els.headline) els.headline.value = edit.headline || "";
  if (els.line) els.line.value = edit.line || "";
  const colors = edit.colors || {};
  if (els.bg) els.bg.value = colour(colors.bg, "#fbf7ef");
  if (els.ink) els.ink.value = colour(colors.ink, "#18130e");
  if (els.accent) els.accent.value = colour(colors.accent, "#9a6828");
}

function showLoaded(payload) {
  site = payload.site || null;
  if (els.loading) els.loading.hidden = true;
  if (els.loaded) els.loaded.hidden = false;
  if (els.form) els.form.hidden = false;
  if (els.live && site?.address) {
    els.live.href = site.address;
    els.live.textContent = site.address.replace(/^https?:\/\//, "");
  }
  fill(payload.edit);
  if (site?.slug) remember(site.slug);
}

async function load() {
  if (!key) {
    showUnknown();
    return;
  }
  try {
    const response = await fetch(`${API}?action=edit-load`, {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ key }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.ok) {
      showUnknown();
      return;
    }
    showLoaded(payload);
  } catch {
    showUnknown();
  }
}

async function copyLink() {
  if (!site?.address) return;
  let copied = false;
  try {
    await navigator.clipboard.writeText(site.address);
    copied = true;
  } catch {
    const box = document.createElement("textarea");
    box.value = site.address;
    box.setAttribute("readonly", "");
    box.style.position = "fixed";
    box.style.opacity = "0";
    document.body.append(box);
    box.select();
    copied = document.execCommand("copy");
    box.remove();
  }
  setMessage(t(copied ? "edit.copied" : "edit.copyError"), copied ? "ok" : "error");
}

els.copy?.addEventListener("click", () => void copyLink());

els.form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!key) return;
  if (els.save) els.save.disabled = true;
  setMessage(t("edit.saving"), "working");
  try {
    const response = await fetch(`${API}?action=edit-save`, {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        key,
        headline: els.headline?.value || "",
        line: els.line?.value || "",
        colors: {
          bg: els.bg?.value || "",
          ink: els.ink?.value || "",
          accent: els.accent?.value || "",
        },
      }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.ok) {
      setMessage(payload?.error?.message || t("edit.error"), "error");
      return;
    }
    if (payload.edit) fill(payload.edit);
    setMessage(t("edit.saved"), "ok");
  } catch {
    setMessage(t("edit.error"), "error");
  } finally {
    if (els.save) els.save.disabled = false;
  }
});

void load();
