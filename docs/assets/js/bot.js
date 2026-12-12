// Uplift — the Discord bot page. Commands are read from the bot's own command
// definitions. The numbers are two real table counts, or their empty lines.
import { BOT_INVITE_URL, VERSION } from "./config.js?v=1.41.9";
import { BOT_GROUPS, BOT_COMMANDS } from "../data/bot-commands.js?v=1.41.9";
import { allMetricsEmpty, botMetrics, countCommands, filterGroups } from "./bot-model.js?v=1.41.9";
import { initLanguage, t } from "./i18n.js?v=1.41.9";
import { initSettings } from "./settings.js?v=1.41.9";
import {
  initAura,
  initGlassLit,
  initReveal,
  initScrollScene,
  initTheme,
  registerServiceWorker,
} from "./ui.js?v=1.41.9";
import { initPageView } from "./stats.js?v=1.41.9";

const API = "/numbers/api";
const state = {
  groups: BOT_GROUPS,
  query: "",
};

const el = {
  commandGroups: document.querySelector("[data-bot-groups]"),
  commandCount: document.querySelector("[data-bot-count]"),
  commandEmpty: document.querySelector("[data-bot-empty]"),
  search: document.querySelector("[data-bot-search]"),
  numbers: document.querySelector("[data-bot-numbers]"),
  numbersError: document.querySelector("[data-bot-numbers-error]"),
  inviteButton: document.querySelector("[data-bot-invite-button]"),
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

function formatCount(value, locale) {
  return new Intl.NumberFormat(locale || undefined).format(Number(value) || 0);
}

function currentLocale() {
  return document.documentElement.lang === "de" ? "de-DE" : "en-GB";
}

function groupLabel(key) {
  return t(`bot.group.${String(key).toLowerCase()}`);
}

function commandCard(command) {
  const card = document.createElement("article");
  card.className = "bot-command glass";

  const top = document.createElement("div");
  top.className = "bot-command__top";
  const name = document.createElement("code");
  name.className = "bot-command__name";
  name.textContent = `/${command.name}`;
  const langs = document.createElement("span");
  langs.className = "bot-command__langs";
  langs.textContent = "EN · DE";
  langs.setAttribute("aria-hidden", "true");
  top.append(name, langs);

  const en = document.createElement("p");
  en.className = "bot-command__line";
  en.lang = "en";
  const enTag = document.createElement("span");
  enTag.className = "bot-command__tag";
  enTag.textContent = "EN";
  en.append(enTag, document.createTextNode(command.en));

  const de = document.createElement("p");
  de.className = "bot-command__line bot-command__line--de";
  de.lang = "de";
  const deTag = document.createElement("span");
  deTag.className = "bot-command__tag";
  deTag.textContent = "DE";
  de.append(deTag, document.createTextNode(command.de));

  card.append(top, en, de);
  return card;
}

function renderCommands() {
  const filtered = filterGroups(state.groups, state.query);
  const total = countCommands(filtered);
  const all = countCommands(state.groups);
  if (el.commandCount) {
    el.commandCount.textContent =
      total === all
        ? t("bot.countAll").replace("{count}", formatCount(all, currentLocale()))
        : t("bot.countFiltered")
            .replace("{count}", formatCount(total, currentLocale()))
            .replace("{total}", formatCount(all, currentLocale()));
  }
  if (el.commandEmpty) el.commandEmpty.hidden = total !== 0;
  if (!el.commandGroups) return;

  if (!filtered.length) {
    el.commandGroups.replaceChildren();
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const group of filtered) {
    const section = document.createElement("section");
    section.className = "bot-group";
    const head = document.createElement("div");
    head.className = "bot-group__head";
    const title = document.createElement("h3");
    title.className = "bot-group__title";
    title.id = `bot-group-${group.key.toLowerCase()}`;
    title.textContent = groupLabel(group.key);
    const count = document.createElement("span");
    count.className = "bot-group__count";
    count.textContent = formatCount(group.commands.length, currentLocale());
    head.append(title, count);
    section.append(head);

    const grid = document.createElement("div");
    grid.className = "bot-group__grid";
    grid.setAttribute("aria-labelledby", title.id);
    grid.append(...group.commands.map(commandCard));
    section.append(grid);
    fragment.append(section);
  }
  el.commandGroups.replaceChildren(fragment);
}

function renderInvite() {
  const link = String(BOT_INVITE_URL || "").trim();
  if (el.inviteButton) el.inviteButton.href = link;
}

function showNumbersError() {
  if (el.numbers) el.numbers.hidden = true;
  if (el.numbersError) el.numbersError.hidden = false;
}

function renderNumbers(data) {
  const metrics = botMetrics(data);
  if (el.numbersError) el.numbersError.hidden = true;
  if (el.numbers) el.numbers.hidden = false;
  for (const metric of metrics) {
    const value = el.numbers?.querySelector(`[data-bot-number="${metric.key}"]`);
    if (!value) continue;
    value.classList.toggle("is-empty", metric.value === null);
    value.textContent =
      metric.value === null ? metric.empty : formatCount(metric.value, currentLocale());
  }
  if (el.numbers) el.numbers.dataset.state = allMetricsEmpty(metrics) ? "empty" : "ready";
}

async function loadNumbers() {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(API, {
      headers: { accept: "application/json" },
      credentials: "omit",
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) throw new Error("numbers");
    const data = await response.json();
    if (!data || typeof data !== "object") throw new Error("numbers");
    renderNumbers(data);
  } catch {
    showNumbersError();
  } finally {
    window.clearTimeout(timeout);
  }
}

el.search?.addEventListener("input", () => {
  state.query = el.search.value;
  renderCommands();
});

document.addEventListener("uplift:lang", renderCommands);

document.querySelectorAll("[data-version]").forEach((node) => {
  node.textContent = VERSION;
});

const total = BOT_COMMANDS.length;
const totalNode = document.querySelector("[data-command-total]");
if (totalNode) totalNode.textContent = formatCount(total, currentLocale());

renderInvite();
renderCommands();
void loadNumbers();
