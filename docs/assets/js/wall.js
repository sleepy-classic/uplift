// Uplift — the wall. One public request, then every card is built from the
// exact row shape. Reactions go through the same-origin wall door, which gives
// a signed-out person an HttpOnly device id. No count is made in the browser.
import { STATS_API, WALL_API, VERSION } from "./config.js?v=1.51.0";
import { getSession } from "./auth.js?v=1.51.0";
import { initSettings } from "./settings.js?v=1.51.0";
import {
  initAura,
  initGlassLit,
  initReveal,
  initScrollScene,
  initTheme,
  registerServiceWorker,
  yieldBudget,
  formatDay,
  formatNumber,
} from "./ui.js?v=1.51.0";
import { dateLocale, getLang, initLanguage, numberLocale, t } from "./i18n.js?v=1.51.0";
import { speedChip } from "./speed.js?v=1.51.0";
import { paintFirst } from "./paint.js?v=1.51.0";
import { initPageView } from "./stats.js?v=1.51.0";
import {
  WALL_FILTERS,
  categoryOf,
  filterSites,
  searchForState,
  sortSites,
  stateFromSearch,
  styleLabel,
  styleOf,
} from "./wall-model.js?v=1.51.0";

const REACTIONS = [
  { kind: "nice", labelKey: "wall.nice" },
  { kind: "wow", labelKey: "wall.wow" },
  { kind: "same", labelKey: "wall.same" },
];

const el = {
  grid: document.querySelector("[data-wall-grid]"),
  loading: document.querySelector("[data-wall-loading]"),
  error: document.querySelector("[data-wall-error]"),
  empty: document.querySelector("[data-wall-empty]"),
  filtered: document.querySelector("[data-wall-filtered]"),
  controls: document.querySelector("[data-wall-controls]"),
  filters: document.querySelector("[data-wall-filters]"),
  styleFilters: document.querySelector("[data-style-filters]"),
  sort: [...document.querySelectorAll("[data-sort]")],
  retry: document.querySelector("[data-wall-retry]"),
  clear: document.querySelector("[data-wall-clear]"),
  shown: document.querySelector("[data-wall-shown]"),
  totalSites: document.querySelector("[data-total-sites]"),
  totalUpgrades: document.querySelector("[data-total-upgrades]"),
  avgBefore: document.querySelector("[data-avg-before]"),
  avgAfter: document.querySelector("[data-avg-after]"),
  updated: document.querySelector("[data-updated]"),
};

const state = {
  sites: [],
  totals: null,
  filter: "all",
  sort: "new",
  loading: false,
  session: null,
  controller: null,
};

initLanguage();
void initSettings();
initTheme();
initReveal();
initAura();
initGlassLit();
initScrollScene();
registerServiceWorker();
initPageView();

function formatScore(value) {
  return formatNumber(value, numberLocale(), 1);
}

function formatCount(value) {
  return formatNumber(value, numberLocale(), 0);
}

function formatWallDate(when) {
  return formatDay(when, dateLocale());
}

function categoryLabel(key) {
  if (!key) return "";
  const known = WALL_FILTERS.some((item) => item.key === key);
  if (known) return t(`wall.filter.${key}`);
  return String(key).replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function icon(path, className = "") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.7");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", className);
  const shape = document.createElementNS("http://www.w3.org/2000/svg", "path");
  shape.setAttribute("d", path);
  svg.append(shape);
  return svg;
}

function setEmptyCopy() {
  const emptyTitle = el.empty?.querySelector("[data-wall-empty-title]");
  if (emptyTitle) emptyTitle.textContent = t("wall.emptyTitle");
  const filteredTitle = el.filtered?.querySelector("[data-wall-filtered-title]");
  if (filteredTitle) filteredTitle.textContent = t("wall.filteredTitle");
}

function setState(view) {
  if (el.loading) el.loading.hidden = view !== "loading";
  if (el.error) el.error.hidden = view !== "error";
  if (el.empty) el.empty.hidden = view !== "empty";
  if (el.filtered) el.filtered.hidden = view !== "filtered";
  if (el.grid) el.grid.hidden = view !== "grid";
  if (el.controls) el.controls.hidden = view === "loading" || view === "error" || view === "empty";
  setEmptyCopy();
}

