// Uplift — /search. Reads one prebuilt index, filters it in the browser and
// keeps the choice in the address bar. No database call, no account.
import { VERSION } from "./config.js?v=1.50.0";
import {
  initAura,
  initGlassLit,
  initReveal,
  initScrollScene,
  initTheme,
  registerServiceWorker,
  yieldBudget,
} from "./ui.js?v=1.50.0";
import { afterPaint } from "./paint.js?v=1.50.0";
import { dateLocale, initLanguage, t } from "./i18n.js?v=1.50.0";
import { initPageView } from "./stats.js?v=1.50.0";
import {
  PAGE_SIZE,
  filterSites,
  readSearch,
  searchParamsFor,
} from "./search-core.js?v=1.50.0";

const el = {
  form: document.querySelector("[data-search-form]"),
  input: document.querySelector("[data-search-input]"),
  filters: document.querySelector("[data-search-filters]"),
  stylePills: document.querySelector("[data-style-pills]"),
  bandPills: document.querySelector("[data-band-pills]"),
  kindPills: document.querySelector("[data-kind-pills]"),
  clear: document.querySelector("[data-search-clear]"),
  count: document.querySelector("[data-search-count]"),
  loading: document.querySelector("[data-search-loading]"),
  error: document.querySelector("[data-search-error]"),
  empty: document.querySelector("[data-search-empty]"),
  list: document.querySelector("[data-search-list]"),
  moreWrap: document.querySelector("[data-search-more-wrap]"),
  more: document.querySelector("[data-search-more]"),
  retry: document.querySelector("[data-search-retry]"),
};

const state = { ...readSearch(location.search), limit: PAGE_SIZE };
let sites = [];
let controller = null;
let styles = [];
let timer = 0;
let observer = null;

initLanguage();
initTheme();
initReveal();
initAura();
initGlassLit();
initScrollScene();
initPageView();
registerServiceWorker();

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(dateLocale(), {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function pill(label, value, pressed, onPick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "search-pill";
  button.dataset.value = value;
  button.setAttribute("aria-pressed", pressed ? "true" : "false");
  button.textContent = label;
  button.addEventListener("click", () => {
    // A second press on a chosen filter clears it.
    onPick(button.getAttribute("aria-pressed") === "true" && value !== "all" ? "all" : value);
  });
  return button;
}

function syncPills() {
  for (const group of el.filters?.querySelectorAll("[data-style-pills], [data-band-pills], [data-kind-pills]") || []) {
    for (const button of group.querySelectorAll("[data-value]")) {
      const key = group.hasAttribute("data-style-pills") ? "style" : group.hasAttribute("data-band-pills") ? "band" : "kind";
      button.setAttribute("aria-pressed", button.dataset.value === state[key] ? "true" : "false");
    }
  }
}

function update(patch, { immediate = false } = {}) {
  Object.assign(state, patch);
  state.limit = PAGE_SIZE;
  clearTimeout(timer);
  // A chosen chip or Clear gets its pressed state on this frame; the list
  // rebuild follows after the paint. Typing waits for a quiet moment too.
  if (immediate) syncPills();
  const run = () => {
    writeUrl();
    syncPills();
    void render();
  };
  const later = () => void afterPaint().then(run);
  if (immediate) later();
  else timer = setTimeout(later, 120);
}

function writeUrl() {
  const query = searchParamsFor(state);
  const next = `${location.pathname}${query ? `?${query}` : ""}`;
  if (`${location.pathname}${location.search}` !== next) {
    window.history.replaceState(null, "", next);
  }
}

function filterRow() {
  if (!el.stylePills) return;
  const allStyles = pill(t("search.allStyles"), "all", state.style === "all", (value) => update({ style: value, q: state.q }, { immediate: true }));
  el.stylePills.replaceChildren(allStyles);
  for (const style of styles) {
    el.stylePills.append(
      pill(style.name, style.key, state.style === style.key, (value) => update({ style: value }, { immediate: true })),
    );
  }
}

function filterBand() {
  if (!el.bandPills) return;
  el.bandPills.replaceChildren(
    pill(t("search.allScores"), "all", state.band === "all", (value) => update({ band: value }, { immediate: true })),
    pill(t("search.high"), "high", state.band === "high", (value) => update({ band: value }, { immediate: true })),
    pill(t("search.mid"), "mid", state.band === "mid", (value) => update({ band: value }, { immediate: true })),
    pill(t("search.low"), "low", state.band === "low", (value) => update({ band: value }, { immediate: true })),
  );
}

function filterKind() {
  if (!el.kindPills) return;
  el.kindPills.replaceChildren(
    pill(t("search.allPages"), "all", state.kind === "all", (value) => update({ kind: value }, { immediate: true })),
    pill(t("search.upgrade"), "upgrade", state.kind === "upgrade", (value) => update({ kind: value }, { immediate: true })),
    pill(t("search.check"), "check", state.kind === "check", (value) => update({ kind: value }, { immediate: true })),
  );
}

function renderPills() {
  const values = [...new Set(sites.map((site) => String(site.style || "brand")))].sort();
  styles = values.map((key) => ({
    key,
    name: sites.find((site) => String(site.style || "brand") === key)?.styleName || key,
  }));
  filterRow();
  filterBand();
  filterKind();
  syncPills();
}

function link(label, href, external = false) {
  const a = document.createElement("a");
  a.className = "search-row__link";
  a.href = href;
  a.textContent = label;
  if (external) {
    a.target = "_blank";
    a.rel = "noopener";
  }
  return a;
}

function row(site, index) {
  const card = document.createElement("article");
  card.className = "search-row glass reveal";
  card.style.setProperty("--i", String(index));

  const identity = document.createElement("div");
  identity.className = "search-row__identity";
  const host = document.createElement("a");
  host.className = "search-row__host";
  host.href = `https://${site.host}`;
  host.target = "_blank";
  host.rel = "noopener";
  host.textContent = site.host;
  identity.append(host);
  if (site.title && site.title !== site.host) {
    const title = document.createElement("p");
    title.className = "search-row__title";
    title.textContent = site.title;
    identity.append(title);
  }

  const scores = document.createElement("p");
  scores.className = "search-row__scores";
  if (site.tookUpgrade && site.before !== site.after) {
    const before = document.createElement("span");
    before.className = "search-row__before";
    before.textContent = String(site.before);
    const arrow = document.createElement("span");
    arrow.className = "search-row__arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";
    const after = document.createElement("span");
    after.className = "search-row__after";
    after.textContent = String(site.after);
    scores.append(before, arrow, after);
  } else {
    scores.textContent = `${site.score}/100`;
  }

  const meta = document.createElement("p");
  meta.className = "search-row__meta";
  const style = document.createElement("span");
  style.className = "search-row__style";
  style.textContent = site.styleName || site.style;
  meta.append(style);

  const when = document.createElement("time");
  when.dateTime = site.when;
  when.textContent = formatDate(site.when);

  const links = document.createElement("div");
  links.className = "search-row__links";
  links.append(
    link(t("search.live"), `https://${site.host}`, true),
    link(t("search.card"), `/card?host=${encodeURIComponent(site.host)}&v=1`, true),
  );

  card.append(identity, scores, meta, when, links);
  return card;
}

function observeRows(rows) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || !("IntersectionObserver" in window)) {
    rows.forEach((item) => item.classList.add("is-in"));
    return;
  }
  observer?.disconnect();
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-in");
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
  );
  rows.forEach((item) => observer.observe(item));
}

