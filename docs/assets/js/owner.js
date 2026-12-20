// Uplift — owner console. Same-origin API, signed HttpOnly cookie, no keys in
// this file and no email outside the waitlist.
import { VERSION } from "./config.js?v=1.51.0";
import { initAura } from "./ui.js?v=1.51.0";
import { barHeight, dayLabel, emptyRoom, kpiList, weekChange } from "../../lib/owner-room.js?v=1.51.0";

const API = "/owner/api";
const PANELS = ["overview", "wall", "published", "links", "inbox", "settings"];
const CHART_MAX = 170;
const els = {
  gate: document.querySelector("[data-gate]"),
  app: document.querySelector("[data-app]"),
  form: document.querySelector("[data-key-form]"),
  key: document.querySelector("[data-key-input]"),
  keyMsg: document.querySelector("[data-key-msg]"),
  keySubmit: document.querySelector("[data-key-submit]"),
  keyToggle: document.querySelector("[data-key-toggle]"),
  signouts: [...document.querySelectorAll("[data-signout]")],
  tabs: [...document.querySelectorAll("[data-tab]")],
  panels: [...document.querySelectorAll("[data-panel]")],
  updated: document.querySelector("[data-updated]"),
  overviewMsg: document.querySelector("[data-overview-msg]"),
  sitesList: document.querySelector("[data-sites-list]"),
  sitesEmpty: document.querySelector("[data-sites-empty]"),
  sitesCount: document.querySelector("[data-site-count]"),
  sitesMsg: document.querySelector("[data-sites-msg]"),
  publishedList: document.querySelector("[data-published-list]"),
  publishedEmpty: document.querySelector("[data-published-empty]"),
  publishedCount: document.querySelector("[data-published-count]"),
  publishedTaken: document.querySelector("[data-published-taken]"),
  freeCount: document.querySelector("[data-free-count]"),
  freeUsed: document.querySelector("[data-free-used]"),
  freeList: document.querySelector("[data-free-list]"),
  publishedMsg: document.querySelector("[data-published-msg]"),
  linksList: document.querySelector("[data-links-list]"),
  linksEmpty: document.querySelector("[data-links-empty]"),
  linksCount: document.querySelector("[data-links-count]"),
  linksMsg: document.querySelector("[data-links-msg]"),
  siteDialog: document.querySelector("[data-site-dialog]"),
  siteForm: document.querySelector("[data-site-form]"),
  siteTitle: document.querySelector("[data-site-title]"),
  siteIndustry: document.querySelector("[data-site-industry]"),
  siteMsg: document.querySelector("[data-site-msg]"),
  waitlistList: document.querySelector("[data-waitlist-list]"),
  waitlistEmpty: document.querySelector("[data-waitlist-empty]"),
  waitlistCount: document.querySelector("[data-waitlist-count]"),
  waitlistMsg: document.querySelector("[data-waitlist-msg]"),
  waitlistCopy: document.querySelector("[data-waitlist-copy]"),
  inboxList: document.querySelector("[data-inbox-list]"),
  inboxEmpty: document.querySelector("[data-inbox-empty]"),
  inboxMsg: document.querySelector("[data-inbox-msg]"),
  inboxKind: document.querySelector("[data-inbox-kind]"),
  inboxDay: document.querySelector("[data-inbox-day]"),
  inboxClear: document.querySelector("[data-inbox-clear]"),
  settingsForm: document.querySelector("[data-settings-form]"),
  settingsMsg: document.querySelector("[data-settings-msg]"),
  settingsSave: document.querySelector("[data-settings-save]"),
  kpis: Object.fromEntries([...document.querySelectorAll("[data-kpi]")].map((node) => [node.dataset.kpi, node])),
  changes: Object.fromEntries([...document.querySelectorAll("[data-change]")].map((node) => [node.dataset.change, node])),
  chart: document.querySelector("[data-room-chart]"),
  chartTip: document.querySelector("[data-chart-tip]"),
  recentList: document.querySelector("[data-recent-list]"),
  recentEmpty: document.querySelector("[data-recent-empty]"),
  recentCount: document.querySelector("[data-recent-count]"),
  actionMsg: document.querySelector("[data-action-msg]"),
  bestBuild: document.querySelector("[data-best-build]"),
  checkSite: document.querySelector("[data-check-site]"),
  checkAddress: document.querySelector("[data-check-address]"),
};

const state = {
  unlocked: false,
  active: "overview",
  loaded: { overview: false, wall: false, published: false, links: false, inbox: false, settings: false },
  dashboard: null,
  sites: [],
  published: { sites: [], taken: 0 },
  links: { links: [], linked: 0 },
  dialogSite: "",
  waitlist: { q: "", page: 1, pages: 1, rows: [], total: 0, timer: 0 },
  inbox: { kind: "", day: "" },
  settingsDirty: false,
  refreshTimer: 0,
};