function initials(value) {
  return String(value || "U")
    .replace(/[^a-z0-9]+/gi, " ")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.slice(0, 1).toUpperCase())
    .join("") || "U";
}

function shot(site, side) {
  const figure = document.createElement("figure");
  figure.className = `wall-shot wall-shot--${side}`;
  const label = document.createElement("span");
  label.className = "wall-shot__label";
  label.textContent = t(side === "before" ? "wall.before" : "wall.after");
  const score = document.createElement("span");
  score.className = "wall-shot__score";
  score.textContent = formatScore(side === "before" ? site.scoreBefore : site.scoreAfter);
  figure.append(label, score);
  if (site.image) {
    const image = document.createElement("img");
    image.src = site.image;
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.width = 180;
    image.height = 112;
    image.referrerPolicy = "no-referrer";
    image.addEventListener("error", () => image.remove());
    figure.append(image);
  } else {
    const mini = document.createElement("span");
    mini.className = "wall-shot__mini";
    const bar = document.createElement("span");
    bar.className = "wall-shot__mini-bar";
    const headline = document.createElement("span");
    headline.className = "wall-shot__mini-title";
    headline.textContent = site.title || site.host || initials(site.host);
    const sub = document.createElement("span");
    sub.className = "wall-shot__mini-sub";
    sub.textContent = initials(site.host);
    mini.append(bar, headline, sub);
    figure.append(mini);
  }
  return figure;
}

function reactionButton(site, reaction) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "wall-reaction";
  button.dataset.kind = reaction.kind;
  button.setAttribute("aria-pressed", site.myReaction === reaction.kind ? "true" : "false");
  const label = t(reaction.labelKey);
  const text = document.createElement("span");
  text.className = "wall-reaction__label";
  text.textContent = label;
  const count = document.createElement("span");
  count.className = "wall-reaction__count";
  count.dataset.count = reaction.kind;
  count.textContent = formatCount(site.counts?.[reaction.kind]);
  button.append(text, count);
  button.addEventListener("click", () => void react(site, reaction.kind, button.closest(".wall-card")));
  return button;
}

