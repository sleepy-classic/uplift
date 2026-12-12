// Uplift — the checks kept on this device. The list is read from browser
// storage, never from a server. No account, no email, no key.
import { initLanguage, t } from "./i18n.js?v=1.41.7";
import { formatDate, initAura, initReveal, initTheme, registerServiceWorker } from "./ui.js?v=1.41.7";
import { publicResultUrl } from "./share.js?v=1.41.7";
import { clearChecks, forgetCheck, readChecks } from "./mine-store.js?v=1.41.7";

const els = {
  list: document.querySelector("[data-mine-list]"),
  empty: document.querySelector("[data-mine-empty]"),
  clear: document.querySelector("[data-mine-clear]"),
  count: document.querySelector("[data-mine-count]"),
  status: document.querySelector("[data-mine-status]"),
};

function announce(text) {
  if (els.status) els.status.textContent = text;
}

function scoreTier(score) {
  if (score >= 80) return "high";
  if (score >= 50) return "mid";
  return "low";
}

function styleName(value) {
  const clean = String(value || "").replace(/[-_]+/g, " ").trim();
  return clean ? clean.replace(/\b[a-z]/g, (letter) => letter.toUpperCase()) : "";
}

function resultHref(check) {
  return publicResultUrl({ origin: location.origin, url: check.url || check.host });
}

function cardHref(check) {
  const url = new URL("/card", location.origin);
  url.searchParams.set("host", check.host);
  url.searchParams.set("v", "1");
  return url.toString();
}

function row(check, index) {
  const article = document.createElement("article");
  article.className = "mine-row glass reveal";
  article.style.setProperty("--i", String(index));
  article.setAttribute("aria-label", `${check.host}, ${check.score}/100`);

  const top = document.createElement("div");
  top.className = "mine-row__top";

  const host = document.createElement("h2");
  host.className = "mine-row__host";
  host.textContent = check.host;

  const score = document.createElement("p");
  score.className = "mine-row__score";
  const dot = document.createElement("span");
  dot.className = "mine-row__dot";
  dot.dataset.tier = scoreTier(check.score);
  dot.setAttribute("aria-hidden", "true");
  const value = document.createElement("span");
  value.textContent = String(check.score);
  const scale = document.createElement("span");
  scale.className = "mine-row__scale";
  scale.textContent = "/100";
  score.append(dot, value, scale);
  top.append(host, score);

  const meta = document.createElement("p");
  meta.className = "mine-row__meta";
  const time = document.createElement("time");
  time.dateTime = check.checkedAt;
  time.textContent = formatDate(check.checkedAt);
  meta.append(time);
  const styleLabel = styleName(check.style);
  if (styleLabel) {
    const style = document.createElement("span");
    style.className = "mine-row__style";
    style.textContent = styleLabel;
    meta.append(style);
  }

  const links = document.createElement("div");
  links.className = "mine-row__links";
  const result = document.createElement("a");
  result.className = "mine-row__link";
  result.href = resultHref(check);
  result.textContent = t("mine.result");
  const card = document.createElement("a");
  card.className = "mine-row__link";
  card.href = cardHref(check);
  card.textContent = t("mine.card");
  links.append(result, card);

  const actions = document.createElement("div");
  actions.className = "mine-row__actions";
  const again = document.createElement("a");
  again.className = "btn btn--quiet";
  again.href = resultHref(check);
  again.textContent = t("mine.again");
  const forget = document.createElement("button");
  forget.className = "mine-row__forget";
  forget.type = "button";
  forget.textContent = t("mine.forget");
  forget.setAttribute("aria-label", `${t("mine.forget")}: ${check.host}`);
  forget.addEventListener("click", () => {
    if (forgetCheck(index)) {
      render();
      announce(t("mine.forgotten"));
    } else {
      announce(t("mine.saveError"));
    }
  });
  actions.append(again, forget);

  article.append(top, meta, links, actions);
  return article;
}

function render() {
  const checks = readChecks();
  if (els.list) els.list.replaceChildren(...checks.map(row));
  if (els.empty) els.empty.hidden = checks.length > 0;
  if (els.clear) els.clear.hidden = checks.length === 0;
  if (els.count) {
    els.count.textContent = checks.length === 0
      ? ""
      : checks.length === 1
        ? t("mine.countOne")
        : t("mine.count").replace("{count}", String(checks.length));
  }
  initReveal();
}

function relocalize() {
  render();
}

initLanguage();
initTheme();
initAura();
registerServiceWorker();
render();
document.addEventListener("uplift:lang", relocalize);

els.clear?.addEventListener("click", () => {
  if (!window.confirm(t("mine.clearConfirm"))) return;
  if (clearChecks()) {
    render();
    announce(t("mine.cleared"));
  } else {
    announce(t("mine.saveError"));
  }
});