class ApiError extends Error {
  constructor(message, status = 0, code = "") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function api(action, { method = "GET", body, params } = {}) {
  const url = new URL(API, location.origin);
  url.searchParams.set("action", action);
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
  }
  let response;
  try {
    response = await fetch(url, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: body ? { "content-type": "application/json", accept: "application/json" } : { accept: "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("The console is not reachable just now.");
  }
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok || !payload?.ok) {
    const message = payload?.error?.message || `That did not work (${response.status}).`;
    if (response.status === 401 && !["login", "session"].includes(action)) {
      lock("Your session ended. Enter the owner key again.");
    }
    throw new ApiError(message, response.status, payload?.error?.code || "");
  }
  return payload;
}

function setMessage(node, message = "", kind = "") {
  if (!node) return;
  node.textContent = message;
  if (kind) node.dataset.state = kind;
  else delete node.dataset.state;
}

function formatNumber(value, maximumFractionDigits = 0) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return new Intl.NumberFormat("en-GB", { maximumFractionDigits }).format(number);
}

function formatWhen(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

function formatDay(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function safeText(value, fallback = "") {
  return String(value ?? fallback);
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svgElement(tag, attrs = {}) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

/* ---------------------------------------------------------------- session */

function lock(message = "") {
  state.unlocked = false;
  state.loaded = { overview: false, wall: false, waitlist: false, inbox: false, settings: false };
  state.dashboard = null;
  state.settingsDirty = false;
  if (els.app) els.app.hidden = true;
  if (els.gate) els.gate.hidden = false;
  for (const button of els.signouts) button.hidden = true;
  if (message) setMessage(els.keyMsg, message, "error");
  if (els.key) {
    els.key.value = "";
    setTimeout(() => els.key?.focus(), 40);
  }
}

function unlock() {
  state.unlocked = true;
  if (els.gate) els.gate.hidden = true;
  if (els.app) els.app.hidden = false;
  for (const button of els.signouts) button.hidden = false;
  setMessage(els.keyMsg, "");
  setTab("overview");
}

async function login(event) {
  event.preventDefault();
  const key = els.key?.value?.trim() || "";
  if (!key) {
    setMessage(els.keyMsg, "Enter the owner key.", "error");
    els.key?.focus();
    return;
  }
  els.keySubmit.disabled = true;
  els.keySubmit.textContent = "Checking…";
  setMessage(els.keyMsg, "");
  try {
    await api("login", { method: "POST", body: { key } });
    els.key.value = "";
    unlock();
  } catch (error) {
    const wait = error.status === 429 ? error.message : `${error.message} One second, then try again.`;
    setMessage(els.keyMsg, wait, "error");
    els.key?.focus();
    els.key?.select();
  } finally {
    els.keySubmit.disabled = false;
    els.keySubmit.textContent = "Open the console";
  }
}

async function signOut() {
  try {
    await api("logout", { method: "POST" });
  } catch {
    // The local lock still closes the room.
  }
  lock("Signed out. Enter the owner key to open the console again.");
}

/* ------------------------------------------------------------------- tabs */

function setTab(name) {
  if (!PANELS.includes(name)) return;
  state.active = name;
  for (const tab of els.tabs) {
    const on = tab.dataset.tab === name;
    tab.setAttribute("aria-selected", String(on));
    tab.tabIndex = on ? 0 : -1;
  }
  for (const panel of els.panels) panel.hidden = panel.dataset.panel !== name;
  if (name === "overview" && !state.loaded.overview) {
    void refreshDashboard();
    void loadWaitlist();
  }
  if (name === "wall" && !state.loaded.wall) void loadSites();
  if (name === "published" && !state.loaded.published) void loadPublished();
  if (name === "links" && !state.loaded.links) void loadLinks();
  if (name === "inbox" && !state.loaded.inbox) void loadInbox();
  if (name === "settings" && !state.loaded.settings) fillSettings();
}

function tabKeys(event) {
  const index = els.tabs.indexOf(event.currentTarget);
  if (index < 0) return;
  let next = index;
  if (event.key === "ArrowRight") next = (index + 1) % els.tabs.length;
  else if (event.key === "ArrowLeft") next = (index - 1 + els.tabs.length) % els.tabs.length;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = els.tabs.length - 1;
  else return;
  event.preventDefault();
  els.tabs[next].focus();
  setTab(els.tabs[next].dataset.tab);
}

/* --------------------------------------------------------------- overview */

function reducedMotion() {
  try {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function animateNumber(node, target) {
  if (!node) return;
  const to = Math.max(0, Number(target) || 0);
  if (reducedMotion()) {
    node.textContent = formatNumber(to);
    node.dataset.value = String(to);
    return;
  }
  const from = Number(node.dataset.value) || 0;
  const start = performance.now();
  const tick = (now) => {
    const t = Math.min(1, (now - start) / 900);
    const eased = 1 - (1 - t) ** 3;
    node.textContent = formatNumber(Math.round(from + (to - from) * eased));
    if (t < 1) requestAnimationFrame(tick);
    else node.dataset.value = String(to);
  };
  requestAnimationFrame(tick);
}

function paintKpis(room) {
  for (const kpi of kpiList(room)) {
    animateNumber(els.kpis[kpi.key], kpi.value);
    const change = weekChange(kpi.period ?? 0, kpi.previous);
    const node = els.changes[kpi.key];
    if (!node) continue;
    node.textContent = change.delta === null ? "-" : `${change.text} vs last week`;
    node.dataset.dir = change.dir;
  }
}

function paintRoomChart(room) {
  const svg = els.chart;
  if (!svg) return;
  const days = Array.isArray(room?.daily) && room.daily.length ? room.daily : emptyRoom().daily;
  const max = Math.max(1, ...days.map((day) => Math.max(Number(day.upgrades) || 0, Number(day.publishes) || 0)));
  const width = 700;
  const base = 238;
  const slot = width / days.length;
  svg.replaceChildren();
  const grid = svgElement("g", { class: "owner-bars__grid" });
  for (const line of [0, 0.5, 1]) {
    const y = base - CHART_MAX * line;
    grid.append(svgElement("line", { x1: 12, x2: width - 12, y1: y, y2: y, class: "owner-bars__line" }));
  }
  svg.append(grid);

  days.forEach((day, index) => {
    const x = index * slot;
    const upgrades = Number(day.upgrades) || 0;
    const publishes = Number(day.publishes) || 0;
    const group = svgElement("g", { class: "owner-bars__day", tabindex: "0", role: "button" });
    const label = dayLabel(day.date);
    group.setAttribute("aria-label", `${label}: ${upgrades} upgrades, ${publishes} publishes`);
    const hit = svgElement("rect", { x: x + 2, y: 12, width: slot - 4, height: base - 12, class: "owner-bars__hit" });
    const upHeight = barHeight(upgrades, max, CHART_MAX);
    const pubHeight = barHeight(publishes, max, CHART_MAX);
    const up = svgElement("rect", {
      x: x + slot * 0.2,
      y: base - upHeight,
      width: slot * 0.26,
      height: upHeight,
      rx: 3,
      class: "owner-bars__bar owner-bars__bar--up",
    });
    const pub = svgElement("rect", {
      x: x + slot * 0.54,
      y: base - pubHeight,
      width: slot * 0.26,
      height: pubHeight,
      rx: 3,
      class: "owner-bars__bar owner-bars__bar--pub",
    });
    const text = svgElement("text", { x: x + slot / 2, y: base + 24, class: "owner-bars__axis", "text-anchor": "middle" });
    text.textContent = label;
    const count = svgElement("text", { x: x + slot / 2, y: base - Math.max(upHeight, pubHeight) - 10, class: "owner-bars__count", "text-anchor": "middle" });
    count.textContent = upgrades || publishes ? String(Math.max(upgrades, publishes)) : "";
    group.append(hit, up, pub, text, count);

    const show = () => {
      if (!els.chartTip) return;
      els.chartTip.hidden = false;
      els.chartTip.textContent = `${label} · ${upgrades} upgrade${upgrades === 1 ? "" : "s"} · ${publishes} publish${publishes === 1 ? "" : "es"}`;
    };
    group.addEventListener("pointerenter", show);
    group.addEventListener("pointerdown", show);
    group.addEventListener("focus", show);
    svg.append(group);
  });
  const total = days.reduce((sum, day) => sum + (Number(day.upgrades) || 0), 0);
  svg.setAttribute("aria-label", `Upgrades and publishes over the last seven days. ${total} upgrades in all.`);
}

function paintRecent(room) {
  if (!els.recentList) return;
  const rows = Array.isArray(room?.recent) ? room.recent : [];
  els.recentList.replaceChildren();
  if (els.recentEmpty) els.recentEmpty.hidden = rows.length > 0;
  if (els.recentCount) els.recentCount.textContent = formatNumber(rows.length);
  for (const row of rows) {
    const item = element("article", "owner-recent__row");
    item.setAttribute("role", "listitem");
    const host = element("p", "owner-recent__host");
    const live = element("a", "", row.host || row.slug);
    live.href = `/s/${encodeURIComponent(row.slug)}`;
    live.target = "_blank";
    live.rel = "noopener noreferrer";
    host.append(live);
    const meta = element("p", "owner-recent__meta");
    const score = row.before === null || row.after === null ? "no score" : `${formatNumber(row.before)} → ${formatNumber(row.after)}`;
    meta.append(...[
      element("span", "", row.style || "brand"),
      element("span", "", score),
      element("span", "", formatDay(row.publishedAt)),
    ]);
    const card = element("a", "owner-recent__card", "Card");
    card.href = `/card?host=${encodeURIComponent(row.host || "")}&v=1`;
    card.target = "_blank";
    card.rel = "noopener noreferrer";
    card.setAttribute("aria-label", `Open the card for ${row.host || row.slug}`);
    item.append(host, meta, card);
    els.recentList.append(item);
  }
}

function paintRoom(room) {
  paintKpis(room);
  paintRoomChart(room);
  paintRecent(room);
}

function paintDashboard(dashboard) {
  state.dashboard = dashboard;
  const stats = dashboard?.stats || {};
  const visitors = stats.visitors || {};
  const checks = stats.checks || {};
  const upgrades = stats.upgrades || {};
  const before = Number(stats.avgScoreBefore) || 0;
  const after = Number(stats.avgScoreAfter) || 0;
  if (els.updated) {
    els.updated.textContent = dashboard?.generatedAt ? `Updated ${formatWhen(dashboard.generatedAt)}` : "Numbers unavailable";
  }
  if (dashboard?.settings) fillSettings(dashboard.settings);
  try {
    const empty = new URLSearchParams(location.search).get("empty") === "1";
    paintRoom(empty ? emptyRoom() : dashboard?.room);
  } catch {
    paintRoom(dashboard?.room);
  }
  state.loaded.overview = true;
  setMessage(els.overviewMsg, dashboard?.stats ? "" : "The numbers are unavailable just now. The rest of the console still works.", dashboard?.stats ? "" : "error");
}

async function refreshDashboard() {
  if (!state.unlocked) return;
  try {
    const dashboard = await api("dashboard");
    paintDashboard(dashboard);
  } catch (error) {
    if (!state.unlocked) return;
    setMessage(els.overviewMsg, error.message, "error");
    if (els.updated) els.updated.textContent = "Numbers unavailable";
  }
}

/* -------------------------------------------------------------- published */

function renderFreeSites(rows, used) {
  if (els.freeCount) els.freeCount.textContent = formatNumber(rows.length);
  if (els.freeUsed) els.freeUsed.textContent = formatNumber(used);
  if (!els.freeList) return;
  els.freeList.replaceChildren();
  for (const row of rows.slice(0, 12)) {
    const line = element("p", "owner-free__row");
    line.setAttribute("role", "listitem");
    const state = row.usedAt ? `used on /s/${row.siteSlug || "?"}` : "not used yet";
    line.textContent = `${row.owner} · ${row.emailHash}… · ${state}`;
    els.freeList.append(line);
  }
}

function renderPublished() {
  if (!els.publishedList) return;
  els.publishedList.replaceChildren();
  const sites = state.published.sites;
  if (els.publishedCount) els.publishedCount.textContent = formatNumber(sites.length);
  if (els.publishedTaken) els.publishedTaken.textContent = formatNumber(state.published.taken);
  if (els.publishedEmpty) els.publishedEmpty.hidden = sites.length > 0;
  renderFreeSites(state.published.freeSites || [], state.published.freeUsed || 0);
  for (const site of sites) {
    const row = element("article", "owner-site");
    row.dataset.publishedSlug = site.slug;
    row.setAttribute("role", "listitem");
    const main = element("div", "owner-site__main");
    main.append(element("h3", "owner-site__title", site.title || site.slug));
    const address = element("p", "owner-site__host");
    const link = element("a", "", site.address.replace(/^https?:\/\//, ""));
    link.href = site.address;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    address.append(link);
    main.append(address);
    const meta = element("p", "owner-site__meta");
    meta.append(
      element("span", "", `${formatNumber(site.views)} views`),
      element("span", "", `version ${formatNumber(site.version)}`),
      element("span", "", site.owner || "Guest"),
      element("span", "", `Updated ${formatDay(site.updatedAt)}`),
    );
    main.append(meta);
    const actions = element("div", "owner-site__actions");
    const offline = element("button", "owner-feature", "Take offline");
    offline.type = "button";
    offline.dataset.publishedOffline = site.slug;
    offline.setAttribute("aria-label", `Take ${site.address} offline`);
    const open = element("a", "", "Open");
    open.href = site.address;
    open.target = "_blank";
    open.rel = "noopener noreferrer";
    actions.append(offline, open);
    row.append(main, actions);
    els.publishedList.append(row);
  }
}

async function loadPublished() {
  setMessage(els.publishedMsg, "");
  try {
    const payload = await api("published");
    state.published.sites = Array.isArray(payload.sites) ? payload.sites : [];
    state.published.taken = Number(payload.taken) || state.published.sites.length;
    state.loaded.published = true;
    renderPublished();
  } catch (error) {
    setMessage(els.publishedMsg, error.message, "error");
  }
}

async function takePublishedOffline(slug, button) {
  const site = state.published.sites.find((entry) => entry.slug === slug);
  if (!site) return;
  if (!window.confirm(`Take ${site.address.replace(/^https?:\/\//, "")} offline? The address will show a quiet offline page.`)) return;
  button.disabled = true;
  setMessage(els.publishedMsg, "");
  try {
    await api("published", { method: "POST", body: { action: "published-offline", slug } });
    state.published.sites = state.published.sites.filter((entry) => entry.slug !== slug);
    renderPublished();
    setMessage(els.publishedMsg, "The site is offline. The name stays reserved for 30 days.", "ok");
  } catch (error) {
    setMessage(els.publishedMsg, error.message, "error");
    button.disabled = false;
  }
}

/* ------------------------------------------------------------------ links */

function renderLinks() {
  if (!els.linksList) return;
  els.linksList.replaceChildren();
  const links = state.links.links;
  if (els.linksCount) els.linksCount.textContent = formatNumber(state.links.linked);
  if (els.linksEmpty) els.linksEmpty.hidden = links.length > 0;
  for (const link of links) {
    const row = element("article", "owner-link");
    row.dataset.discordId = link.discordId;
    row.setAttribute("role", "listitem");
    const main = element("div", "owner-link__main");
    main.append(element("h3", "owner-link__name", link.discordName || "Discord user"));
    main.append(element("p", "owner-link__meta", `Linked ${formatDay(link.createdAt)}`));
    const unlink = element("button", "owner-feature", "Unlink");
    unlink.type = "button";
    unlink.dataset.linkUnlink = link.discordId;
    unlink.setAttribute("aria-label", `Unlink ${link.discordName || "this Discord account"}`);
    row.append(main, unlink);
    els.linksList.append(row);
  }
}

async function loadLinks() {
  setMessage(els.linksMsg, "");
  try {
    const payload = await api("links");
    state.links.links = Array.isArray(payload.links) ? payload.links : [];
    state.links.linked = Number(payload.linked) || state.links.links.length;
    state.loaded.links = true;
    renderLinks();
  } catch (error) {
    setMessage(els.linksMsg, error.message, "error");
  }
}

async function unlinkDiscord(discordId, button) {
  if (!discordId) return;
  button.disabled = true;
  setMessage(els.linksMsg, "");
  try {
    await api("link-unlink", { method: "POST", body: { action: "link-unlink", discordId } });
    state.links.links = state.links.links.filter((link) => link.discordId !== discordId);
    state.links.linked = Math.max(0, state.links.linked - 1);
    renderLinks();
    setMessage(els.linksMsg, "The Discord link is removed.", "ok");
  } catch (error) {
    setMessage(els.linksMsg, error.message, "error");
    button.disabled = false;
  }
}

/* ------------------------------------------------------------------- wall */

function siteHref(site) {
  return `https://${site.host}`;
}

function renderSites() {
  if (!els.sitesList) return;
  els.sitesList.replaceChildren();
  els.sitesCount.textContent = formatNumber(state.sites.length);
  els.sitesEmpty.hidden = state.sites.length > 0;
  for (const site of state.sites) {
    const row = element("article", `owner-site${site.shown ? "" : " is-hidden"}`);
    row.dataset.siteId = site.id;
    row.setAttribute("role", "listitem");

    const main = element("div", "owner-site__main");
    main.append(element("h3", "owner-site__title", site.title || site.host));
    const host = element("p", "owner-site__host");
    const hostLink = element("a", "", site.host);
    hostLink.href = siteHref(site);
    hostLink.target = "_blank";
    hostLink.rel = "noopener noreferrer";
    host.append(hostLink);
    main.append(host);

    const meta = element("p", "owner-site__meta");
    meta.append(
      element("span", "", `Score ${formatNumber(site.scoreBefore)} → ${formatNumber(site.scoreAfter)}`),
      element("span", "", site.style || "brand"),
      element("span", "", `${formatNumber(site.visits)} visits`),
      element("span", "", site.industry || "no industry"),
      element("span", "", `Added ${formatDay(site.createdAt)}`),
    );
    main.append(meta);

    const actions = element("div", "owner-site__actions");
    const switchLabel = element("label", "owner-switch");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = Boolean(site.shown);
    checkbox.dataset.siteShown = site.id;
    checkbox.setAttribute("aria-label", `Show ${site.host} on the wall`);
    switchLabel.append(checkbox, element("span", "owner-switch__track"), element("span", "", "On wall"));

    const feature = element("button", `owner-feature${site.featured ? " is-on" : ""}`, site.featured ? "★ Featured" : "☆ Feature");
    feature.type = "button";
    feature.dataset.siteFeature = site.id;
    feature.setAttribute("aria-pressed", String(Boolean(site.featured)));
    feature.setAttribute("aria-label", `${site.featured ? "Remove" : "Make"} ${site.host} ${site.featured ? "from" : "as"} featured`);

    const edit = element("button", "", "Edit");
    edit.type = "button";
    edit.dataset.siteEdit = site.id;

    const del = element("button", "", "Delete");
    del.type = "button";
    del.dataset.siteDelete = site.id;

    actions.append(switchLabel, feature, edit, del);
    row.append(main, actions);
    els.sitesList.append(row);
  }
}

async function loadSites() {
  setMessage(els.sitesMsg, "");
  try {
    const payload = await api("sites");
    state.sites = Array.isArray(payload.sites) ? payload.sites : [];
    state.loaded.wall = true;
    renderSites();
  } catch (error) {
    setMessage(els.sitesMsg, error.message, "error");
  }
}

function updateLocalSite(site) {
  const index = state.sites.findIndex((entry) => entry.id === site.id);
  if (index >= 0) state.sites[index] = site;
  else state.sites.unshift(site);
  renderSites();
}

async function changeSite(id, patch, button) {
  const current = state.sites.find((site) => site.id === id);
  if (!current) return;
  if (button) button.disabled = true;
  setMessage(els.sitesMsg, "");
  try {
    const payload = await api("site", { method: "POST", body: { action: "site", id, ...patch } });
    updateLocalSite(payload.site);
    setMessage(els.sitesMsg, "Saved. The wall is already reading it.", "ok");
  } catch (error) {
    setMessage(els.sitesMsg, error.message, "error");
    renderSites();
  } finally {
    if (button) button.disabled = false;
  }
}

function openSiteDialog(id) {
  const site = state.sites.find((entry) => entry.id === id);
  if (!site || !els.siteDialog) return;
  state.dialogSite = id;
  els.siteTitle.value = site.title || "";
  els.siteIndustry.value = site.industry || "";
  setMessage(els.siteMsg, "");
  if (typeof els.siteDialog.showModal === "function") els.siteDialog.showModal();
  else els.siteDialog.setAttribute("open", "");
  setTimeout(() => els.siteTitle?.focus(), 30);
}

function closeSiteDialog() {
  if (!els.siteDialog) return;
  state.dialogSite = "";
  if (typeof els.siteDialog.close === "function") els.siteDialog.close();
  else els.siteDialog.removeAttribute("open");
}

async function saveSiteDialog() {
  const id = state.dialogSite;
  if (!id) return;
  const title = els.siteTitle?.value?.trim() || "";
  const industry = els.siteIndustry?.value?.trim() || "";
  if (!title) {
    setMessage(els.siteMsg, "The title cannot be empty.", "error");
    els.siteTitle?.focus();
    return;
  }
  els.siteForm.querySelector("[data-site-save]").disabled = true;
  try {
    const payload = await api("site", { method: "POST", body: { action: "site", id, title, industry } });
    updateLocalSite(payload.site);
    closeSiteDialog();
    setMessage(els.sitesMsg, "Title saved.", "ok");
  } catch (error) {
    setMessage(els.siteMsg, error.message, "error");
  } finally {
    const save = els.siteForm.querySelector("[data-site-save]");
    if (save) save.disabled = false;
  }
}

async function deleteSite(id) {
  const site = state.sites.find((entry) => entry.id === id);
  if (!site) return;
  if (!window.confirm(`Delete ${site.title || site.host}? This cannot be undone.`)) return;
  setMessage(els.sitesMsg, "");
  try {
    await api("delete-site", { method: "POST", body: { action: "delete-site", id } });
    state.sites = state.sites.filter((entry) => entry.id !== id);
    renderSites();
    setMessage(els.sitesMsg, "Deleted.", "ok");
  } catch (error) {
    setMessage(els.sitesMsg, error.message, "error");
  }
}

function siteAction(event) {
  const target = event.target.closest("button");
  if (!target) return;
  if (target.matches("[data-site-feature]")) {
    const site = state.sites.find((entry) => entry.id === target.dataset.siteFeature);
    if (site) void changeSite(site.id, { featured: !site.featured }, target);
  } else if (target.matches("[data-site-edit]")) {
    openSiteDialog(target.dataset.siteEdit);
  } else if (target.matches("[data-site-delete]")) {
    void deleteSite(target.dataset.siteDelete);
  }
}

/* --------------------------------------------------------------- waitlist */

function renderWaitlist() {
  if (!els.waitlistList) return;
  els.waitlistList.replaceChildren();
  if (els.waitlistCount) els.waitlistCount.textContent = formatNumber(state.waitlist.total);
  if (els.waitlistEmpty) els.waitlistEmpty.hidden = state.waitlist.rows.length > 0;

  for (const row of state.waitlist.rows.slice(0, 20)) {
    const item = element("article", "owner-waitlist__row");
    item.setAttribute("role", "listitem");
    const top = element("div", "owner-waitlist__top");
    top.append(element("span", "owner-waitlist__email", row.email));
    const contact = element("label", "owner-contact");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = Boolean(row.contacted);
    box.dataset.contactEmail = row.email;
    box.setAttribute("aria-label", `Mark ${row.email} contacted`);
    contact.append(box, element("span", "", row.contacted ? "Contacted" : "Mark contacted"));
    top.append(contact);

    const meta = element("div", "owner-waitlist__meta");
    meta.append(
      element("span", "owner-waitlist__host", row.host || "no host"),
      element("span", "", formatDay(row.date)),
      element("span", "", row.source || "landing"),
    );
    item.append(top, meta);
    els.waitlistList.append(item);
  }
}

async function loadWaitlist() {
  setMessage(els.waitlistMsg, "");
  try {
    const payload = await api("waitlist", { params: { q: state.waitlist.q, page: state.waitlist.page } });
    state.waitlist.rows = Array.isArray(payload.rows) ? payload.rows : [];
    state.waitlist.total = Number(payload.total) || state.waitlist.rows.length;
    state.waitlist.pages = Number(payload.pages) || 1;
    state.waitlist.rows = state.waitlist.rows.slice(0, 20);
    state.waitlist.page = Number(payload.page) || 1;
    state.loaded.waitlist = true;
    renderWaitlist();
    try {
      if (new URLSearchParams(location.search).get("empty") === "1") {
        state.waitlist.rows = [];
        state.waitlist.total = 0;
        renderWaitlist();
      }
    } catch {
      /* no query string, no preview */
    }
  } catch (error) {
    setMessage(els.waitlistMsg, error.message, "error");
  }
}

async function toggleContact(email, checked, box) {
  box.disabled = true;
  try {
    await api("waitlist-contact", { method: "POST", body: { action: "waitlist-contact", email, contacted: checked } });
    const row = state.waitlist.rows.find((entry) => entry.email === email);
    if (row) row.contacted = checked;
    renderWaitlist();
    setMessage(els.waitlistMsg, checked ? "Marked contacted." : "Marked not contacted.", "ok");
  } catch (error) {
    box.checked = !checked;
    box.disabled = false;
    setMessage(els.waitlistMsg, error.message, "error");
  }
}

async function copyWaitlist() {
  if (!els.waitlistCopy) return;
  els.waitlistCopy.disabled = true;
  setMessage(els.waitlistMsg, "");
  try {
    const payload = await api("waitlist", { params: { q: state.waitlist.q, all: 1 } });
    const rows = Array.isArray(payload.rows) ? payload.rows : [];
    const text = rows.map((row) => [row.email, row.host, row.date, row.source, row.contacted ? "yes" : "no"].join("\t")).join("\n");
    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied) {
      const box = document.createElement("textarea");
      box.value = text;
      box.setAttribute("readonly", "");
      box.style.position = "fixed";
      box.style.opacity = "0";
      document.body.append(box);
      box.select();
      copied = document.execCommand("copy");
      box.remove();
    }
    setMessage(els.waitlistMsg, copied ? `Copied ${rows.length} rows.` : "The browser would not copy. Use Download CSV.", copied ? "ok" : "error");
  } catch (error) {
    setMessage(els.waitlistMsg, error.message, "error");
  } finally {
    els.waitlistCopy.disabled = false;
  }
}

/* ------------------------------------------------------------------ inbox */

function kindLabel(kind) {
  return String(kind || "event").replace(/_/g, " ");
}

function renderInbox() {
  if (!els.inboxList) return;
  els.inboxList.replaceChildren();
  const items = state.inbox.items || [];
  els.inboxEmpty.hidden = items.length > 0;
  for (const item of items) {
    const row = element("article", "owner-inbox__row");
    row.setAttribute("role", "listitem");
    const main = element("div");
    const top = element("div", "owner-inbox__top");
    top.append(element("p", "owner-inbox__host", item.title ? `${item.title} · ${item.host}` : item.host || "Unknown host"));
    top.append(element("span", "owner-inbox__kind", kindLabel(item.kind)));
    const meta = element("div", "owner-inbox__meta");
    const scores = element("span", "owner-inbox__scores");
    scores.append(
      document.createTextNode(`${item.scoreBefore === null || item.scoreBefore === undefined ? "—" : formatNumber(item.scoreBefore)} → `),
      element("b", "", item.scoreAfter === null || item.scoreAfter === undefined ? "—" : formatNumber(item.scoreAfter)),
    );
    meta.append(
      scores,
      element("span", "", item.style || "no style"),
      element("span", "", item.tookUpgrade ? "upgrade taken" : "no upgrade"),
      element("span", "", formatWhen(item.when)),
    );
    main.append(top, meta);

    const actions = element("div", "owner-row__actions owner-inbox__actions");
    if (item.wallSiteId) {
      const wallButton = element("button", "", item.shown ? "Hide from wall" : "Show on wall");
      wallButton.type = "button";
      wallButton.dataset.inboxWall = item.wallSiteId;
      wallButton.dataset.inboxShown = String(Boolean(item.shown));
      actions.append(wallButton);
    }
    if (item.shareId) {
      const share = element("a", "", "Open shared page");
      share.href = `/share/${encodeURIComponent(item.shareId)}`;
      share.target = "_blank";
      share.rel = "noopener noreferrer";
      actions.append(share);
    }
    row.append(main, actions);
    els.inboxList.append(row);
  }
}

async function loadInbox() {
  setMessage(els.inboxMsg, "");
  try {
    const payload = await api("inbox", { params: { kind: state.inbox.kind, day: state.inbox.day } });
    state.inbox.items = Array.isArray(payload.items) ? payload.items : [];
    state.loaded.inbox = true;
    renderInbox();
  } catch (error) {
    setMessage(els.inboxMsg, error.message, "error");
  }
}

async function hideInboxEvent(button) {
  const id = button.dataset.inboxWall;
  const shown = button.dataset.inboxShown === "true";
  button.disabled = true;
  try {
    const payload = await api("site", { method: "POST", body: { action: "site", id, shown: !shown } });
    updateLocalSite(payload.site);
    const item = state.inbox.items.find((entry) => entry.wallSiteId === id);
    if (item) item.shown = !shown;
    renderInbox();
    setMessage(els.inboxMsg, shown ? "Hidden from the wall." : "Shown on the wall again.", "ok");
  } catch (error) {
    button.disabled = false;
    setMessage(els.inboxMsg, error.message, "error");
  }
}

/* --------------------------------------------------------------- settings */

function fillSettings(settings = state.dashboard?.settings) {
  if (!settings) return;
  state.loaded.settings = true;
  if (state.settingsDirty) return;
  for (const input of els.settingsForm.querySelectorAll("[data-setting]")) {
    const key = input.dataset.setting;
    if (key in settings) input.value = String(settings[key]);
  }
}

async function saveSettings(event) {
  event.preventDefault();
  const body = { action: "settings" };
  for (const input of els.settingsForm.querySelectorAll("[data-setting]")) {
    const key = input.dataset.setting;
    body[key] = input.type === "number" ? Number(input.value) : input.value;
  }
  if (!String(body.priceLine || "").trim()) {
    setMessage(els.settingsMsg, "The price line cannot be empty.", "error");
    return;
  }
  if (!String(body.wallHeadline || "").trim()) {
    setMessage(els.settingsMsg, "The wall headline cannot be empty.", "error");
    return;
  }
  els.settingsSave.disabled = true;
  setMessage(els.settingsMsg, "Saving…");
  try {
    const payload = await api("settings", { method: "POST", body });
    state.settingsDirty = false;
    if (state.dashboard) state.dashboard.settings = payload.settings;
    setMessage(els.settingsMsg, "Saved. Every page reads it on the next load.", "ok");
  } catch (error) {
    setMessage(els.settingsMsg, error.message, "error");
  } finally {
    els.settingsSave.disabled = false;
  }
}

/* ----------------------------------------------------------------- actions */

async function rebuildBest() {
  if (!els.bestBuild) return;
  els.bestBuild.disabled = true;
  if (els.actionMsg) els.actionMsg.textContent = "Rebuilding the best week…";
  try {
    const payload = await api("best-build", { method: "POST", body: { action: "best-build" } });
    const count = Number(payload.count) || 0;
    const top = payload.top ? ` Best: ${payload.top.host} ${payload.top.before} → ${payload.top.after} (+${payload.top.gain}).` : " No upgrades in the week yet.";
    if (els.actionMsg) els.actionMsg.textContent = `Rebuilt for ${formatNumber(count)} site${count === 1 ? "" : "s"}.${top} Ready at the next deploy.`;
  } catch (error) {
    if (els.actionMsg) els.actionMsg.textContent = error.message;
  } finally {
    els.bestBuild.disabled = false;
  }
}

function openCheck() {
  const raw = (els.checkAddress?.value || "").trim();
  if (!raw) {
    if (els.actionMsg) els.actionMsg.textContent = "Enter a site address first.";
    els.checkAddress?.focus();
    return;
  }
  const address = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  if (els.actionMsg) els.actionMsg.textContent = `Opening the check for ${address.replace(/^https?:\/\//, "")}…`;
  window.location.href = `/result#u=${encodeURIComponent(address)}`;
}

/* ------------------------------------------------------------------- boot */

function bind() {
  els.form?.addEventListener("submit", login);
  els.keyToggle?.addEventListener("click", () => {
    if (!els.key) return;
    const show = els.key.type === "password";
    els.key.type = show ? "text" : "password";
    els.keyToggle.textContent = show ? "Hide" : "Show";
    els.keyToggle.setAttribute("aria-pressed", String(show));
    els.key.focus();
  });
  for (const button of els.signouts) button.addEventListener("click", signOut);
  for (const tab of els.tabs) {
    tab.addEventListener("click", () => setTab(tab.dataset.tab));
    tab.addEventListener("keydown", tabKeys);
  }

  els.sitesList?.addEventListener("click", siteAction);
  els.publishedList?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-published-offline]");
    if (button) void takePublishedOffline(button.dataset.publishedOffline, button);
  });
  els.linksList?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-link-unlink]");
    if (button) void unlinkDiscord(button.dataset.linkUnlink, button);
  });
  els.sitesList?.addEventListener("change", (event) => {
    const box = event.target.closest("[data-site-shown]");
    if (box) void changeSite(box.dataset.siteShown, { shown: box.checked }, box);
  });
  document.querySelector("[data-site-cancel]")?.addEventListener("click", closeSiteDialog);
  document.querySelector("[data-site-save]")?.addEventListener("click", saveSiteDialog);
  els.siteDialog?.addEventListener("close", () => {
    state.dialogSite = "";
  });

  els.waitlistList?.addEventListener("change", (event) => {
    const box = event.target.closest("[data-contact-email]");
    if (box) void toggleContact(box.dataset.contactEmail, box.checked, box);
  });
  els.waitlistCopy?.addEventListener("click", copyWaitlist);
  els.bestBuild?.addEventListener("click", rebuildBest);
  els.checkSite?.addEventListener("click", openCheck);
  els.checkAddress?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      openCheck();
    }
  });

  els.inboxKind?.addEventListener("change", () => {
    state.inbox.kind = els.inboxKind.value;
    void loadInbox();
  });
  els.inboxDay?.addEventListener("change", () => {
    state.inbox.day = els.inboxDay.value;
    void loadInbox();
  });
  els.inboxClear?.addEventListener("click", () => {
    state.inbox.kind = "";
    state.inbox.day = "";
    if (els.inboxKind) els.inboxKind.value = "";
    if (els.inboxDay) els.inboxDay.value = "";
    void loadInbox();
  });
  els.inboxList?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-inbox-wall]");
    if (button) void hideInboxEvent(button);
  });

  els.settingsForm?.addEventListener("input", () => {
    state.settingsDirty = true;
    setMessage(els.settingsMsg, "");
  });
  els.settingsForm?.addEventListener("submit", saveSettings);
}

function watchDashboard() {
  clearInterval(state.refreshTimer);
  state.refreshTimer = setInterval(() => {
    if (!document.hidden && state.unlocked) void refreshDashboard();
  }, 60_000);
}

async function boot() {
  bind();
  const version = document.querySelector("[data-owner-version]");
  if (version) version.textContent = `v${VERSION}`;
  if (!els.gate || !els.app) return;
  try {
    await api("session");
    unlock();
    watchDashboard();
  } catch {
    lock();
  }
}

document.addEventListener("uplift:leave", () => {
  clearInterval(state.refreshTimer);
  state.refreshTimer = 0;
});
document.addEventListener("uplift:restore", async () => {
  if (!state.unlocked) {
    try {
      await api("session");
      unlock();
      watchDashboard();
    } catch {
      /* still locked */
    }
    return;
  }
  watchDashboard();
  state.loaded[state.active] = false;
  setTab(state.active);
});

initAura();
void boot();