let renderRun = 0;

async function render() {
  const run = (renderRun += 1);
  const found = filterSites(sites, state);
  const shown = found.slice(0, state.limit);
  if (el.count) {
    el.count.textContent = t(found.length === 1 ? "search.countOne" : "search.count").replace("{count}", String(found.length));
  }
  if (el.loading) el.loading.hidden = true;
  if (el.error) el.error.hidden = true;
  if (el.empty) el.empty.hidden = found.length !== 0;
  if (el.list) el.list.hidden = found.length === 0;
  if (el.moreWrap) el.moreWrap.hidden = found.length <= state.limit;
  if (!el.list) return;
  const slice = yieldBudget();
  const rows = [];
  for (let index = 0; index < shown.length; index += 1) {
    rows.push(row(shown[index], index));
    if ((index & 3) === 3) {
      await slice();
      if (run !== renderRun) return;
    }
  }
  if (run !== renderRun) return;
  el.list.replaceChildren(...rows);
  observeRows(rows);
}

function showError() {
  if (el.loading) el.loading.hidden = true;
  if (el.error) el.error.hidden = false;
  if (el.empty) el.empty.hidden = true;
  if (el.list) el.list.hidden = true;
  if (el.moreWrap) el.moreWrap.hidden = true;
}

async function load() {
  controller?.abort();
  const current = new AbortController();
  controller = current;
  if (el.loading) el.loading.hidden = false;
  if (el.error) el.error.hidden = true;
  try {
    const response = await fetch("./search-index.json", { cache: "no-store", signal: current.signal });
    if (!response.ok) throw new Error("index");
    const data = await response.json();
    if (!Array.isArray(data?.sites)) throw new Error("index");
    sites = data.sites.filter((site) => site && typeof site.host === "string");
    renderPills();
    render();
  } catch {
    if (controller === current) showError();
  } finally {
    if (controller === current) controller = null;
  }
}

if (el.input) {
  el.input.value = state.q;
  el.input.addEventListener("input", () => update({ q: el.input.value }));
}
el.form?.addEventListener("submit", (event) => {
  event.preventDefault();
  update({ q: el.input?.value || "" }, { immediate: true });
});
el.clear?.addEventListener("click", () => {
  update({ style: "all", band: "all", kind: "all" }, { immediate: true });
});
el.more?.addEventListener("click", () => {
  state.limit += PAGE_SIZE;
  render();
});
el.retry?.addEventListener("click", () => void load());
addEventListener("popstate", () => {
  Object.assign(state, readSearch(location.search));
  if (el.input) el.input.value = state.q;
  state.limit = PAGE_SIZE;
  syncPills();
  render();
});
document.addEventListener("uplift:leave", () => {
  controller?.abort();
  controller = null;
});
document.addEventListener("uplift:restore", () => {
  Object.assign(state, readSearch(location.search));
  if (el.input) el.input.value = state.q;
  state.limit = PAGE_SIZE;
  if (sites.length) { syncPills(); render(); }
  else void load();
});
document.addEventListener("uplift:lang", () => {
  renderPills();
  render();
});

// Arrow keys move inside each filter row; Tab still enters and leaves.
for (const group of document.querySelectorAll("[data-style-pills], [data-band-pills], [data-kind-pills]")) {
  group.addEventListener("keydown", (event) => {
    const buttons = [...group.querySelectorAll("button")];
    const at = buttons.indexOf(document.activeElement);
    if (at < 0) return;
    let next = at;
    if (event.key === "ArrowRight") next = Math.min(buttons.length - 1, at + 1);
    else if (event.key === "ArrowLeft") next = Math.max(0, at - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = buttons.length - 1;
    else return;
    event.preventDefault();
    buttons[next]?.focus();
  });
}

document.querySelectorAll("[data-version]").forEach((node) => {
  node.textContent = VERSION;
});

void load();