function siteCard(site, index) {
  const title = String(site.title || site.host || "Uplifted site");
  const host = String(site.host || "");
  const before = Number(site.scoreBefore) || 0;
  const after = Number(site.scoreAfter) || 0;
  const category = categoryOf(site);
  const pageHref = `/upgrade/${encodeURIComponent(host)}`;

  const card = document.createElement("article");
  card.className = "wall-card glass";
  card.dataset.siteId = site.id || "";
  card.style.setProperty("--i", String(index));

  const top = document.createElement("div");
  top.className = "wall-card__top";
  const name = document.createElement("h3");
  name.className = "wall-card__name";
  const nameLink = document.createElement("a");
  nameLink.href = pageHref;
  nameLink.textContent = title;
  name.append(nameLink);
  const open = document.createElement("a");
  open.className = "wall-card__open";
  open.href = pageHref;
  open.setAttribute("aria-label", `${t("wall.openPage")}: ${title}`);
  open.append(icon("M7 17 17 7M8 7h9v9"));
  top.append(name, open);

  const hostLine = document.createElement("p");
  hostLine.className = "wall-card__host";
  hostLine.textContent = host;

  const shots = document.createElement("div");
  shots.className = "wall-shots";
  shots.setAttribute("aria-hidden", "true");
  shots.append(shot(site, "before"), shot(site, "after"));

  const scores = document.createElement("p");
  scores.className = "wall-card__scores";
  const beforeScore = document.createElement("span");
  beforeScore.className = "wall-card__score wall-card__score--before";
  beforeScore.textContent = formatScore(before);
  beforeScore.title = t("wall.before");
  const beforeLabel = document.createElement("span");
  beforeLabel.className = "wall-card__score-label";
  beforeLabel.textContent = t("wall.before");
  beforeScore.append(beforeLabel);
  const arrow = icon("M4 12h15M14 6l6 6-6 6", "wall-card__arrow");
  const afterScore = document.createElement("span");
  afterScore.className = "wall-card__score wall-card__score--after";
  afterScore.textContent = formatScore(after);
  afterScore.title = t("wall.after");
  const afterLabel = document.createElement("span");
  afterLabel.className = "wall-card__score-label";
  afterLabel.textContent = t("wall.after");
  afterScore.append(afterLabel);
  scores.append(beforeScore, arrow, afterScore);

  const tags = document.createElement("ul");
  tags.className = "wall-card__tags";
  const styleTag = document.createElement("li");
  styleTag.className = "wall-tag wall-tag--style";
  styleTag.textContent = styleLabel(styleOf(site));
  tags.append(styleTag);
  if (category) {
    const categoryTag = document.createElement("li");
    categoryTag.className = "wall-tag";
    categoryTag.textContent = categoryLabel(category);
    tags.append(categoryTag);
  }

  const speed = document.createElement("p");
  speed.className = "speed-chip glass";
  speed.textContent = speedChip(
    site.firstPaintBefore ?? site.firstPaintMsBefore,
    site.firstPaintAfter ?? site.firstPaintMsAfter,
    t("speed.faster"),
  );
  speed.hidden = !speed.textContent;

  const meta = document.createElement("p");
  meta.className = "wall-card__meta";
  const when = new Date(site.when);
  if (!Number.isNaN(when.getTime())) {
    const time = document.createElement("time");
    time.dateTime = when.toISOString();
    time.textContent = formatWallDate(when);
    meta.append(time);
  }
  if (site.visits > 0) {
    const visits = document.createElement("span");
    visits.textContent = t("wall.visits").replace("{count}", formatCount(site.visits));
    meta.append(visits);
  }

  const reactions = document.createElement("div");
  reactions.className = "wall-card__reactions";
  reactions.setAttribute("role", "group");
  reactions.setAttribute("aria-label", `${t("wall.reactions")}: ${title}`);
  for (const reaction of REACTIONS) reactions.append(reactionButton(site, reaction));

  const noLikes = document.createElement("p");
  noLikes.className = "wall-card__no-likes";
  noLikes.textContent = t("wall.noLikes");
  noLikes.hidden = (Number(site.counts?.total) || 0) > 0;

  const status = document.createElement("p");
  status.className = "wall-card__reaction-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.hidden = true;

  const foot = document.createElement("div");
  foot.className = "wall-card__foot";
  const badge = document.createElement("span");
  badge.className = `wall-badge${site.tookUpgrade ? " wall-badge--kept" : ""}`;
  badge.textContent = site.tookUpgrade ? t("wall.took") : t("wall.deciding");
  foot.append(badge, meta);

  const links = document.createElement("div");
  links.className = "wall-card__links";
  const share = document.createElement("a");
  share.href = `/wall/card?host=${encodeURIComponent(host)}&lang=${getLang()}`;
  share.textContent = t("wall.share");
  const cardLink = document.createElement("a");
  cardLink.href = `/card?host=${encodeURIComponent(host)}&v=1&lang=${getLang()}`;
  cardLink.target = "_blank";
  cardLink.rel = "noopener";
  cardLink.textContent = t("wall.card");
  links.append(share, cardLink);

  card.append(top, hostLine, shots, scores, tags, speed, reactions, noLikes, status, foot, links);
  return card;
}

function filtered() {
  return sortSites(filterSites(state.sites, state.filter), state.sort);
}

function makePill(label, value, pressed, count, onPick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "wall-pill";
  button.dataset.value = value;
  button.setAttribute("aria-pressed", pressed ? "true" : "false");
  button.append(document.createTextNode(label));
  if (count !== null) {
    const countNode = document.createElement("span");
    countNode.className = "wall-pill__count";
    countNode.textContent = formatCount(count);
    button.append(countNode);
  }
  button.addEventListener("click", () => onPick(value));
  return button;
}

function pickFilter(value) {
  state.filter = value;
  // The pressed pill lands on this paint; the filter list and grid follow.
  syncFilterState();
  void paintFirst().then(() => {
    syncUrl();
    renderFilters();
    renderGrid();
  });
}

function syncFilterState() {
  for (const button of el.filters?.querySelectorAll("[data-value]") || []) {
    button.setAttribute("aria-pressed", button.dataset.value === state.filter ? "true" : "false");
  }
  for (const button of el.styleFilters?.querySelectorAll("[data-value]") || []) {
    button.setAttribute("aria-pressed", button.dataset.value === state.filter ? "true" : "false");
  }
}

