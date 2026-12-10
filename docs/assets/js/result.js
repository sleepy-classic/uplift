// Uplift — result screen. Reads the address from the URL hash, calls the
// audit function, renders the score and the findings. No keys, no model.
import { ANALYZE_ENDPOINT, VERSION } from "./config.js?v=1.5.0";
import {
  initTheme,
  initReveal,
  initWaitlist,
  initAura,
  initMagnetic,
  onceInView,
  progressStart,
  progressStop,
  registerServiceWorker,
  formatBytes,
  formatDate,
  formatNumber,
} from "./ui.js?v=1.5.0";
import { fitCompare, initAllCompare } from "./slider.js?v=1.5.0";
import { generateUpgrade } from "../../lib/upgrade.js?v=1.5.0";
import {
  changeText,
  findingText,
  initLanguage,
  severityLabels,
  summaryText,
  t,
} from "./i18n.js?v=1.5.0";

const els = {
  loading: document.querySelector("[data-loading]"),
  result: document.querySelector("[data-result]"),
  error: document.querySelector("[data-error]"),
  errorTitle: document.querySelector("[data-error-title]"),
  errorMessage: document.querySelector("[data-error-message]"),
  errorHint: document.querySelector("[data-error-hint]"),
  retry: document.querySelector("[data-retry]"),
  errorForm: document.querySelector("[data-error-form]"),
  host: document.querySelectorAll("[data-host]"),
  score: document.querySelector("[data-score]"),
  summary: document.querySelector("[data-summary]"),
  meta: document.querySelector("[data-meta]"),
  findings: document.querySelector("[data-findings]"),
  clean: document.querySelector("[data-clean]"),
  checked: document.querySelector("[data-checked]"),
  announce: document.querySelector("[data-announce]"),
  ring: document.querySelector("[data-ring]"),
  upgradeStart: document.querySelector("[data-upgrade-start]"),
  upgradeProgress: document.querySelector("[data-upgrade-progress]"),
  upgradeError: document.querySelector("[data-upgrade-error]"),
  upgradeErrorMsg: document.querySelector("[data-upgrade-error-msg]"),
  upgradeGo: document.querySelector("[data-upgrade-go]"),
  upgradeRetry: document.querySelector("[data-upgrade-retry]"),
  upgradeResult: document.querySelector("[data-upgrade-result]"),
  upgradeBeforeFrame: document.querySelector("[data-upgrade-before-frame]"),
  upgradeAfterFrame: document.querySelector("[data-upgrade-frame]"),
  upgradeBefore: document.querySelector("[data-upgrade-before]"),
  upgradeAfter: document.querySelector("[data-upgrade-after]"),
  upgradeEngine: document.querySelector("[data-upgrade-engine]"),
  upgradeChanges: document.querySelector("[data-upgrade-changes]"),
  upgradeCopied: document.querySelector("[data-upgrade-copied]"),
  upgradeDownload: document.querySelector("[data-upgrade-download]"),
  upgradeCopy: document.querySelector("[data-upgrade-copy]"),
};

const state = { url: "", data: null, controller: null };
const upgrade = { data: null, baseHtml: "", style: "brand", loading: false, controller: null };

initLanguage();
initTheme();
initReveal();
initWaitlist();
initAllCompare();
initStyles();
initAura();
initMagnetic();
registerServiceWorker();

