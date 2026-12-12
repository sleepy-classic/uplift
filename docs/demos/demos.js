// Demo sites: two languages, a language memory and honest demo forms.
// Owner copy from the public upl-owner endpoint is layered over the built-in
// JSON. A failed request leaves the built-in page exactly as it was.
import { OWNER_ENDPOINT } from "../assets/js/config.js?v=1.41.9";
import { demoFromPath, mergeDemoCopy } from "./copy.js?v=1.41.9";

const KEY = "uplift:lang";
const SHARED = {
  de: {
    "bar.demo": "Eine Demo von Uplift",
    "bar.cta": "Eigene Seite bauen",
    "form.sent": "Demo-Formular: Es wird nichts gesendet.",
  },
  en: {
    "bar.demo": "A demo by Uplift",
    "bar.cta": "Make your own page",
    "form.sent": "Demo form: nothing is sent.",
  },
};

const node = document.getElementById("demo-copy");
let baseCopy = { de: {}, en: {} };
try {
  baseCopy = JSON.parse(node?.textContent || "{}");
} catch {
  baseCopy = { de: {}, en: {} };
}

const slug = demoFromPath(location.pathname);
let savedCopy = null;
let copy = baseCopy;

const normalize = (value) => (String(value || "").slice(0, 2).toLowerCase() === "en" ? "en" : "de");
const param = new URLSearchParams(location.search).get("lang");
let lang = normalize(param || localStorage.getItem(KEY) || document.documentElement.lang);
if (!localStorage.getItem(KEY)) lang = "de";

const text = (key) => copy[lang]?.[key] ?? copy.de?.[key] ?? SHARED[lang]?.[key] ?? SHARED.de[key] ?? "";

const ownerDefaults = new Map();
for (const el of document.querySelectorAll("[data-owner-name], [data-owner-hours], [data-owner-phone], [data-owner-address]")) {
  const link = el.closest("a");
  ownerDefaults.set(el, {
    text: el.textContent,
    hidden: el.hidden,
    href: link ? link.getAttribute("href") : null,
    link,
  });
}

function applyOwnerFields(owner = {}) {
  for (const [el, fallback] of ownerDefaults) {
    const key = el.hasAttribute("data-owner-name") ? "name" : el.hasAttribute("data-owner-hours") ? "hours" : el.hasAttribute("data-owner-address") ? "address" : "phone";
    const value = key === "address" && owner.address ? [owner.name, owner.address].filter(Boolean).join(" · ") : owner[key] || fallback.text;
    if (el.textContent !== value) el.textContent = value;
    if (key === "hours") {
      el.hidden = fallback.hidden ? !owner.hours : false;
      const box = el.closest(".hours");
      if (box) {
        const table = box.querySelector("dl");
        const note = box.querySelector('[data-copy="hours.note"]');
        if (table) table.hidden = Boolean(owner.hours);
        if (note) note.hidden = Boolean(owner.hours);
      }
    }
    if (key === "phone" && fallback.link) {
      fallback.link.setAttribute("href", owner.phone ? `tel:${owner.phone.replace(/[^\d+]/g, "")}` : fallback.href);
    }
  }
}

const itemsBox = document.querySelector("[data-owner-items]");
const builtInItems = itemsBox ? itemsBox.innerHTML : "";

function renderItems(list) {
  const box = itemsBox;
  if (!box) return;
  if (!Array.isArray(list)) {
    if (builtInItems && box.innerHTML !== builtInItems) box.innerHTML = builtInItems;
    return;
  }
  const template = box.firstElementChild;
  if (!template) return;
  const sample = template.cloneNode(true);
  box.textContent = "";
  for (const item of list) {
    const card = sample.cloneNode(true);
    card.querySelector(".tag")?.remove();
    const title = card.querySelector("h3");
    if (title) title.textContent = item.title || "";
    const note = card.querySelector("p:not(.pack__price)");
    if (note) note.textContent = item.note || "";
    const price = card.querySelector(".bread__price, .pack__price span");
    if (price) {
      if (item.price) price.textContent = item.price;
      else price.remove();
    }
    if (slug === "feld") card.querySelector("ul")?.remove();
    box.append(card);
  }
}

function apply() {
  const merged = mergeDemoCopy(baseCopy, savedCopy, slug);
  copy = merged.copy;
  const owner = merged.owner[lang] || {};
  const items = merged.items[lang];

  document.documentElement.lang = lang;
  for (const el of document.querySelectorAll("[data-copy]")) {
    const value = text(el.getAttribute("data-copy"));
    if (value) el.textContent = value;
  }
  for (const el of document.querySelectorAll("[data-copy-html]")) {
    const value = text(el.getAttribute("data-copy-html"));
    if (value) el.innerHTML = value;
  }
  for (const el of document.querySelectorAll("[data-copy-attr]")) {
    for (const pair of el.getAttribute("data-copy-attr").split(";")) {
      const [attr, key] = pair.split(":").map((part) => part && part.trim());
      const value = key && text(key);
      if (attr && value) el.setAttribute(attr, value);
    }
  }
  for (const button of document.querySelectorAll("[data-lang]")) {
    const active = button.getAttribute("data-lang") === lang;
    button.setAttribute("aria-pressed", active ? "true" : "false");
    button.querySelector("span").textContent = button.getAttribute("data-lang").toUpperCase();
  }
  if (text("meta.title")) document.title = text("meta.title");
  const desc = document.querySelector('meta[name="description"]');
  if (desc && text("meta.desc")) desc.setAttribute("content", text("meta.desc"));

  applyOwnerFields(owner);
  renderItems(items);
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* private mode */
  }
}

for (const button of document.querySelectorAll("[data-lang]")) {
  button.addEventListener("click", () => {
    lang = normalize(button.getAttribute("data-lang"));
    apply();
  });
}

for (const form of document.querySelectorAll("[data-demo-form]")) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const msg = form.querySelector("[data-form-msg]");
    if (msg) {
      msg.textContent = text("form.sent");
      msg.hidden = false;
    }
    form.reset();
  });
}

apply();

// Fetch the saved copy without blocking the first paint. Fallback is the page.
(async () => {
  if (!slug) return;
  try {
    const response = await fetch(`${OWNER_ENDPOINT}?demo=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return;
    const data = await response.json();
    if (data?.copy && typeof data.copy === "object") {
      savedCopy = data.copy;
      apply();
    }
  } catch {
    /* offline or function down: keep the built-in copy */
  }
})();