function renderFilters() {
  if (!el.filters) return;
  const all = makePill(t("wall.all"), "all", state.filter === "all", state.sites.length, pickFilter);
  el.filters.replaceChildren(all);
  for (const filter of WALL_FILTERS) {
    const count = state.sites.filter((site) => categoryOf(site) === filter.key).length;
    el.filters.append(
      makePill(t(`wall.filter.${filter.key}`), filter.key, state.filter === filter.key, count, pickFilter),
    );
  }

  if (!el.styleFilters) return;
  const styles = [...new Set(state.sites.map(styleOf))].sort();
  const activeStyle = state.filter.startsWith("style:") ? state.filter.slice(6) : "";
  if (activeStyle && !styles.includes(activeStyle)) styles.push(activeStyle);
  el.styleFilters.replaceChildren();
  for (const style of styles) {
    const count = state.sites.filter((site) => styleOf(site) === style).length;
    el.styleFilters.append(
      makePill(
        styleLabel(style),
        `style:${style}`,
        state.filter === `style:${style}`,
        count,
        pickFilter,
      ),
    );
  }
}

function syncUrl() {
  const next = searchForState(location.search, state);
  const address = `${location.pathname}${next}${location.hash}`;
  if (`${location.pathname}${location.search}${location.hash}` !== address) {
    history.replaceState(null, "", address);
  }
}

let gridRun = 0;

async function renderGrid() {
  const run = (gridRun += 1);
  const slice = yieldBudget();
  const sites = filtered();
  if (!sites.length) {
    el.grid?.replaceChildren();
    setState(state.sites.length ? "filtered" : "empty");
    if (el.shown) el.shown.textContent = "";
    setEmptyCopy();
    return;
  }
  setState("grid");
  el.grid.replaceChildren();
  if (el.shown) {
    el.shown.textContent =
      sites.length === state.sites.length
        ? t("wall.shownAll").replace("{count}", formatCount(sites.length))
        : t("wall.shown")
            .replace("{count}", formatCount(sites.length))
            .replace("{total}", formatCount(state.sites.length));
  }
  // Build in time slices so a filter tap never holds the thread for the whole list.
  for (let index = 0; index < sites.length; index += 1) {
    if (run !== gridRun) return;
    el.grid.append(siteCard(sites[index], index));
    await slice();
  }
}

function renderHeadline() {
  const totals = state.totals || {};
  if (el.totalSites) el.totalSites.textContent = formatCount(totals.checks?.total);
  if (el.totalUpgrades) el.totalUpgrades.textContent = formatCount(totals.upgrades?.total);
  if (el.avgBefore) el.avgBefore.textContent = formatScore(totals.avgScoreBefore);
  if (el.avgAfter) el.avgAfter.textContent = formatScore(totals.avgScoreAfter);
  if (el.updated) {
    const when = new Date(totals.updatedAt);
    const time = Number.isNaN(when.getTime())
      ? t("wall.justNow")
      : `${String(when.getHours()).padStart(2, "0")}:${String(when.getMinutes()).padStart(2, "0")}`;
    el.updated.textContent = `${t("wall.updated")} ${time}`;
  }
}

function syncSortState() {
  for (const button of el.sort) {
    const on = button.dataset.sort === state.sort;
    button.classList.toggle("is-on", on);
    button.setAttribute("aria-pressed", on ? "true" : "false");
  }
}

function renderAll() {
  renderHeadline();
  renderFilters();
  renderGrid();
  syncSortState();
}

function updateReactions(card, site) {
  if (!card) return;
  for (const button of card.querySelectorAll(".wall-reaction")) {
    const kind = button.dataset.kind;
    button.setAttribute("aria-pressed", site.myReaction === kind ? "true" : "false");
    const count = button.querySelector(`[data-count="${kind}"]`);
    if (count) count.textContent = formatCount(site.counts?.[kind]);
  }
  const noLikes = card.querySelector(".wall-card__no-likes");
  if (noLikes) noLikes.hidden = (Number(site.counts?.total) || 0) > 0;
}

async function ensureSession() {
  if (state.session) return state.session;
  try {
    state.session = await getSession();
  } catch {
    state.session = null;
  }
  return state.session;
}

