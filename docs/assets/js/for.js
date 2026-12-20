// Uplift — one category page. The copy is static; this file only loads the
// real wall pages of this kind and adds their score and score card link.
import { VERSION, WALL_ENDPOINT } from "./config.js?v=1.51.0";
import { categoryBySlug, examplesFor } from "./categories.js?v=1.51.0";
import { initLanguage, t, translationsReady } from "./i18n.js?v=1.51.0";
import { initReveals, initWords } from "./live.js?v=1.51.0";
import { initAura, initGlassLit, initScrollScene, initTheme, registerServiceWorker } from "./ui.js?v=1.51.0";

const root = document.documentElement;
const slug = categoryBySlug(root.getAttribute("data-for"))?.slug || "";
const els = {
  list: document.querySelector("[data-for-examples]"),
  empty: document.querySelector("[data-for-empty]"),
  error: document.querySelector("[data-for-error]"),
  count: document.querySelector("[data-for-count]"),
};

initLanguage();
void translationsReady().then(() => initWords(document.querySelector(".for-title")));
initReveals();
initTheme();
initAura();
initGlassLit();
initScrollScene();
registerServiceWorker();

function formatScore(value) {
  return new Intl.NumberFormat(document.documentElement.lang || "en", {
    maximumFractionDigits: 1,
  }).format(Number(value) || 0);
}

function exampleCard(site, index) {
  const card = document.createElement("article");
  card.className = "for-example glass";
  card.style.setProperty("--i", String(index));

  const host = document.createElement("h3");
  host.className = "for-example__host";
  host.textContent = site.host;

  const scores = document.createElement("p");
  scores.className = "for-example__scores";
  const before = document.createElement("span");
  before.className = "for-example__score";
  before.textContent = formatScore(site.scoreBefore);
  before.title = t("for.score");
  const arrow = document.createElement("span");
  arrow.className = "for-example__arrow";
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "→";
  const after = document.createElement("span");
  after.className = "for-example__score for-example__score--after";
  after.textContent = formatScore(site.scoreAfter);
  after.title = t("for.score");
  scores.append(before, arrow, after);

  const link = document.createElement("a");
  link.className = "for-example__card";
  link.href = `/card?host=${encodeURIComponent(site.host)}&v=1`;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = t("for.card");

  card.append(host, scores, link);
  return card;
}

function render(sites) {
  const examples = examplesFor(sites, slug);
  if (els.list) els.list.replaceChildren(...examples.map(exampleCard));
  if (els.empty) els.empty.hidden = examples.length > 0;
  if (els.error) els.error.hidden = true;
  if (els.count) {
    els.count.textContent = examples.length
      ? t("for.found").replace("{count}", String(examples.length))
      : "";
  }
}

function showError() {
  if (els.list) els.list.replaceChildren();
  if (els.empty) els.empty.hidden = true;
  if (els.error) els.error.hidden = false;
  if (els.count) els.count.textContent = "";
}

let sites = null;
let wallController = null;

async function load() {
  if (!slug) {
    showError();
    return;
  }
  wallController?.abort();
  const controller = new AbortController();
  wallController = controller;
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(WALL_ENDPOINT, {
      headers: { accept: "application/json" },
      credentials: "omit",
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) throw new Error("wall");
    const payload = await response.json();
    if (!Array.isArray(payload?.sites)) throw new Error("shape");
    if (wallController !== controller) return;
    sites = payload.sites;
    render(sites);
  } catch {
    if (wallController === controller) showError();
  } finally {
    clearTimeout(timer);
    if (wallController === controller) wallController = null;
  }
}

document.addEventListener("uplift:lang", () => {
  if (sites) render(sites);
});
document.addEventListener("uplift:leave", () => {
  wallController?.abort();
  wallController = null;
});
document.addEventListener("uplift:restore", () => {
  if (sites) render(sites);
  else void load();
});

document.querySelectorAll("[data-version]").forEach((node) => {
  node.textContent = VERSION;
});

void load();
