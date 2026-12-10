// Uplift — result screen. Reads the address from the URL hash, calls the
// audit function, renders the score and the findings. No keys, no model.
import { ANALYZE_ENDPOINT, VERSION } from "./config.js?v=1.1.0";
import {
  initTheme,
  initReveal,
  initWaitlist,
  registerServiceWorker,
  formatBytes,
  formatDate,
  formatNumber,
} from "./ui.js?v=1.1.0";
import { initAllCompare } from "./slider.js?v=1.1.0";
import { generateUpgrade } from "../../lib/upgrade.js?v=1.1.0";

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
  upgradeHost: document.querySelector("[data-upgrade-host]"),
  upgradeCopied: document.querySelector("[data-upgrade-copied]"),
  upgradeDownload: document.querySelector("[data-upgrade-download]"),
  upgradeCopy: document.querySelector("[data-upgrade-copy]"),
};

const state = { url: "", data: null, controller: null };
const upgrade = { data: null, loading: false, controller: null };
const SEVERITIES = [
  { key: "high", label: "High — fix this first" },
  { key: "medium", label: "Medium — next" },
  { key: "low", label: "Low — polish" },
];

initTheme();
initReveal();
initWaitlist();
initAllCompare();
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
  if (els.errorTitle) els.errorTitle.textContent = "We could not read that site";
  if (els.errorMessage) els.errorMessage.textContent = message;
  if (els.errorHint) els.errorHint.textContent = hint || "Check the address, or try the home page of the site.";
  show("error");
  els.retry?.focus({ preventScroll: true });
}

function scoreTier(score) {
  if (score >= 80) return "high";
  if (score >= 55) return "mid";
  return "low";
}

function drawRing(score) {
  const canvas = document.querySelector("[data-ring]");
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
  const duration = reduce ? 0 : 720;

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
    const t = Math.min(1, (now - began) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    paint((score / 100) * eased);
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function renderMeta(data) {
  if (!els.meta) return;
  const m = data.metrics || {};
  const parts = [
    `${formatNumber(m.words)} words`,
    `${formatNumber(m.links)} links`,
    `${formatNumber(m.images)} images`,
    `${formatBytes(m.htmlBytes)} HTML`,
  ];
  if (m.javaScriptRequired) parts.push("needs JavaScript");
  const nodes = parts.map((part) => {
    const span = document.createElement("span");
    span.textContent = part;
    return span;
  });
  els.meta.replaceChildren(...nodes);
}

function findingCard(finding) {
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
  label.textContent = "Fix";
  fix.append(label, document.createTextNode(finding.fix));

  article.append(top, why, fix);
  return article;
}

function renderFindings(findings) {
  if (!els.findings) return;
  els.findings.replaceChildren();
  const list = Array.isArray(findings) ? findings : [];

  if (els.clean) els.clean.hidden = list.length > 0;

  for (const severity of SEVERITIES) {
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

function upgradeView(view) {
  if (els.upgradeStart) els.upgradeStart.hidden = view !== "start";
  if (els.upgradeProgress) els.upgradeProgress.hidden = view !== "progress";
  if (els.upgradeError) els.upgradeError.hidden = view !== "error";
  if (els.upgradeResult) els.upgradeResult.hidden = view !== "result";
}

function engineLine(data) {
  if (data.engine === "model") {
    return `Copy rewritten with a language model (${data.engineDetail || "model"}). Layout, fixes and checks by Uplift.`;
  }
  return "Built by Uplift's rule engine. No model, no key, nothing sent anywhere else.";
}

function renderUpgrade(data) {
  upgrade.data = data;
  if (els.upgradeBeforeFrame) els.upgradeBeforeFrame.srcdoc = data.beforeHtml || "";
  if (els.upgradeAfterFrame) els.upgradeAfterFrame.srcdoc = data.html;
  if (els.upgradeBefore) els.upgradeBefore.textContent = String(data.scoreBefore);
  if (els.upgradeAfter) els.upgradeAfter.textContent = String(data.scoreAfter);
  if (els.upgradeEngine) els.upgradeEngine.textContent = engineLine(data);
  if (els.upgradeHost) els.upgradeHost.textContent = state.data?.host || hostOf(state.url);
  if (els.upgradeCopied) els.upgradeCopied.textContent = "";

  if (els.upgradeChanges) {
    const items = data.changes.map((change) => {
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

  upgradeView("result");
  announce(`Better version ready. Score ${data.scoreBefore} before, ${data.scoreAfter} after. ${data.changes.length} changes.`);
}

async function startUpgrade() {
  if (upgrade.loading) return;
  upgrade.loading = true;
  upgradeView("progress");
  announce("Building the better version of your page.");

  upgrade.controller?.abort();
  const controller = new AbortController();
  upgrade.controller = controller;
  const timeout = window.setTimeout(() => controller.abort(), 45000);

  try {
    const data = await generateUpgrade({ url: state.url, signal: controller.signal });
    renderUpgrade(data);
  } catch (error) {
    if (error?.name === "AbortError" && upgrade.controller !== controller) return;
    const message =
      error?.name === "AbortError"
        ? "That took too long. The site may be slow right now."
        : error?.message || "The upgrade did not finish. Try again in a minute.";
    if (els.upgradeErrorMsg) els.upgradeErrorMsg.textContent = message;
    upgradeView("error");
    announce(message);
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
  if (els.upgradeCopied) els.upgradeCopied.textContent = "Saved as index.html.";
  announce("The new page is saved as index.html.");
}

async function copyUpgrade() {
  const html = upgrade.data?.html;
  if (!html) return;
  try {
    await navigator.clipboard.writeText(html);
    if (els.upgradeCopied) els.upgradeCopied.textContent = "Copied. The whole page is on your clipboard.";
    announce("The code is copied.");
  } catch {
    if (els.upgradeCopied) els.upgradeCopied.textContent = "Copy did not work in this browser. Use Download instead.";
    announce("Copy did not work. Use Download instead.");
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
  if (els.summary) els.summary.textContent = data.summary || "";
  if (els.checked) els.checked.textContent = formatDate(data.checkedAt);
  renderMeta(data);
  renderFindings(data.findings);
  show("result");
  document.title = `${data.host || hostOf(data.url)} — score ${score} · Uplift`;
  window.requestAnimationFrame(() => drawRing(score));
  announce(`Audit finished. Score ${score} out of 100. ${data.findings?.length || 0} findings.`);
}

async function run(url) {
  state.url = url;
  state.data = null;
  upgrade.controller?.abort();
  upgrade.data = null;
  upgradeView("start");

  if (els.host.length) els.host.forEach((node) => (node.textContent = hostOf(url)));
  show("loading");
  announce("Reading the site now.");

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
      const message =
        payload?.error?.message || "That site did not answer. It may be offline, slow, or closed to visitors.";
      showError(message);
      return;
    }
    render(payload);
  } catch (error) {
    if (error?.name === "AbortError" && state.controller !== controller) return;
    showError(
      error?.name === "AbortError"
        ? "The check took too long. That site may be slow right now."
        : "We could not reach the audit service. Check your connection and try again.",
      "You can try again, or try the home page of the site.",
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
  showError(
    "No website address was given.",
    "Paste an address below, or go back and start from the top of the page.",
  );
}

window.addEventListener("hashchange", () => {
  const value = readHash();
  if (value && value !== state.url) go(value);
});