async function react(site, kind, card) {
  if (!site.id || !card || card.dataset.busy === "true") return;
  const buttons = [...card.querySelectorAll(".wall-reaction")];
  card.dataset.busy = "true";
  card.classList.add("is-reacting");
  const status = card.querySelector(".wall-card__reaction-status");
  if (status) {
    status.textContent = "";
    status.hidden = true;
  }
  buttons.forEach((button) => {
    button.disabled = true;
  });
  await paintFirst();
  try {
    const session = await ensureSession();
    const headers = { accept: "application/json", "content-type": "application/json" };
    if (session?.access_token) headers.authorization = `Bearer ${session.access_token}`;
    const response = await fetch(WALL_API, {
      method: "POST",
      credentials: "same-origin",
      headers,
      body: JSON.stringify({ siteId: site.id, kind }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.ok) {
      throw new Error(payload?.error?.message || t("wall.reactionError"));
    }
    site.counts = payload.counts || site.counts;
    site.myReaction = payload.mine || kind;
    updateReactions(card, site);
  } catch (error) {
    if (status) {
      status.textContent = error?.message || t("wall.reactionError");
      status.hidden = false;
    }
  } finally {
    card.dataset.busy = "false";
    card.classList.remove("is-reacting");
    buttons.forEach((button) => {
      button.disabled = false;
    });
  }
}

function showError() {
  setState("error");
  if (el.shown) el.shown.textContent = "";
}

function applyStateFromAddress() {
  const initial = stateFromSearch(location.search);
  state.filter = initial.filter;
  state.sort = initial.sort;
}

async function load() {
  if (state.loading) return;
  state.loading = true;
  setState("loading");
  const controller = new AbortController();
  state.controller = controller;
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const session = await ensureSession();
    const wallHeaders = { accept: "application/json" };
    if (session?.access_token) wallHeaders.authorization = `Bearer ${session.access_token}`;
    const [statsResponse, wallResponse] = await Promise.all([
      fetch(STATS_API, {
        headers: { accept: "application/json" },
        signal: controller.signal,
        credentials: "omit",
      }),
      fetch(WALL_API, {
        headers: wallHeaders,
        signal: controller.signal,
        credentials: "same-origin",
        cache: "no-store",
      }),
    ]);
    if (!statsResponse.ok || !wallResponse.ok) throw new Error("wall");
    const totals = await statsResponse.json();
    const wall = await wallResponse.json();
    if (!totals || typeof totals !== "object" || !Array.isArray(wall?.sites)) {
      throw new Error("bad shape");
    }
    state.totals = totals;
    state.sites = wall.sites.filter(
      (site) => site && typeof site.host === "string" && site.host.length > 0,
    );
    applyStateFromAddress();
    await paintFirst();
    renderAll();
  } catch {
    if (state.controller === controller) showError();
  } finally {
    clearTimeout(timeout);
    if (state.controller === controller) state.controller = null;
    state.loading = false;
  }
}

for (const button of el.sort) {
  button.addEventListener("click", () => {
    state.sort = ["best", "likes"].includes(button.dataset.sort) ? button.dataset.sort : "new";
    // The chosen sort lands on this paint; the rebuilt grid follows.
    syncSortState();
    void paintFirst().then(() => {
      syncUrl();
      renderHeadline();
      renderFilters();
      renderGrid();
    });
  });
}

el.retry?.addEventListener("click", () => {
  void load();
});

el.clear?.addEventListener("click", () => {
  state.filter = "all";
  state.sort = "new";
  syncFilterState();
  syncSortState();
  void paintFirst().then(() => {
    syncUrl();
    renderAll();
  });
});

addEventListener("popstate", () => {
  applyStateFromAddress();
  if (state.sites.length || state.totals) renderAll();
});

document.addEventListener("uplift:leave", () => {
  state.controller?.abort();
  state.controller = null;
  state.loading = false;
});
document.addEventListener("uplift:restore", () => {
  applyStateFromAddress();
  if (state.sites.length || state.totals) renderAll();
  else void load();
});

document.addEventListener("uplift:lang", renderAll);
document.querySelectorAll("[data-version]").forEach((node) => {
  node.textContent = VERSION;
});

applyStateFromAddress();
void load();