function readHash() {
  const raw = window.location.hash.replace(/^#/, "");
  const fromHash = new URLSearchParams(raw).get("u");
  if (fromHash) return fromHash;
  return new URLSearchParams(window.location.search).get("u") || "";
}

function hostOf(value) {
  try {
    const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
    return new URL(withScheme).hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

function show(view) {
  if (els.loading) els.loading.hidden = view !== "loading";
  if (els.result) els.result.hidden = view !== "result";
  if (els.error) els.error.hidden = view !== "error";
}

function announce(text) {
  if (els.announce) els.announce.textContent = text;
}

function showError(message, hint) {
  if (els.errorTitle) els.errorTitle.textContent = t("error.title");
  if (els.errorMessage) els.errorMessage.textContent = message;
  if (els.errorHint) els.errorHint.textContent = hint || t("error.hint");
  show("error");
  progressStop();
  els.retry?.focus({ preventScroll: true });
}

function scoreTier(score) {
  if (score >= 80) return "high";
  if (score >= 55) return "mid";
  return "low";
}

function drawRing(score) {
  const canvas = els.ring;
  if (!canvas) return;
  const styles = getComputedStyle(document.documentElement);
  const accent = styles.getPropertyValue("--accent").trim() || "#e6d6b8";
  const track = styles.getPropertyValue("--line").trim() || "rgba(255,255,255,.1)";
  const size = canvas.clientWidth || 220;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  const center = size / 2;
  const radius = center - 2;
  const start = -Math.PI / 2;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duration = reduce ? 0 : 900;

  const paint = (fraction) => {
    ctx.clearRect(0, 0, size, size);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = track;
    ctx.beginPath();
    ctx.arc(center, center, radius, 0, Math.PI * 2);
    ctx.stroke();

    if (fraction <= 0) return;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.strokeStyle = accent;
    ctx.beginPath();
    ctx.arc(center, center, radius, start, start + Math.PI * 2 * fraction);
    ctx.stroke();
  };

  if (!duration) {
    paint(score / 100);
    return;
  }
  const began = performance.now();
  const tick = (now) => {
    const progress = Math.min(1, (now - began) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    paint((score / 100) * eased);
    if (progress < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function renderMeta(data) {
  if (!els.meta) return;
  const m = data.metrics || {};
  const parts = [
    `${formatNumber(m.words)} ${t("result.words")}`,
    `${formatNumber(m.links)} ${t("result.links")}`,
    `${formatNumber(m.images)} ${t("result.images")}`,
    `${formatBytes(m.htmlBytes)} HTML`,
  ];
  if (m.javaScriptRequired) parts.push(t("result.needsJs"));
  const nodes = parts.map((part) => {
    const span = document.createElement("span");
    span.textContent = part;
    return span;
  });
  els.meta.replaceChildren(...nodes);
}

function findingCard(raw) {
  const finding = findingText(raw);
  const article = document.createElement("article");
  article.className = "finding";
  article.dataset.severity = finding.severity;

  const top = document.createElement("div");
  top.className = "finding__top";
  const dot = document.createElement("span");
  dot.className = "finding__dot";
  dot.setAttribute("aria-hidden", "true");
  const title = document.createElement("h4");
  title.className = "finding__title";
  title.textContent = finding.title;
  top.append(dot, title);

  const why = document.createElement("p");
  why.className = "finding__why";
  why.textContent = finding.why;

  const fix = document.createElement("p");
  fix.className = "finding__fix";
  const label = document.createElement("b");
  label.textContent = t("result.fix");
  fix.append(label, document.createTextNode(finding.fix));

  article.append(top, why, fix);
  return article;
}

function renderFindings(findings) {
  if (!els.findings) return;
  els.findings.replaceChildren();
  const list = Array.isArray(findings) ? findings : [];

  if (els.clean) els.clean.hidden = list.length > 0;

  for (const severity of severityLabels()) {
    const group = list.filter((finding) => finding.severity === severity.key);
    if (!group.length) continue;

    const section = document.createElement("section");
    section.className = "severity-group";
    const head = document.createElement("h3");
    head.className = "severity-head";
    head.dataset.severity = severity.key;
    const dot = document.createElement("span");
    dot.className = "severity-head__dot";
    dot.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.textContent = severity.label;
    const count = document.createElement("span");
    count.className = "severity-head__count";
    count.textContent = String(group.length);
    head.append(dot, text, count);

    const cards = document.createElement("div");
    cards.style.display = "grid";
    cards.style.gap = "12px";
    group.forEach((finding) => cards.append(findingCard(finding)));

    section.append(head, cards);
    els.findings.append(section);
  }
}

function paintBrandSwatch(brand) {
  const swatch = document.querySelector("[data-style-swatch]");
  if (!swatch || !brand) return;
  swatch.style.background = `linear-gradient(135deg, ${brand.bg} 0 33%, ${brand.accent} 33% 67%, ${brand.ink} 67%)`;
}

/** Apply a look in place: no reload, no flash, and the download keeps it. */
function applyStyle(key, silent = false) {
  if (!upgrade.data) return;
  const base = upgrade.baseHtml || upgrade.data.html;
  if (key !== "brand" && !document.querySelector(`[data-style="${key}"]`)) return;
  upgrade.style = key;
  upgrade.data.html = base.replace(/data-style="[a-z-]+"/i, `data-style="${key}"`);
  const doc = els.upgradeAfterFrame?.contentDocument;
  if (doc?.documentElement) doc.documentElement.dataset.style = key;
  document.querySelectorAll("[data-style][aria-pressed]").forEach((button) => {
    button.setAttribute("aria-pressed", button.getAttribute("data-style") === key ? "true" : "false");
  });
  if (!silent) {
    const label = document.querySelector(`[data-style="${key}"] .style-option__name`)?.textContent || key;
    announce(`${t("styles.applied")}: ${label}`);
  }
}

function initStyles() {
  document.querySelectorAll("[data-style][aria-pressed]").forEach((button) => {
    button.addEventListener("click", () => applyStyle(button.getAttribute("data-style")));
  });
  els.upgradeAfterFrame?.addEventListener("load", () => {
    if (!upgrade.data) return;
    applyStyle(upgrade.style, true);
    fitCompare(els.upgradeAfterFrame.closest("[data-compare-frame]"));
  });
}

function upgradeView(view) {
  if (els.upgradeStart) els.upgradeStart.hidden = view !== "start";
  if (els.upgradeProgress) els.upgradeProgress.hidden = view !== "progress";
  if (els.upgradeError) els.upgradeError.hidden = view !== "error";
  if (els.upgradeResult) els.upgradeResult.hidden = view !== "result";
}

function engineLine(data) {
  return data.engine === "model"
    ? t("upgrade.engineModel").replace("{engine}", data.engineDetail || "model")
    : t("upgrade.engineRules");
}

function renderChanges(changes) {
  if (!els.upgradeChanges) return;
  const items = (changes || []).map((raw) => {
    const change = changeText(raw);
    const item = document.createElement("li");
    const what = document.createElement("strong");
    what.textContent = change.what;
    const why = document.createElement("span");
    why.textContent = change.why;
    item.append(what, why);
    return item;
  });
  els.upgradeChanges.replaceChildren(...items);
}

function renderUpgrade(data) {
  upgrade.data = data;
  upgrade.baseHtml = data.html;
  upgrade.style = "brand";
  paintBrandSwatch(data.brand);
  applyStyle("brand", true);
  if (els.upgradeBeforeFrame) els.upgradeBeforeFrame.srcdoc = data.beforeHtml || "";
  if (els.upgradeAfterFrame) els.upgradeAfterFrame.srcdoc = data.html;
  if (els.upgradeBefore) els.upgradeBefore.textContent = String(data.scoreBefore);
  if (els.upgradeAfter) els.upgradeAfter.textContent = String(data.scoreAfter);
  if (els.upgradeEngine) els.upgradeEngine.textContent = engineLine(data);
  if (els.upgradeCopied) els.upgradeCopied.textContent = "";

  renderChanges(data.changes);
  upgradeView("result");
  window.requestAnimationFrame(() => fitCompare(els.upgradeAfterFrame?.closest("[data-compare-frame]")));
  announce(
    t("upgrade.eyebrow") + ": " + data.scoreBefore + " → " + data.scoreAfter + " · " + data.changes.length,
  );
}

async function startUpgrade() {
  if (upgrade.loading) return;
  upgrade.loading = true;
  upgradeView("progress");
  progressStart();
  announce(t("upgrade.building"));

  upgrade.controller?.abort();
  const controller = new AbortController();
  upgrade.controller = controller;
  const timeout = window.setTimeout(() => controller.abort(), 45000);

  try {
    const data = await generateUpgrade({ url: state.url, signal: controller.signal });
    renderUpgrade(data);
    progressStop();
  } catch (error) {
    if (error?.name === "AbortError" && upgrade.controller !== controller) return;
    const message =
      error?.name === "AbortError" ? t("upgrade.timeout") : error?.message || t("upgrade.error");
    if (els.upgradeErrorMsg) els.upgradeErrorMsg.textContent = message;
    upgradeView("error");
    announce(message);
    progressStop();
  } finally {
    window.clearTimeout(timeout);
    if (upgrade.controller === controller) upgrade.controller = null;
    upgrade.loading = false;
  }
}

function downloadUpgrade() {
  const html = upgrade.data?.html;
  if (!html) return;
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "index.html";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  if (els.upgradeCopied) els.upgradeCopied.textContent = t("upgrade.saved");
  announce(t("upgrade.saved"));
}

async function copyUpgrade() {
  const html = upgrade.data?.html;
  if (!html) return;
  try {
    await navigator.clipboard.writeText(html);
    if (els.upgradeCopied) els.upgradeCopied.textContent = t("upgrade.copied");
    announce(t("upgrade.copied"));
  } catch {
    if (els.upgradeCopied) els.upgradeCopied.textContent = t("upgrade.copyFail");
    announce(t("upgrade.copyFail"));
  }
}

function render(data) {
  state.data = data;
  const score = Number(data.score) || 0;
  const tier = scoreTier(score);

  if (els.host.length) {
    els.host.forEach((node) => {
      node.textContent = data.host || hostOf(data.url);
    });
  }
  if (els.score) {
    els.score.textContent = String(score);
    els.score.dataset.tier = tier;
  }
  if (els.summary) els.summary.textContent = summaryText(data);
  if (els.checked) els.checked.textContent = formatDate(data.checkedAt);
  renderMeta(data);
  renderFindings(data.findings);
  show("result");
  progressStop();
  document.title = `${data.host || hostOf(data.url)} — ${score}/100 · Uplift`;
  onceInView(els.ring, () => drawRing(score));
}

/** Text that depends on the language, repainted in place. */
function relocalize() {
  if (state.data) {
    if (els.summary) els.summary.textContent = summaryText(state.data);
    renderMeta(state.data);
    renderFindings(state.data.findings);
  }
  if (upgrade.data) {
    renderChanges(upgrade.data.changes);
    if (els.upgradeEngine) els.upgradeEngine.textContent = engineLine(upgrade.data);
  }
}
document.addEventListener("uplift:lang", relocalize);

async function run(url) {
  state.url = url;
  state.data = null;
  upgrade.controller?.abort();
  upgrade.data = null;
  upgradeView("start");

  if (els.host.length) els.host.forEach((node) => (node.textContent = hostOf(url)));
  show("loading");
  progressStart();
  announce(t("result.loading"));

  state.controller?.abort();
  const controller = new AbortController();
  state.controller = controller;
  const timeout = window.setTimeout(() => controller.abort(), 22000);

  try {
    const response = await fetch(ANALYZE_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url }),
      signal: controller.signal,
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok || !payload?.ok) {
      showError(payload?.error?.message || t("error.message"));
      return;
    }
    render(payload);
  } catch (error) {
    if (error?.name === "AbortError" && state.controller !== controller) return;
    showError(
      error?.name === "AbortError" ? t("error.slow") : t("error.network"),
      t("error.hint"),
    );
  } finally {
    window.clearTimeout(timeout);
    if (state.controller === controller) state.controller = null;
  }
}

function go(value) {
  const clean = String(value || "").trim();
  if (!clean) return;
  const hash = `#u=${encodeURIComponent(clean)}`;
  if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
  run(clean);
}

els.upgradeGo?.addEventListener("click", startUpgrade);
els.upgradeRetry?.addEventListener("click", startUpgrade);
els.upgradeDownload?.addEventListener("click", downloadUpgrade);
els.upgradeCopy?.addEventListener("click", copyUpgrade);

if (els.retry) {
  els.retry.addEventListener("click", () => run(state.url));
}
if (els.errorForm) {
  els.errorForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const input = els.errorForm.querySelector('input[name="url"]');
    go(input?.value);
  });
}

document.querySelectorAll("[data-version]").forEach((node) => {
  node.textContent = VERSION;
});

const initial = readHash();
if (initial) {
  go(initial);
} else {
  showError(t("error.noUrl"), t("error.noUrlHint"));
}

window.addEventListener("hashchange", () => {
  const value = readHash();
  if (value && value !== state.url) go(value);
});
