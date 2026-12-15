// Uplift — /status. Six rows, one cheap check each, and one button.
import { ANALYZE_ENDPOINT, PUBLISH_ENDPOINT, STATS_ENDPOINT, UPGRADE_ENDPOINT } from "./config.js?v=1.49.0";
import { dateLocale, initLanguage, t } from "./i18n.js?v=1.49.0";
import { initAura, initTheme, registerServiceWorker } from "./ui.js?v=1.49.0";
import { runChecks } from "./status-check.js?v=1.49.0";
import { paintFirst } from "./paint.js?v=1.49.0";

const PARTS = [
  { key: "site", label: "status.row.site" },
  { key: "check", label: "status.row.check" },
  { key: "upgrade", label: "status.row.upgrade" },
  { key: "publish", label: "status.row.publish" },
  { key: "numbers", label: "status.row.numbers" },
  { key: "bot", label: "status.row.bot" },
];

const els = {
  list: document.querySelector("[data-status-list]"),
  again: document.querySelector("[data-status-again]"),
  loading: document.querySelector("[data-status-loading]"),
  unknown: document.querySelector("[data-status-unknown]"),
  status: document.querySelector("[data-status-status]"),
};

const state = { running: false, results: null };

function announce(text) {
  if (els.status) els.status.textContent = text;
}

function formatTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(dateLocale(), {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

function row(part, result, index) {
  const stateName = result?.state || "unknown";
  const article = document.createElement("article");
  article.className = "status-row glass";
  article.dataset.state = stateName;
  article.style.setProperty("--i", String(index));

  const name = document.createElement("h2");
  name.className = "status-row__name";
  name.textContent = t(part.label);

  const body = document.createElement("div");
  body.className = "status-row__body";

  const word = document.createElement("p");
  word.className = "status-row__state";
  const dot = document.createElement("span");
  dot.className = "status-row__dot";
  dot.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.className = "status-row__word";
  label.textContent = t(`status.${stateName}`);
  word.append(dot, label);

  const time = document.createElement("p");
  time.className = "status-row__time";
  if (result?.at) {
    const clock = document.createElement("time");
    clock.dateTime = result.at;
    clock.textContent = formatTime(result.at);
    time.append(`${t("status.lastTry")} `, clock);
  } else {
    time.textContent = t("status.notTried");
  }

  body.append(word, time);
  if (stateName === "unknown") {
    const note = document.createElement("p");
    note.className = "status-row__note";
    note.textContent = t("status.unknownNote");
    body.append(note);
  }

  article.append(name, body);
  return article;
}

function render() {
  const results = state.results || {};
  if (els.list) {
    els.list.replaceChildren(...PARTS.map((part, index) => row(part, results[part.key], index)));
    els.list.setAttribute("aria-busy", "false");
  }
  if (els.loading) els.loading.hidden = true;
  const hasUnknown = PARTS.some((part) => (results[part.key]?.state || "unknown") === "unknown");
  if (els.unknown) els.unknown.hidden = !hasUnknown;
}

function relocalize() {
  if (state.results) render();
  if (els.again && !state.running) els.again.textContent = t("status.again");
  if (els.loading && !state.results) els.loading.textContent = t("status.loading");
}

async function run() {
  if (state.running) return;
  state.running = true;
  if (els.again) {
    els.again.disabled = true;
    els.again.textContent = t("status.checking");
  }
  if (els.loading) {
    els.loading.hidden = false;
    els.loading.textContent = t("status.loading");
  }
  if (els.unknown) els.unknown.hidden = true;
  if (els.list) {
    els.list.replaceChildren();
    els.list.setAttribute("aria-busy", "true");
  }

  try {
    await paintFirst();
    state.results = await runChecks(fetch, {
      origin: location.origin,
      analyze: ANALYZE_ENDPOINT,
      upgrade: UPGRADE_ENDPOINT,
      publish: PUBLISH_ENDPOINT,
      stats: STATS_ENDPOINT,
    });
    render();
    announce(t("status.done"));
  } catch {
    const at = new Date().toISOString();
    state.results = Object.fromEntries(PARTS.map((part) => [part.key, { state: "unknown", at }]));
    render();
    announce(t("status.done"));
  } finally {
    state.running = false;
    if (els.again) {
      els.again.disabled = false;
      els.again.textContent = t("status.again");
    }
  }
}

initLanguage();
initTheme();
initAura();
registerServiceWorker();
document.addEventListener("uplift:lang", relocalize);
els.again?.addEventListener("click", run);
void run();
