// Uplift — result screen. Reads the address from the URL hash, calls the
// audit function, renders the score and the findings. No keys, no model.
import { ANALYZE_ENDPOINT, VERSION } from "./config.js?v=1.50.0";
import { startCraft } from "./craft.js?v=1.50.0";
import { afterPaint, paintFirst } from "./paint.js?v=1.50.0";
import { sharePage } from "../../lib/share.js?v=1.50.0";
import { shareLine, sharePost, shareSubject } from "./share-text.js?v=1.50.0";
import { copyText, flashCopied, mailtoUrl, publicResultUrl, whatsappUrl } from "./share.js?v=1.50.0";
import { rankOf } from "./rank.js?v=1.50.0";
import { categoryFromSearch, categoryStyle, withCategory } from "./categories.js?v=1.50.0";
import "./support.js?v=1.50.0";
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
} from "./ui.js?v=1.50.0";
import { fitCompare, initAllCompare } from "./slider.js?v=1.50.0";
import { initCountUp, initPageLife } from "./live.js?v=1.50.0";
import { generateUpgrade, getUpgradeJob, jobUnavailable, startUpgradeJob, stepUpgradeJob } from "../../lib/upgrade.js?v=1.50.0";
import { clearStoredJob, loadStoredJob, runJobLoop, saveStoredJob, stepLabelKey } from "../../lib/upgrade-job.js?v=1.50.0";
import {
  barPercent,
  errorKey,
  errorReason,
  progressLine,
  runUpgradeSteps,
} from "../../lib/upgrade-progress.js?v=1.50.0";
import { openPublish } from "./publish.js?v=1.50.0";
import { readyReport } from "./ready-check.js?v=1.50.0";
import { upgradeSummary } from "./upgrade-summary.js?v=1.50.0";
import { badgeAlt, badgeLine } from "./badge.js?v=1.50.0";
import { speedChip } from "./speed.js?v=1.50.0";
import { saveCheck } from "./mine-store.js?v=1.50.0";
import { accountRpc, getSession } from "./auth.js?v=1.50.0";
import { canUse, normalizePlan, researchChecklist, researchLinks, remaining, usageLine } from "./plans.js?v=1.0.0";
import { initPageView, recordEvent } from "./stats.js?v=1.50.0";
import { initSettings } from "./settings.js?v=1.50.0";
import { enrichPreview, isThinAudit, PREVIEW_INTERACTIVE_CSS } from "./preview-demo.js?v=1.50.0";
import {
  changeText,
  findingText,
  getLang,
  initLanguage,
  setFindingTables,
  severityLabels,
  summaryText,
  t,
  translationsReady,
} from "./i18n.js?v=1.50.0";
// The audit words for five languages belong to this page only.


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
  a11y: document.querySelector("[data-a11y]"),
  template: document.querySelector("[data-template]"),
  phone: document.querySelector("[data-phone]"),
  scoreCard: document.querySelector("[data-score-card]"),
  badgeBox: document.querySelector("[data-badge-box]"),
  badgeImg: document.querySelector("[data-badge-img]"),
  badgeCode: document.querySelector("[data-badge-code]"),
  badgeCopy: document.querySelector("[data-badge-copy]"),
  badgeStatus: document.querySelector("[data-badge-status]"),
  shareRow: document.querySelector("[data-share-row]"),
  sharePost: document.querySelector("[data-share-post]"),
  shareLine: document.querySelector("[data-share-line]"),
  shareLineBox: document.querySelector("[data-share-line-box]"),
  storyCard: document.querySelector("[data-story-card]"),
  shareStatus: document.querySelector("[data-share-status]"),
  shareButtons: [...document.querySelectorAll("[data-share]")],
  saveLine: document.querySelector("[data-save-line]"),
  saveText: document.querySelector("[data-save-text]"),
  saveLink: document.querySelector("[data-save-link]"),
  ogTitle: document.querySelector("[data-og-title]"),
  ogDescription: document.querySelector("[data-og-description]"),
  ogImage: document.querySelector('meta[property="og:image"]'),
  clean: document.querySelector("[data-clean]"),
  checked: document.querySelector("[data-checked]"),
  announce: document.querySelector("[data-announce]"),
  ring: document.querySelector("[data-ring]"),
  planLine: document.querySelector("[data-plan-line]"),
  planText: document.querySelector("[data-plan-text]"),
  planLink: document.querySelector("[data-plan-link]"),
  research: document.querySelector("[data-research]"),
  researchList: document.querySelector("[data-research-list]"),
  researchLinks: document.querySelector("[data-research-links]"),
  researchLede: document.querySelector("[data-research-lede]"),
  codeNote: document.querySelector("[data-code-note]"),
  upgradeStart: document.querySelector("[data-upgrade-start]"),
  upgradeForm: document.querySelector("[data-upgrade-form]"),
  upgradeSkip: document.querySelector("[data-upgrade-skip]"),
  features: document.querySelector("[data-features]"),
  featuresList: document.querySelector("[data-features-list]"),
  featuresNote: document.querySelector("[data-features-note]"),
  fill: document.querySelector("[data-fill]"),
  fillScreens: document.querySelector("[data-fill-screens]"),
  fillEmpty: document.querySelector("[data-fill-empty]"),
  fillNote: document.querySelector("[data-fill-note]"),
  upgradeProgress: document.querySelector("[data-upgrade-progress]"),
  upgradeStep: document.querySelector("[data-upgrade-step]"),
  upgradeBar: document.querySelector("[data-upgrade-bar]"),
  upgradeSaveNote: document.querySelector("[data-upgrade-save-note]"),
  upgradeCraft: document.querySelector("[data-upgrade-craft]"),
  upgradeError: document.querySelector("[data-upgrade-error]"),
  upgradeErrorMsg: document.querySelector("[data-upgrade-error-msg]"),
  upgradeGo: document.querySelector("[data-upgrade-go]"),
  upgradeRetry: document.querySelector("[data-upgrade-retry]"),
  upgradeOld: document.querySelector("[data-upgrade-old]"),
  upgradeResult: document.querySelector("[data-upgrade-result]"),
  upgradeBeforeFrame: document.querySelector("[data-upgrade-before-frame]"),
  upgradeAfterFrame: document.querySelector("[data-upgrade-frame]"),
  upgradeBefore: document.querySelector("[data-upgrade-before]"),
  upgradeAfter: document.querySelector("[data-upgrade-after]"),
  upgradeEngine: document.querySelector("[data-upgrade-engine]"),
  upgradeSummary: document.querySelector("[data-upgrade-summary]"),
  upgradeSummaryKept: document.querySelector("[data-upgrade-summary-kept]"),
  upgradeSummaryChanges: document.querySelector("[data-upgrade-summary-changes]"),
  upgradeChanges: document.querySelector("[data-upgrade-changes]"),
  readyCard: document.querySelector("[data-ready-card]"),
  readyTitle: document.querySelector("[data-ready-title]"),
  readyStatus: document.querySelector("[data-ready-status]"),
  readyList: document.querySelector("[data-ready-list]"),
  publishAnyway: document.querySelector("[data-publish-anyway]"),
  upgradeCopied: document.querySelector("[data-upgrade-copied]"),
  upgradeNote: document.querySelector("[data-upgrade-note]"),
  qualityKept: document.querySelector("[data-quality-kept]"),
  qualityImages: document.querySelector("[data-quality-images]"),
  qualityScore: document.querySelector("[data-quality-score]"),
  qualityPhone: document.querySelector("[data-quality-phone]"),
  qualityJs: document.querySelector("[data-quality-js]"),
  qualitySpeed: document.querySelector("[data-quality-speed]"),
  speedChip: document.querySelector("[data-speed-chip]"),
  identity: document.querySelector("[data-identity]"),
  identitySwatches: document.querySelector("[data-identity-swatches]"),
  identityFonts: document.querySelector("[data-identity-fonts]"),
  identityLogo: document.querySelector("[data-identity-logo]"),
  identityContrast: document.querySelector("[data-identity-contrast]"),
  identityBlocks: document.querySelector("[data-identity-blocks]"),
  identityBlocksRow: document.querySelector("[data-identity-blocks-row]"),
  downloadOriginal: document.querySelector("[data-download-original]"),
  restoreOriginal: document.querySelector("[data-restore-original]"),
  restoreNote: document.querySelector("[data-restore-note]"),
  upgradeLast: document.querySelector("[data-upgrade-last]"),
  keepUpgrade: document.querySelector("[data-keep-upgrade]"),
  upgradeDownload: document.querySelector("[data-upgrade-download]"),
  upgradeCopy: document.querySelector("[data-upgrade-copy]"),
  publishUpgrade: document.querySelector("[data-publish-upgrade]"),
  preview: document.querySelector("[data-preview]"),
  previewStage: document.querySelector("[data-preview-stage]"),
  previewFrame: document.querySelector("[data-preview-frame]"),
  previewIframe: document.querySelector("[data-preview-iframe]"),
  previewScore: document.querySelector("[data-preview-score]"),
  previewHint: document.querySelector("[data-preview-hint]"),
  previewOpen: document.querySelector("[data-preview-open]"),
  previewFull: document.querySelector("[data-preview-full]"),
  previewDevices: [...document.querySelectorAll("[data-preview-device]")],
  previewStyles: [...document.querySelectorAll("[data-preview-style]")],
  previewRegenerate: document.querySelector("[data-preview-regenerate]"),
  previewDownload: document.querySelector("[data-preview-download]"),
  previewCopy: document.querySelector("[data-preview-copy]"),
};

const state = {
  url: "",
  data: null,
  controller: null,
  checkRun: 0,
  saved: null,
  plan: "free",
  planUsage: null,
  share: { post: "", link: "", subject: "" },
  best: null,
};
// The audit words load for the language in use only: Spanish, French or
// Turkish. English comes from the audit itself, German sits in i18n.js.
const TABLES = { findings: {}, changes: {}, summaries: {} };
async function loadWords() {
  const lang = getLang();
  if (lang === "en" || lang === "de" || TABLES.findings[lang]) return;
  const words = await import(`./i18n-findings-${lang}.js?v=1.50.0`);
  Object.assign(TABLES.findings, words.FINDINGS_MORE);
  Object.assign(TABLES.changes, words.CHANGES_MORE);
  Object.assign(TABLES.summaries, words.SUMMARIES_MORE);
  setFindingTables(TABLES);
}
const upgrade = { data: null, baseHtml: "", style: "brand", loading: false, controller: null, share: null, restored: false, answers: null };
const LAST_GOOD = "uplift:last-upgrade";
const ANSWERS_KEY = "uplift:upgrade-answers";
const preview = { device: "phone", hintTimer: 0 };

initLanguage();
await loadWords();
void initSettings();
initTheme();
initPageView();
initReveal();
void translationsReady().then(() => initPageLife({ words: document.querySelector("[data-words]") }));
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

function readCategory() {
  const raw = window.location.hash.replace(/^#/, "");
  return categoryFromSearch(raw) || categoryFromSearch(window.location.search);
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

async function refreshPlan() {
  try {
    const session = await getSession();
    if (session) {
      const usage = await accountRpc("upl_plan_usage", {});
      if (usage?.ok) {
        state.plan = normalizePlan(usage.plan);
        state.planUsage = usage;
      }
    }
  } catch {
    // A plan read must never stop the audit.
  }
  renderPlan();
  renderResearch();
  applyPlanGates();
}

function renderPlan() {
  if (!els.planLine) return;
  const lang = getLang() === "de" ? "de" : "en";
  const used = Number(state.planUsage?.used ?? 0) || 0;
  els.planLine.hidden = false;
  if (els.planText) els.planText.textContent = usageLine(state.plan, used, lang);
  if (els.planLink) {
    els.planLink.textContent = state.plan === "max"
      ? (lang === "de" ? "Pläne ansehen" : "See plans")
      : (lang === "de" ? "Upgrade ansehen" : "See the upgrade");
  }
}

function applyPlanGates() {
  const allowed = canUse(state.plan, "code");
  const lang = getLang() === "de" ? "de" : "en";
  for (const button of [els.upgradeDownload, els.upgradeCopy, els.previewDownload, els.previewCopy]) {
    if (!button) continue;
    button.disabled = !allowed;
    button.setAttribute("aria-disabled", allowed ? "false" : "true");
    button.title = allowed ? "" : (lang === "de" ? "Der Code ist Teil von Premium." : "The code is part of Premium.");
  }
  if (els.codeNote) {
    els.codeNote.textContent = allowed
      ? ""
      : (lang === "de" ? "Der Code-Download ist Teil von Premium. Free behält das Uplift-Zeichen." : "The code download is part of Premium. Free keeps the Uplift badge.");
  }
}

function renderResearch() {
  if (!els.research) return;
  if (state.plan !== "max" || !state.data) {
    els.research.hidden = true;
    return;
  }
  const lang = getLang() === "de" ? "de" : "en";
  const category = readCategory() || "shop";
  const list = researchChecklist(category, lang);
  const links = researchLinks(category, lang);
  if (els.researchLede) {
    els.researchLede.textContent = lang === "de"
      ? "Ihre Branchen-Checkliste und drei Seiten derselben Art, vor diesem Bau."
      : "Your industry checklist and three places of the same kind, before this build.";
  }
  if (els.researchList) {
    els.researchList.replaceChildren(...list.map((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      return li;
    }));
  }
  if (els.researchLinks) {
    els.researchLinks.replaceChildren(...links.map((item) => {
      const a = document.createElement("a");
      a.href = item.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = item.label;
      return a;
    }));
  }
  els.research.hidden = false;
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
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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
  if (els.checked) els.checked.textContent = formatDate(data.checkedAt);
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

/**
 * The two extra blocks live in their own file. It loads once the answer is on
 * screen, so the result page gets its paint first and the blocks come after.
 */
let checksModule = null;
let checksWanted = null;
let checksStarted = false;
let checksArmed = false;
let checksDelay = 0;

async function runChecksNow() {
  // The page bundle lives in assets/js/pages/, the block lives in assets/js/.
  // A path from the site root works in both the source and the bundle.
  const url = new URL(`/assets/js/checks-block.min.js?v=${VERSION}`, import.meta.url).href;
  try {
    if (!checksModule) checksModule = await import(url);
    await checksModule.render(checksWanted, {
      lang: getLang(),
      a11y: els.a11y,
      template: els.template,
      phone: els.phone,
      onChecks,
    });
  } catch (error) {
    // A broken block must leave a sign in the console, not vanish in silence.
    console.warn(`Uplift: the checks block did not load from ${url}`, error);
  }
}

function renderChecksSoon(data) {
  checksWanted = data;
  if (checksStarted) {
    // Language switch after the first fill: paint the words again, off the paint path.
    void afterPaint().then(runChecksNow);
    return;
  }
  if (checksArmed) return;
  checksArmed = true;

  // These blocks are below the findings. Their HTML and style read is heavy on
  // a slow phone, so load them only when they come near the screen, and only
  // after the finger has stopped for a moment. A fast flick never waits on them.
  // The check blocks stay hidden until filled, so watch the visible actions row
  // just below them as the marker for when the reader nears this part.
  const blocks = [document.querySelector(".result-actions")].filter(Boolean);
  const run = () => {
    checksStarted = true;
    void afterPaint().then(runChecksNow);
  };
  const start = () => {
    window.clearTimeout(checksDelay);
    window.removeEventListener("scroll", bump);
    if (checksStarted) return;
    run();
  };
  const bump = () => {
    window.clearTimeout(checksDelay);
    checksDelay = window.setTimeout(start, 700);
  };
  const arrive = () => {
    window.addEventListener("scroll", bump, { passive: true });
    bump();
  };
  if (blocks.length && "IntersectionObserver" in window) {
    const watcher = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      watcher.disconnect();
      arrive();
    }, { rootMargin: "120px 0px" });
    blocks.forEach((block) => watcher.observe(block));
  } else {
    arrive();
  }
}

let findingsRun = 0;

async function renderFindings(findings) {
  if (!els.findings) return;
  const run = (findingsRun += 1);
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
    for (const finding of group) {
      if (run !== findingsRun) return;
      cards.append(findingCard(finding));
    }
    if (run !== findingsRun) return;
    section.append(head, cards);
    els.findings.append(section);
  }
}

function paintBrandSwatch(brand) {
  if (!brand) return;
  const paint = `linear-gradient(135deg, ${brand.bg} 0 33%, ${brand.accent} 33% 67%, ${brand.ink} 67%)`;
  document.querySelectorAll("[data-style-swatch-brand]").forEach((swatch) => {
    swatch.style.background = paint;
  });
}

function showPreviewHint(message = t("preview.inert")) {
  if (!els.previewHint) return;
  els.previewHint.textContent = message;
  els.previewHint.dataset.state = "on";
  window.clearTimeout(preview.hintTimer);
  preview.hintTimer = window.setTimeout(() => {
    if (!els.previewHint) return;
    els.previewHint.textContent = t("preview.hint");
    delete els.previewHint.dataset.state;
  }, 5200);
}

function previewReducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function pressPreviewElement(win, el) {
  if (!el) return;
  el.classList.add("is-uplift-pressed");
  win?.setTimeout(() => el.classList.remove("is-uplift-pressed"), 180);
}

function previewMenuTarget(doc, control) {
  if (!control) return null;
  const ref = control.getAttribute("aria-controls") || control.getAttribute("data-menu") || control.getAttribute("data-target") || "";
  if (ref) {
    const byId = doc.getElementById(ref.replace(/^#/, ""));
    if (byId) return byId;
    try {
      const bySelector = doc.querySelector(ref);
      if (bySelector) return bySelector;
    } catch {
      // A bad selector must not stop the click handler.
    }
  }
  if (control.hasAttribute("data-menu-toggle") || control.hasAttribute("data-nav-toggle") || /menu|nav/i.test(String(control.className || ""))) {
    return doc.getElementById("site-nav") || control.closest("header, .top, .site-head")?.querySelector("nav, [data-nav], .menu, .mobile-menu");
  }
  return null;
}

function setPreviewMenu(doc, control, target, open) {
  control?.setAttribute("aria-expanded", open ? "true" : "false");
  if (!target) return;
  if (target.hasAttribute("hidden")) target.toggleAttribute("hidden", !open);
  if (open) {
    target.setAttribute("data-open", "true");
    target.classList.add("is-open");
  } else {
    target.removeAttribute("data-open");
    target.classList.remove("is-open");
  }
}

function previewMenuControl(el) {
  const direct = el?.closest?.("[data-menu-toggle], [data-nav-toggle]");
  if (direct) return direct;
  const toggle = el?.closest?.("[aria-expanded][aria-controls]");
  if (!toggle || toggle.tagName?.toLowerCase() !== "button") return null;
  if (/menu|nav|burger|drawer/i.test(`${toggle.className || ""} ${toggle.id || ""} ${toggle.textContent || ""}`)) return toggle;
  return null;
}

function closePreviewMenus(doc) {
  doc.querySelectorAll('[aria-expanded="true"]').forEach((control) => {
    if (previewMenuControl(control)) setPreviewMenu(doc, control, previewMenuTarget(doc, control), false);
  });
}

function handlePreviewTab(doc, tab) {
  const box = tab.closest("[role=tablist], [data-tabs]") || doc;
  const tabs = [...box.querySelectorAll('[role="tab"]')];
  const panels = [...box.querySelectorAll('[role="tabpanel"]')];
  const index = tabs.indexOf(tab);
  if (index < 0 || !panels.length) return false;
  const wanted = tab.getAttribute("aria-controls");
  // The selected tab lands on this paint; the panel swap follows.
  void paintFirst(() => {
    tabs.forEach((item, i) => {
      const on = i === index;
      item.setAttribute("aria-selected", on ? "true" : "false");
      item.tabIndex = on ? 0 : -1;
    });
  }).then(() => {
    panels.forEach((panel, i) => {
      panel.hidden = wanted ? panel.id !== wanted : i !== index;
    });
  });
  return true;
}

function handlePreviewGallery(doc, button) {
  const slider = button.closest("[data-gallery-slider]");
  const track = slider?.querySelector("[data-gallery-track]");
  if (!track) return false;
  const dir = button.hasAttribute("data-gallery-next") ? 1 : button.hasAttribute("data-gallery-prev") ? -1 : 0;
  if (!dir) return false;
  const step = Math.max(1, Math.round(track.clientWidth * 0.85)) * dir;
  if (typeof track.scrollBy === "function") track.scrollBy({ left: step, behavior: previewReducedMotion() ? "auto" : "smooth" });
  else track.scrollLeft += step;
  return true;
}

function bindPreview() {
  const doc = els.previewIframe?.contentDocument;
  if (!doc || doc.__upliftPreviewBound) return;
  doc.__upliftPreviewBound = true;
  const win = doc.defaultView;
  const style = doc.createElement("style");
  style.setAttribute("data-uplift-preview-style", "");
  style.textContent = PREVIEW_INTERACTIVE_CSS;
  (doc.head || doc.documentElement)?.append(style);
  doc.querySelectorAll("[data-reveal]").forEach((item) => item.classList.add("is-in"));
  doc.addEventListener(
    "click",
    (event) => {
      const target = event.target;
      const control = previewMenuControl(target);
      if (control) {
        const menu = previewMenuTarget(doc, control);
        if (menu) {
          event.preventDefault();
          void paintFirst(() =>
            setPreviewMenu(doc, control, menu, control.getAttribute("aria-expanded") !== "true"),
          ).then(() => pressPreviewElement(win, control));
          return;
        }
      }
      const tab = target.closest?.('[role="tab"]');
      if (tab && handlePreviewTab(doc, tab)) {
        event.preventDefault();
        pressPreviewElement(win, tab);
        return;
      }
      const setting = target.closest?.("[data-setting]");
      if (setting) {
        event.preventDefault();
        const key = setting.getAttribute("data-setting");
        void paintFirst(() => {
          if (key && doc.documentElement.classList) {
            const on = doc.documentElement.classList.toggle(key);
            setting.setAttribute("aria-pressed", on ? "true" : "false");
          }
        }).then(() => pressPreviewElement(win, setting));
        return;
      }
      const galleryButton = target.closest?.("[data-gallery-prev], [data-gallery-next]");
      if (galleryButton && handlePreviewGallery(doc, galleryButton)) {
        event.preventDefault();
        pressPreviewElement(win, galleryButton);
        return;
      }
      const link = target.closest?.("a[href]");
      if (link) {
        event.preventDefault();
        const raw = (link.getAttribute("href") || "").trim();
        if (raw.startsWith("#")) {
          const id = raw.slice(1);
          let el = null;
          try {
            el = id ? doc.getElementById(decodeURIComponent(id)) || doc.getElementsByName(id)[0] : null;
          } catch {
            el = doc.getElementById(id);
          }
          void paintFirst(() => closePreviewMenus(doc)).then(() => {
            if (el) el.scrollIntoView({ behavior: previewReducedMotion() ? "auto" : "smooth", block: "start" });
            else if (!id || id === "top") win?.scrollTo({ top: 0, behavior: previewReducedMotion() ? "auto" : "smooth" });
          });
        } else {
          showPreviewHint();
        }
        return;
      }
      const button = target.closest?.('button, [role="button"], .btn, input[type="submit"], input[type="button"]');
      if (button) {
        pressPreviewElement(win, button);
        const type = (button.getAttribute("type") || (button.tagName === "BUTTON" ? "submit" : "")).toLowerCase();
        if (type === "submit" && button.closest("form")) {
          event.preventDefault();
          showPreviewHint();
        }
      }
    },
    true,
  );
  doc.addEventListener(
    "submit",
    (event) => {
      event.preventDefault();
      const submitter = event.submitter || event.target?.querySelector?.('button[type="submit"], button:not([type]), input[type="submit"]');
      pressPreviewElement(win, submitter);
      showPreviewHint();
    },
    true,
  );
  doc.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closePreviewMenus(doc);
  });
  doc.addEventListener(
    "pointermove",
    (event) => {
      if (previewReducedMotion()) return;
      // Read the card measure first, then write all styles.
      const card = event.target?.closest?.("[data-tilt]");
      const rect = card ? card.getBoundingClientRect() : null;
      const wash = doc.querySelector("[data-wash]");
      if (wash) {
        wash.style.setProperty("--wx", `${((event.clientX / Math.max(1, win?.innerWidth || 1)) * 100).toFixed(1)}%`);
        wash.style.setProperty("--wy", `${((event.clientY / Math.max(1, win?.innerHeight || 1)) * 100).toFixed(1)}%`);
      }
      if (card && rect) {
        const x = (event.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        const y = (event.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        card.style.setProperty("--ry", `${(x * 6).toFixed(2)}deg`);
        card.style.setProperty("--rx", `${(-y * 6).toFixed(2)}deg`);
      }
    },
    { passive: true },
  );
  doc.addEventListener(
    "pointerout",
    (event) => {
      const card = event.target?.closest?.("[data-tilt]");
      if (card && !card.contains(event.relatedTarget)) {
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      }
    },
    true,
  );
  let scrollTick = false;
  const updateChrome = () => {
    scrollTick = false;
    const root = doc.documentElement;
    const y = win?.scrollY ?? root.scrollTop ?? 0;
    const max = Math.max(1, root.scrollHeight - (win?.innerHeight || 0));
    const bar = doc.querySelector("[data-progress-bar]");
    if (bar?.parentElement && !previewReducedMotion()) bar.parentElement.style.setProperty("--progress", `${(Math.min(1, y / max) * 100).toFixed(2)}%`);
    doc.querySelector(".top")?.classList.toggle("is-scrolled", y > 8);
    const wash = doc.querySelector("[data-wash]");
    if (wash && !previewReducedMotion()) wash.style.transform = `translate3d(0,${(y * 0.035).toFixed(2)}px,0)`;
  };
  win?.addEventListener(
    "scroll",
    () => {
      if (scrollTick) return;
      scrollTick = true;
      if (win.requestAnimationFrame) win.requestAnimationFrame(updateChrome);
      else window.setTimeout(updateChrome, 16);
    },
    { passive: true },
  );
  updateChrome();
}

function previewHtmlFor(data) {
  const thin = isThinAudit(data) || isThinAudit(state.data);
  return enrichPreview(data?.html || "", { thin, lang: getLang() });
}

function setPreviewDevice(device) {
  preview.device = device === "desktop" ? "desktop" : "phone";
  if (els.previewStage) els.previewStage.dataset.device = preview.device;
  els.previewDevices.forEach((button) => {
    const on = button.getAttribute("data-preview-device") === preview.device;
    button.setAttribute("aria-pressed", on ? "true" : "false");
    button.classList.toggle("is-on", on);
  });
}

async function showPreviewFullscreen() {
  if (!els.preview) return;
  if (document.fullscreenElement) return;
  try {
    if (els.preview.requestFullscreen) await els.preview.requestFullscreen();
    else els.preview.classList.add("is-expanded");
  } catch {
    els.preview.classList.add("is-expanded");
  }
  els.preview.scrollIntoView({ block: "start", behavior: "smooth" });
}

async function openFullSite() {
  const html = upgrade.data?.html;
  if (!html) return;
  const existing = upgrade.share?.html === html ? upgrade.share.url : "";
  // Open the tab inside the click. The real address arrives a moment later.
  const tab = existing ? null : window.open("", "_blank");
  if (els.previewOpen) els.previewOpen.disabled = true;
  try {
    if (existing) {
      window.open(existing, "_blank", "noopener");
      showPreviewHint(t("preview.shareReady"));
      return;
    }
    const share = await sharePage(html);
    upgrade.share = { html, ...share };
    noteShared(share);
    if (tab && !tab.closed) tab.location.replace(share.url);
    else window.location.assign(share.url);
    showPreviewHint(t("preview.shareReady"));
  } catch (error) {
    tab?.close();
    await showPreviewFullscreen();
    showPreviewHint(t("preview.shareFallback"));
    announce(error?.message || t("preview.shareFallback"));
  } finally {
    if (els.previewOpen) els.previewOpen.disabled = false;
  }
}

async function toggleFullPreview() {
  if (!els.preview) return;
  const inPage = els.preview.classList.contains("is-expanded");
  try {
    if (inPage) els.preview.classList.remove("is-expanded");
    else if (document.fullscreenElement) await document.exitFullscreen?.();
    else if (els.preview.requestFullscreen) await els.preview.requestFullscreen();
    else els.preview.classList.add("is-expanded");
  } catch {
    els.preview.classList.toggle("is-expanded", !inPage);
  }
}

/** Apply a look in place: no reload, no flash, and the download keeps it. */
function applyStyle(key, silent = false) {
  if (!upgrade.data) return;
  // The model writes one page for one seed. A new seed means a new write.
  if (upgrade.data.mode === "ai") {
    if (key === upgrade.style) return;
    upgrade.style = key;
    if (!silent) startUpgrade();
    return;
  }
  const base = upgrade.baseHtml || upgrade.data.html;
  if (!document.querySelector(`[data-preview-style="${key}"]`)) return;
  upgrade.style = key;
  upgrade.data.html = base.replace(/data-style="[a-z-]+"/i, `data-style="${key}"`);
  const doc = els.upgradeAfterFrame?.contentDocument;
  if (doc?.documentElement) doc.documentElement.dataset.style = key;
  const previewDoc = els.previewIframe?.contentDocument;
  const applyPreview = () => {
    if (previewDoc?.documentElement) previewDoc.documentElement.dataset.style = key;
    els.previewFrame?.classList.remove("is-switching");
  };
  if (previewDoc?.documentElement && previewDoc.documentElement.dataset.style !== key) {
    els.previewFrame?.classList.add("is-switching");
    window.setTimeout(applyPreview, 120);
  } else {
    applyPreview();
  }
  document.querySelectorAll("[data-style][aria-pressed], [data-preview-style][aria-pressed]").forEach((button) => {
    const value = button.getAttribute("data-style") || button.getAttribute("data-preview-style");
    button.setAttribute("aria-pressed", value === key ? "true" : "false");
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
  els.previewIframe?.addEventListener("load", () => {
    if (!upgrade.data) return;
    bindPreview();
    applyStyle(upgrade.style, true);
    window.setTimeout(measureFill, 300);
  });
  els.previewStyles.forEach((button) => {
    button.addEventListener("click", () => applyStyle(button.getAttribute("data-preview-style")));
  });
}

function upgradeView(view) {
  if (els.upgradeStart) els.upgradeStart.hidden = view !== "start";
  if (els.upgradeProgress) els.upgradeProgress.hidden = view !== "progress";
  if (els.upgradeError) els.upgradeError.hidden = view !== "error";
  if (els.upgradeResult) els.upgradeResult.hidden = view !== "result";
}

function engineLine(data) {
  if (data.mode === "ai") {
    return t("upgrade.engineAi")
      .replace("{engine}", data.engineDetail || "Gemini")
      .replace("{calls}", String(data.modelCalls || 1))
      .replace("{repairs}", Number(data.repairs) === 1 ? "1 repair" : `${Number(data.repairs) || 0} repairs`);
  }
  return data.engine === "model"
    ? t("upgrade.engineModel").replace("{engine}", data.engineDetail || "model")
    : t("upgrade.engineRules");
}

function paintQuality(data) {
  const score = Math.round(Number(data.quality?.score ?? data.scoreAfter) || 0);
  const fits = data.quality?.fitsPhone !== false;
  const jsOff = data.quality?.javascriptOff !== false;
  const fast = data.quality?.fast !== false;
  const kept = data.kept?.keptText || data.keptText || "";
  const imagesKept = Number(data.imagesKept) || 0;
  const imagesTotal = Number(data.imagesTotal ?? data.kept?.imagesTotal) || 0;
  if (els.qualityKept) els.qualityKept.textContent = kept || "—";
  if (els.qualityImages) els.qualityImages.textContent = imagesTotal ? `${imagesKept} / ${imagesTotal}` : String(imagesKept);
  const rows = [
    [els.qualityScore, score >= 100, String(score)],
    [els.qualityPhone, fits, fits ? t("quality.yes") : t("quality.no")],
    [els.qualityJs, jsOff, jsOff ? t("quality.yes") : t("quality.no")],
    [els.qualitySpeed, fast, fast ? `${Math.max(0, Math.round((data.quality?.loadMs || 0) / 100) / 10)} s` : t("quality.no")],
  ];
  for (const [node, pass, value] of rows) {
    if (!node) continue;
    node.textContent = value;
    const item = node.closest("li");
    item?.classList.toggle("is-pass", Boolean(pass));
    item?.classList.toggle("is-fail", !pass);
  }
  if (els.speedChip) {
    els.speedChip.textContent = speedChip(
      data.quality?.firstPaintBefore ?? data.firstPaintBefore,
      data.quality?.firstPaintAfter ?? data.firstPaintAfter,
      t("speed.faster"),
    );
    els.speedChip.hidden = !els.speedChip.textContent;
  }
  if (els.upgradeNote) {
    els.upgradeNote.textContent = data.note || "";
    els.upgradeNote.hidden = !data.note;
  }
}

function renderIdentity(identity, widgets) {
  if (!els.identity) return;
  els.identity.hidden = !identity;
  if (!identity) return;
  const swatches = (identity.palette || []).slice(0, 6).map((entry) => {
    const item = document.createElement("span");
    item.className = "identity__swatch";
    const chip = document.createElement("i");
    chip.style.background = entry.hex;
    const hex = document.createElement("b");
    hex.textContent = entry.hex;
    const role = document.createElement("span");
    const roleNames = { background: "background", text: "text", ink: "text", accent: "accent", link: "link", surface: "panel", accentText: "text on accent", theme: "theme", extra: "also used" };
    role.textContent = roleNames[entry.role] || entry.role || "";
    item.append(chip, hex, role);
    return item;
  });
  els.identitySwatches?.replaceChildren(...swatches);
  const heading = identity.fonts?.heading || "";
  const body = identity.fonts?.body || "";
  if (els.identityFonts) {
    els.identityFonts.textContent = heading || body
      ? `${heading || body}${body && heading && body !== heading ? ` · ${body}` : ""}`
      : t("identity.system");
  }
  if (els.identityLogo) {
    els.identityLogo.textContent = identity.logo?.src || t("identity.none");
    els.identityLogo.title = identity.logo?.src || "";
  }
  if (els.identityBlocksRow && els.identityBlocks) {
    const list = Array.isArray(widgets) ? widgets : [];
    els.identityBlocksRow.hidden = !list.length;
    els.identityBlocks.textContent = list.length ? list.map((kind) => t(`blocks.${kind}`)).join(", ") : "—";
  }
  if (els.identityContrast) {
    const c = identity.contrast || {};
    els.identityContrast.textContent = `${t("identity.contrast").replace("{ratio}", String(c.inkBg ?? ""))}${c.aa ? " · WCAG AA" : ""}`;
    els.identityContrast.dataset.pass = c.aa ? "yes" : "no";
  }
}

function lastGood() {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_GOOD) || "null");
    return saved && typeof saved.html === "string" && saved.html ? saved : null;
  } catch {
    return null;
  }
}

function rememberGood(data) {
  try {
    localStorage.setItem(LAST_GOOD, JSON.stringify({
      html: data.html,
      scoreAfter: data.scoreAfter,
      host: pageHost(),
      answers: upgrade.answers || null,
      at: new Date().toISOString(),
    }));
  } catch {
    // A full storage must never stop the upgrade.
  }
}

function saveBlob(html, name) {
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function downloadOriginal() {
  const html = upgrade.data?.beforeHtml;
  if (!html) return;
  const name = `original-${(pageHost() || "page").replace(/[^a-z0-9.-]+/gi, "-")}.html`;
  saveBlob(html, name);
  if (els.restoreNote) els.restoreNote.textContent = t("keep.downloaded");
  announce(t("keep.downloaded"));
}

function restoreOriginal() {
  const html = upgrade.data?.beforeHtml;
  if (!html) return;
  upgrade.restored = true;
  if (els.upgradeAfterFrame) els.upgradeAfterFrame.srcdoc = html;
  if (els.previewIframe) els.previewIframe.srcdoc = html;
  if (els.restoreNote) els.restoreNote.textContent = t("keep.restored");
  announce(t("keep.restored"));
}

function downloadLastGood() {
  const saved = lastGood();
  if (!saved) return;
  saveBlob(saved.html, `uplift-${(saved.host || "page").replace(/[^a-z0-9.-]+/gi, "-")}.html`);
  announce(t("upgrade.lastSaved"));
}

function renderSummary(data) {
  if (!els.upgradeSummary) return;
  const summary = upgradeSummary(data, getLang());
  if (els.upgradeSummaryKept) {
    els.upgradeSummaryKept.textContent = summary.keptLine;
    els.upgradeSummaryKept.hidden = !summary.keptLine;
  }
  if (els.upgradeSummaryChanges) {
    els.upgradeSummaryChanges.textContent = summary.changesLine;
    els.upgradeSummaryChanges.hidden = !summary.changesLine;
  }
  els.upgradeSummary.hidden = summary.hidden;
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

/** One calm local check on the page we built, before anyone publishes it. */
function renderReady(html) {
  if (!els.readyCard) return;
  if (!html) {
    els.readyCard.hidden = true;
    return;
  }
  const report = readyReport(html, getLang());
  if (els.readyTitle) els.readyTitle.textContent = report.title;
  if (els.readyStatus) els.readyStatus.textContent = report.status;
  if (els.readyList) {
    const items = report.lines.map((row) => {
      const item = document.createElement("li");
      item.className = row.pass ? "is-pass" : "is-fail";
      item.dataset.readyRule = row.key;
      const dot = document.createElement("span");
      dot.className = "ready-card__dot";
      dot.setAttribute("aria-hidden", "true");
      const text = document.createElement("span");
      text.textContent = row.text;
      item.append(dot, text);
      return item;
    });
    els.readyList.replaceChildren(...items);
    els.readyList.hidden = items.length === 0;
  }
  if (els.publishAnyway) {
    els.publishAnyway.textContent = report.anyway;
    els.publishAnyway.hidden = report.ready;
  }
  els.readyCard.dataset.state = report.ready ? "ready" : "not-ready";
  els.readyCard.hidden = false;
}

function answersKey() {
  return `${ANSWERS_KEY}:${pageHost() || "page"}`;
}

function readSavedAnswers() {
  try {
    return JSON.parse(localStorage.getItem(answersKey()) || "null");
  } catch {
    return null;
  }
}

function writeSavedAnswers(answers) {
  try {
    if (answers) localStorage.setItem(answersKey(), JSON.stringify(answers));
    else localStorage.removeItem(answersKey());
  } catch {
    // A full storage must never stop the upgrade.
  }
}

function detectedKinds(data) {
  const list = Array.isArray(data?.features) ? data.features : Array.isArray(state.data?.features) ? state.data.features : [];
  return list.map((item) => (typeof item === "string" ? item : item?.kind)).filter(Boolean);
}

/** Fill the five questions from the reader, then from the last saved answers. */
function fillUpgradeForm(data) {
  const form = els.upgradeForm;
  if (!form) return;
  const saved = readSavedAnswers() || upgrade.answers || {};
  const kinds = Array.isArray(saved.features) && saved.features.length ? saved.features : detectedKinds(data);
  const metrics = data?.metrics || state.data?.metrics || {};
  const fallback = [];
  if (Number(metrics.formFields) > 0) fallback.push("contact");
  if (Number(metrics.images) > 1) fallback.push("gallery");
  const picked = new Set(kinds.length ? kinds : fallback);
  const setRadio = (name, value) => {
    const input = form.querySelector(`input[name="${name}"][value="${value}"]`);
    if (input) input.checked = true;
  };
  setRadio("colours", saved.colours === "new" ? "new" : "keep");
  setRadio("visuals", saved.visuals === "new" ? "new" : "keep");
  form.querySelectorAll('input[name="features"]').forEach((input) => {
    input.checked = picked.has(input.value);
  });
  const tone = form.querySelector('select[name="tone"]');
  if (tone) tone.value = ["calm", "bold", "playful", "premium"].includes(saved.tone) ? saved.tone : "calm";
  const lang = form.querySelector('select[name="lang"]');
  if (lang) {
    const wanted = String(saved.lang || metrics.lang || document.documentElement.lang || "en").slice(0, 2).toLowerCase();
    const match = [...lang.options].find((option) => option.value === wanted);
    lang.value = match ? match.value : (lang.options[0]?.value || "en");
  }
  const brief = form.querySelector('textarea[name="brief"]');
  if (brief) brief.value = saved.brief || "";
}

function collectAnswers() {
  const form = els.upgradeForm;
  if (!form) return upgrade.answers || null;
  const data = new FormData(form);
  return {
    colours: data.get("colours") === "new" ? "new" : "keep",
    visuals: data.get("visuals") === "new" ? "new" : "keep",
    features: data.getAll("features").map(String),
    tone: String(data.get("tone") || "calm"),
    lang: String(data.get("lang") || ""),
    brief: String(data.get("brief") || "").slice(0, 600),
  };
}

function renderFeatures(features) {
  if (!els.features) return;
  const checks = Array.isArray(features?.checks) ? features.checks : [];
  els.features.hidden = !checks.length;
  if (!checks.length) return;
  const items = checks.map((check) => {
    const li = document.createElement("li");
    li.className = check.ok ? "is-pass" : "is-fail";
    const mark = document.createElement("b");
    mark.textContent = check.ok ? "✓" : "✕";
    mark.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.textContent = `${t(`features.${check.kind}`)} — ${check.proof || ""}`;
    li.append(mark, text);
    return li;
  });
  els.featuresList?.replaceChildren(...items);
  if (els.featuresNote) {
    const kept = Number(features.kept) || 0;
    const total = Number(features.total) || checks.length;
    els.featuresNote.textContent = kept === total
      ? t("upgrade.featuresAll").replace("{kept}", String(kept)).replace("{total}", String(total))
      : t("upgrade.featuresMissing").replace("{kept}", String(kept)).replace("{total}", String(total));
  }
}

/** Measure the real preview at 390 px: three screens and no empty band. */
function measureFill() {
  if (!els.fill) return;
  const doc = els.previewIframe?.contentDocument;
  if (!doc?.documentElement) return;
  const height = doc.documentElement.scrollHeight;
  const screens = height / 844;
  const sections = [...doc.querySelectorAll("section")];
  // Read every measurement first; write the result only after the loop.
  const readings = sections.map((section) => {
    const rect = section.getBoundingClientRect();
    const children = [...section.querySelectorAll(".wrap > *")];
    if (!children.length) return { empty: true };
    const boxes = children.map((child) => child.getBoundingClientRect());
    const style = doc.defaultView?.getComputedStyle(section);
    return {
      empty: false,
      rect,
      top: Math.min(...boxes.map((box) => box.top)),
      bottom: Math.max(...boxes.map((box) => box.bottom)),
      paddingTop: parseFloat(style?.paddingTop || "0") || 0,
      paddingBottom: parseFloat(style?.paddingBottom || "0") || 0,
    };
  });
  let worst = 0;
  for (const reading of readings) {
    if (reading.empty) {
      worst = 1;
      continue;
    }
    const pad = reading.paddingTop + reading.paddingBottom;
    const usable = Math.max(1, reading.rect.height - pad);
    worst = Math.max(worst, Math.max(0, (usable - (reading.bottom - reading.top)) / usable));
  }
  const pass = screens >= 3 && worst <= 0.15;
  els.fill.hidden = false;
  if (els.fillScreens) els.fillScreens.textContent = screens.toFixed(1);
  if (els.fillEmpty) els.fillEmpty.textContent = `${Math.round(worst * 100)}%`;
  if (els.fillNote) els.fillNote.textContent = pass ? t("upgrade.fillPass") : t("upgrade.fillFail");
}

function renderUpgrade(data, { save = true } = {}) {
  upgrade.data = data;
  upgrade.baseHtml = data.html;
  upgrade.style = data.style || upgrade.style || "brand";
  upgrade.answers = data.answers || upgrade.answers;
  upgrade.share = null;
  paintBrandSwatch(data.brand);
  applyStyle(upgrade.style, true);
  if (els.upgradeBeforeFrame) els.upgradeBeforeFrame.srcdoc = data.beforeHtml || "";
  if (els.upgradeAfterFrame) els.upgradeAfterFrame.srcdoc = data.html;
  if (els.previewIframe) els.previewIframe.srcdoc = previewHtmlFor(data);
  if (els.previewScore) els.previewScore.textContent = t("preview.score").replace("%s", String(data.scoreAfter));
  if (els.upgradeBefore) els.upgradeBefore.textContent = String(data.scoreBefore);
  if (els.upgradeAfter) els.upgradeAfter.textContent = String(data.scoreAfter);
  if (els.upgradeEngine) els.upgradeEngine.textContent = engineLine(data);
  if (els.upgradeCopied) els.upgradeCopied.textContent = "";
  if (els.restoreNote) els.restoreNote.textContent = "";
  upgrade.restored = false;
  paintQuality(data);
  renderFeatures(data.features);
  fillUpgradeForm(data);
  renderIdentity(data.identity, data.widgets);
  rememberGood(data);

  // A model page has its own CSS, so the style seeds ask for a new write.
  const styleGroup = document.querySelector("[data-preview-styles]");
  if (styleGroup) styleGroup.hidden = data.mode === "ai";

  renderSummary(data);
  renderChanges(data.changes);
  renderReady(data.html);
  upgradeView("result");
  if (els.upgradeSaveNote) els.upgradeSaveNote.hidden = true;
  const saving = save ? afterUpgrade(data) : Promise.resolve(null);
  // Both pictures now exist: turn the single frame into the real slider.
  window.requestAnimationFrame(() => initAllCompare());
  window.setTimeout(measureFill, 500);
  announce(
    t("upgrade.eyebrow") + ": " + data.scoreBefore + " → " + data.scoreAfter + " · " + data.changes.length,
  );
  return saving;
}

let jobResumed = false;

function stopUpgrade() {
  const controller = upgrade.controller;
  upgrade.controller = null;
  upgrade.loading = false;
  if (controller) controller.abort("replaced");
}

async function startUpgrade(answers, { old = false } = {}) {
  if (upgrade.loading) stopUpgrade();
  if (answers && typeof answers.preventDefault === "function") answers = undefined;
  if (state.planUsage && state.planUsage.limit !== null && Number(state.planUsage.used) >= Number(state.planUsage.limit)) {
    renderPlan();
    els.planLine?.scrollIntoView({ behavior: "smooth", block: "center" });
    announce(t("upgrade.limit"));
    return;
  }
  const chosen = answers === null ? null : answers || collectAnswers() || upgrade.answers || null;
  upgrade.answers = chosen;
  writeSavedAnswers(chosen);
  upgrade.loading = true;
  if (els.upgradeRetry) els.upgradeRetry.hidden = false;
  if (els.upgradeOld) els.upgradeOld.hidden = true;
  upgradeView("progress");
  progressStart();
  announce(t("upgrade.building"));
  const craft = startCraft(els.upgradeCraft, [t("upgrade.before"), t("upgrade.building"), t("upgrade.after")]);

  const controller = new AbortController();
  upgrade.controller = controller;
  const startedAt = Date.now();
  let stepId = "read";
  let serverElapsed = 0;
  let streamPercent = 0;
  const paint = (job) => {
    if (job?.step) {
      stepId = job.step;
      craft.stage(job.status === "done" ? 2 : stepId === "write" ? 1 : stepId === "save" ? 2 : 0);
    }
    if (job && Number.isFinite(job.elapsedMs)) serverElapsed = job.elapsedMs;
    if (job && Number.isFinite(job.progress?.percent)) {
      streamPercent = Math.max(streamPercent, Number(job.progress.percent));
    }
    const elapsed = Math.max(serverElapsed, Date.now() - startedAt);
    const percent = Math.max(barPercent(elapsed), Math.min(92, streamPercent));
    if (els.upgradeStep) els.upgradeStep.textContent = progressLine(t(stepLabelKey(stepId)), elapsed);
    if (els.upgradeBar) els.upgradeBar.style.width = `${percent}%`;
  };
  paint();
  const ticker = window.setInterval(() => {
    if (upgrade.controller === controller) paint();
  }, 1000);
  // The job stops itself at fifteen minutes; this cap waits a little longer.
  const timeout = window.setTimeout(() => controller.abort("timeout"), 900000);
  try {
    await paintFirst();
    if (upgrade.controller !== controller) return;
    let job = null;
    if (!old) {
      try {
        job = await startUpgradeJob({ url: state.url, style: upgrade.style, answers: chosen, signal: controller.signal });
      } catch (error) {
        if (upgrade.controller !== controller) return;
        if (!jobUnavailable(error)) throw error;
        job = null;
      }
    }
    if (upgrade.controller !== controller) return;
    if (job) {
      saveStoredJob(sessionStorage, { id: job.id, url: state.url, style: upgrade.style, answers: chosen });
      const final = await runJobLoop({
        start: async () => job,
        step: (id) => stepUpgradeJob(id, { signal: controller.signal }),
        onJob: (next) => {
          if (upgrade.controller === controller) paint(next);
        },
        signal: controller.signal,
      });
      if (upgrade.controller !== controller) return;
      await finishJob(final, craft);
      return;
    }
    // The job function is not deployed yet: the old one call path, same screen.
    const steps = [
      {
        id: "write",
        run: () => generateUpgrade({
          url: state.url,
          style: upgrade.style,
          answers: chosen,
          signal: controller.signal,
          onProgress: (event) => {
            if (upgrade.controller !== controller || event?.type !== "progress") return;
            const stage = String(event.stage || "");
            const done = event.status === "done";
            if (stage === "write" || stage === "repair") {
              stepId = "write";
              craft.stage(1);
              streamPercent = Math.max(streamPercent, stage === "repair" ? (done ? 90 : 86) : (done ? 82 : 45));
            } else if (stage === "done") {
              stepId = "save";
              craft.stage(2);
              streamPercent = Math.max(streamPercent, 92);
            } else if (stage) {
              stepId = "read";
              craft.stage(0);
              const base = stage === "styles" ? 22 : stage === "analyze" ? 30 : stage === "sections" ? 38 : 12;
              streamPercent = Math.max(streamPercent, done ? base + 6 : base);
            }
            paint();
          },
        }),
      },
      {
        id: "save",
        run: async (data) => {
          if (upgrade.controller !== controller) {
            const error = new Error("Aborted");
            error.name = "AbortError";
            throw error;
          }
          renderUpgrade(data, { save: false });
          return afterUpgrade(data);
        },
      },
    ];
    const outcome = await runUpgradeSteps(steps, {
      onStep: ({ id, running }) => {
        if (!running || upgrade.controller !== controller) return;
        stepId = id;
        paint();
      },
    });
    if (upgrade.controller !== controller) return;
    if (outcome.ok) {
      craft.done();
      progressStop();
      return;
    }
    if (outcome.step === "save") {
      // The page is on screen; only the account copy failed.
      if (els.upgradeSaveNote) {
        els.upgradeSaveNote.textContent = t("upgrade.step.save.failed");
        els.upgradeSaveNote.hidden = false;
      }
      announce(t("upgrade.step.save.failed"));
      craft.done();
      progressStop();
      return;
    }
    const reason = errorReason(outcome.error);
    const detail = reason === "timeout" ? "" : String(outcome.error?.message || "").trim();
    const message = [t(errorKey("write", reason)), detail].filter(Boolean).join(" ");
    if (els.upgradeErrorMsg) els.upgradeErrorMsg.textContent = message;
    if (els.upgradeLast) els.upgradeLast.hidden = !lastGood();
    upgradeView("error");
    announce(message);
    craft.fail();
    progressStop();
  } catch (error) {
    if (upgrade.controller !== controller) return;
    const reason = errorReason(error);
    const detail = reason === "timeout" ? "" : String(error?.message || "").trim();
    const message = [t(errorKey("write", reason)), detail].filter(Boolean).join(" ");
    if (els.upgradeErrorMsg) els.upgradeErrorMsg.textContent = message;
    if (els.upgradeLast) els.upgradeLast.hidden = !lastGood();
    upgradeView("error");
    announce(message);
    craft.fail();
    progressStop();
  } finally {
    window.clearInterval(ticker);
    window.clearTimeout(timeout);
    if (upgrade.controller === controller) {
      upgrade.controller = null;
      upgrade.loading = false;
    }
  }
}

/** The job stopped. Show the step and the reason, and keep the audit. */
async function finishJob(job, craft) {
  if (job?.status === "done" && job.result) {
    clearStoredJob(sessionStorage);
    renderUpgrade(job.result, { save: false });
    craft.done();
    progressStop();
    try {
      await afterUpgrade(job.result);
    } catch {
      if (els.upgradeSaveNote) {
        els.upgradeSaveNote.textContent = t("upgrade.step.save.failed");
        els.upgradeSaveNote.hidden = false;
      }
    }
    return;
  }
  const capped = job?.status === "too_large";
  if (capped) clearStoredJob(sessionStorage);
  const step = job?.error?.step || job?.step || "write";
  const detail = String(job?.error?.message || "").trim();
  const message = capped
    ? t("upgrade.job.tooLarge")
    : [t(stepLabelKey(step)), detail].filter(Boolean).join(": ");
  if (els.upgradeErrorMsg) els.upgradeErrorMsg.textContent = message;
  if (els.upgradeLast) els.upgradeLast.hidden = !lastGood();
  if (els.upgradeRetry) els.upgradeRetry.hidden = capped;
  // A write that keeps failing gets the old one call path as a way through.
  if (els.upgradeOld) els.upgradeOld.hidden = capped || step !== "write";
  upgradeView("error");
  announce(message);
  craft.fail();
  progressStop();
}

/** Pick a saved job up again, or run its failed step once more. */
async function driveStoredJob(retry) {
  const stored = loadStoredJob(sessionStorage, state.url);
  if (!stored) return;
  if (upgrade.loading) stopUpgrade();
  upgrade.loading = true;
  upgradeView("progress");
  progressStart();
  announce(t("upgrade.building"));
  const craft = startCraft(els.upgradeCraft, [t("upgrade.before"), t("upgrade.building"), t("upgrade.after")]);
  const startedAt = Date.now();
  let stepId = "read";
  let serverElapsed = 0;
  let streamPercent = 0;
  const paint = (job) => {
    if (job?.step) {
      stepId = job.step;
      craft.stage(job.status === "done" ? 2 : stepId === "write" ? 1 : stepId === "save" ? 2 : 0);
    }
    if (job && Number.isFinite(job.elapsedMs)) serverElapsed = job.elapsedMs;
    if (job && Number.isFinite(job.progress?.percent)) {
      streamPercent = Math.max(streamPercent, Number(job.progress.percent));
    }
    const elapsed = Math.max(serverElapsed, Date.now() - startedAt);
    const percent = Math.max(barPercent(elapsed), Math.min(92, streamPercent));
    if (els.upgradeStep) els.upgradeStep.textContent = progressLine(t(stepLabelKey(stepId)), elapsed);
    if (els.upgradeBar) els.upgradeBar.style.width = `${percent}%`;
  };
  paint();
  const controller = new AbortController();
  upgrade.controller = controller;
  const ticker = window.setInterval(() => {
    if (upgrade.controller === controller) paint();
  }, 1000);
  const timeout = window.setTimeout(() => controller.abort("timeout"), 900000);
  try {
    await paintFirst();
    if (upgrade.controller !== controller) return;
    let job = retry
      ? await stepUpgradeJob(stored.id, { signal: controller.signal })
      : await getUpgradeJob(stored.id, { signal: controller.signal });
    if (upgrade.controller !== controller) return;
    paint(job);
    if (job.status === "running") {
      job = await runJobLoop({
        start: async () => job,
        step: (id) => stepUpgradeJob(id, { signal: controller.signal }),
        onJob: (next) => {
          if (upgrade.controller === controller) paint(next);
        },
        signal: controller.signal,
      });
    }
    if (upgrade.controller !== controller) return;
    await finishJob(job, craft);
  } catch (error) {
    if (upgrade.controller !== controller) return;
    clearStoredJob(sessionStorage);
    const message = [t(stepLabelKey("read")), String(error?.message || "").trim()].filter(Boolean).join(": ");
    if (els.upgradeErrorMsg) els.upgradeErrorMsg.textContent = message;
    upgradeView("error");
    announce(message);
    craft.fail();
    progressStop();
  } finally {
    window.clearInterval(ticker);
    window.clearTimeout(timeout);
    if (upgrade.controller === controller) {
      upgrade.controller = null;
      upgrade.loading = false;
    }
  }
}

function resumeUpgradeJob() {
  void driveStoredJob(false);
}

function retryUpgrade() {
  if (loadStoredJob(sessionStorage, state.url)) {
    void driveStoredJob(true);
    return;
  }
  void startUpgrade(upgrade.answers);
}

async function downloadUpgrade() {
  if (!canUse(state.plan, "code")) {
    announce(t("upgrade.codeLocked"));
    return;
  }
  const html = upgrade.restored ? upgrade.data?.beforeHtml : upgrade.data?.html;
  if (!html) return;
  let url = upgrade.share?.html === html ? upgrade.share.url : "";
  let temporary = false;
  if (!url) {
    try {
      const share = await sharePage(html);
      upgrade.share = { html, ...share };
      noteShared(share);
      url = share.url;
      showPreviewHint(t("preview.shareReady"));
    } catch {
      // Download still works offline. A failed share never opens a blob tab.
      const blob = new Blob([html], { type: "text/html;charset=utf-8" });
      url = URL.createObjectURL(blob);
      temporary = true;
      showPreviewHint(t("preview.shareFallback"));
    }
  }
  const link = document.createElement("a");
  link.href = url;
  link.download = "index.html";
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  if (temporary) window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  if (els.upgradeCopied) els.upgradeCopied.textContent = t("upgrade.saved");
  announce(t("upgrade.saved"));
  void afterDownload();
}

async function copyUpgrade() {
  if (!canUse(state.plan, "code")) {
    announce(t("upgrade.codeLocked"));
    return;
  }
  const html = upgrade.restored ? upgrade.data?.beforeHtml : upgrade.data?.html;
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

function pageHost() {
  return state.data?.host || hostOf(state.url);
}

function pageTitle() {
  return state.data?.metrics?.title || state.data?.title || pageHost();
}

async function afterCheck(data, score) {
  const host = data.host || hostOf(state.url);
  void recordEvent("check", { host, scoreBefore: score, score });
  try {
    const session = await getSession();
    if (!session) return;
    await accountRpc("upl_save_site", {
      p_host: host,
      p_title: data.metrics?.title || data.title || host,
      p_score: score,
    });
  } catch {
    // Saving is optional; the check is complete either way.
  }
}

// One card for this result. The server reads the score again; this only picks
// the address and the link preview text.
function updateScoreCard({ host, before, after = null, style = "", fixes = [] }) {
  if (!host) return;
  const b = Number.isFinite(Number(before)) ? Math.round(Number(before)) : null;
  const a = after !== null && after !== undefined && Number.isFinite(Number(after)) ? Math.round(Number(after)) : null;
  // The wall row lives on the apex host, so www points at the same card.
  const cardHost = host.replace(/^www\./i, "");
  const url = `/card?host=${encodeURIComponent(cardHost)}&v=1&lang=${getLang()}`;
  if (els.scoreCard) {
    els.scoreCard.href = url;
    els.scoreCard.setAttribute("download", `uplift-score-${cardHost.replace(/[^a-z0-9.-]/gi, "-")}.png`);
    // A missing render leaves the plain page: the button never points at nothing.
    fetch(url, { method: "HEAD" })
      .then((response) => {
        if (response.ok) els.scoreCard.hidden = false;
      })
      .catch(() => {});
  }
  if (els.storyCard) {
    const storyUrl = `${url}&shape=story`;
    els.storyCard.href = storyUrl;
    els.storyCard.setAttribute("download", `uplift-story-${cardHost.replace(/[^a-z0-9.-]/gi, "-")}.png`);
    fetch(storyUrl, { method: "HEAD" })
      .then((response) => {
        if (response.ok) els.storyCard.hidden = false;
      })
      .catch(() => {});
  }
  const score = a !== null && b !== null ? `${b} → ${a} (+${Math.max(0, a - b)})` : `${a ?? b ?? 0}/100`;
  if (els.ogImage) els.ogImage.setAttribute("content", new URL(url, location.origin).toString());
  if (els.ogTitle) els.ogTitle.setAttribute("content", `${host} — ${score} · Uplift`);
  if (els.ogDescription) {
    const bits = [`Score ${score}.`];
    if (style) bits.push(`Style ${style}.`);
    const fixed = fixes.filter(Boolean).slice(0, 2);
    if (fixed.length) bits.push(`Fixed: ${fixed.join(" · ")}.`);
    els.ogDescription.setAttribute("content", bits.join(" "));
  }
  updateBadge({ host: cardHost, score: a ?? b });
}

let badgeToken = 0;

// The badge box appears only when the badge route has a real score on record.
function updateBadge({ host, score }) {
  if (!els.badgeBox) return;
  const value = score === null || score === undefined || score === "" || !Number.isFinite(Number(score)) ? null : Math.round(Number(score));
  if (!host || value === null) {
    els.badgeBox.hidden = true;
    return;
  }
  els.badgeBox.hidden = true;
  const token = (badgeToken += 1);
  const url = `/badge?host=${encodeURIComponent(host)}&v=1`;
  const line = badgeLine({ origin: location.origin, resultUrl: state.url, host, score: value });
  if (!line) return;
  const show = () => {
    if (token !== badgeToken) return;
    els.badgeImg.src = url;
    els.badgeImg.alt = badgeAlt(value);
    els.badgeCode.textContent = line;
    els.badgeBox.hidden = false;
  };
  const check = (attempt) => {
    fetch(url, { method: "HEAD" })
      .then((response) => {
        if (response.ok) show();
        else if (attempt < 2) window.setTimeout(() => check(attempt + 1), 1200 + attempt * 1200);
      })
      .catch(() => {});
  };
  check(0);
}

async function copyBadge() {
  const line = els.badgeCode?.textContent || "";
  if (!line) return;
  let copied = false;
  try {
    await navigator.clipboard.writeText(line);
    copied = true;
  } catch {
    const area = document.createElement("textarea");
    area.value = line;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    document.body.append(area);
    area.select();
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    area.remove();
  }
  if (els.badgeStatus) els.badgeStatus.textContent = t(copied ? "result.badgeCopied" : "result.badgeCopyError");
}

// The share row uses the same public result link as the badge. The post is
// shown in full, so the copied text and the visible text cannot drift apart.
/**
 * The biggest problem is the one that costs a visitor most, not the first one
 * the audit lists. A later, worse finding replaces an earlier, milder one.
 */
function offerFinding(id, text) {
  if (!text) return false;
  if (state.best && rankOf(state.best.id) <= rankOf(id)) return false;
  state.best = { id, text };
  return true;
}

function refreshShare() {
  if (!state.data) return;
  updateShare({
    host: state.data.host || hostOf(state.data.url),
    score: state.data.score,
    finding: state.best?.text || "",
  });
}

/** The extra blocks report their own findings once they have run. */
function onChecks(list) {
  let changed = false;
  for (const item of Array.isArray(list) ? list : []) {
    if (offerFinding(item.id, item.text)) changed = true;
  }
  if (changed) refreshShare();
}

function updateShare({ host, score, finding = "" }) {
  if (!els.shareRow) return;
  const value = Number(score);
  if (!host || !Number.isFinite(value)) {
    els.shareRow.hidden = true;
    return;
  }
  const link = publicResultUrl({ origin: location.origin, url: state.url || host, lang: getLang() });
  const post = sharePost({ host, score: value, link, lang: getLang() });
  if (!link || !post) {
    els.shareRow.hidden = true;
    return;
  }
  // The plain sentence uses the real score and the first real finding.
  const line = shareLine({ score: value, finding, link, lang: getLang() });
  state.share = {
    post,
    line,
    link,
    subject: shareSubject({ host, score: value, lang: getLang() }),
  };
  if (els.sharePost) els.sharePost.textContent = post;
  if (els.shareLine) els.shareLine.textContent = line;
  if (els.shareLineBox) els.shareLineBox.hidden = !line;
  els.shareRow.hidden = false;
}

function updateSaveLine(saved) {
  state.saved = saved;
  if (!els.saveLine) return;
  els.saveLine.hidden = saved === null;
  if (saved === null) return;
  if (els.saveText) els.saveText.textContent = t(saved ? "result.saved" : "result.saveBlocked");
  if (els.saveLink) els.saveLink.hidden = !saved;
}

function shareLabel(button) {
  return button?.querySelector("[data-share-label]") || button;
}

async function copyShare(kind, button) {
  const text = kind === "link" ? state.share.link : kind === "line" ? state.share.line : state.share.post;
  if (!text) return;
  const copied = await copyText(text);
  const label = shareLabel(button);
  const reset = t(kind === "link" ? "result.shareCopyLink" : kind === "line" ? "result.shareCopyLine" : "result.shareCopyPost");
  flashCopied(label, t(copied ? "result.shareCopied" : "result.shareCopyError"), reset);
  const message = t(copied ? "result.shareCopied" : "result.shareCopyError");
  if (els.shareStatus) els.shareStatus.textContent = message;
  announce(message);
}

function openShare(kind) {
  if (kind === "whatsapp") {
    if (!state.share.post) return;
    window.open(whatsappUrl(state.share.post), "_blank", "noopener");
    return;
  }
  if (kind === "email") {
    if (!state.share.post) return;
    window.location.href = mailtoUrl({ subject: state.share.subject, body: state.share.post });
  }
}

function noteShared(share) {
  if (!share?.id) return;
  void recordEvent("upgrade_shared", {
    host: pageHost(),
    style: upgrade.style,
    shareId: share.id,
  });
}

async function afterUpgrade(data) {
  const host = pageHost();
  const style = upgrade.style;
  void recordEvent("upgrade_shown", {
    host,
    title: pageTitle(),
    style,
    scoreBefore: data.scoreBefore,
    scoreAfter: data.scoreAfter,
    fixes: (Array.isArray(data.changes) ? data.changes : []).slice(0, 2).map((change) => change.title).filter(Boolean),
    html: data.html,
  });
  updateScoreCard({
    host,
    before: data.scoreBefore,
    after: data.scoreAfter,
    style: upgrade.style,
    fixes: (Array.isArray(data.changes) ? data.changes : []).slice(0, 2).map((change) => change.title),
  });
  try {
    const session = await getSession();
    if (!session) return;
    const saved = await accountRpc("upl_save_upgrade", {
      p_host: host,
      p_style: style,
      p_before: data.scoreBefore,
      p_after: data.scoreAfter,
      p_html: data.html,
      p_share_id: upgrade.share?.id || null,
    });
    if (saved?.ok && state.planUsage) {
      state.planUsage.used = saved.used;
      state.planUsage.limit = saved.limit;
      state.planUsage.remaining = saved.remaining;
      renderPlan();
    }
  } catch {
    // An account save must never block the upgrade.
  }
}

async function afterDownload() {
  const data = upgrade.data;
  if (!data) return;
  const host = pageHost();
  const style = upgrade.style;
  void recordEvent("download", { host, style, tookUpgrade: true });
  try {
    const session = await getSession();
    if (!session) return;
    await accountRpc("upl_save_download", {
      p_host: host,
      p_style: style,
      p_html: data.html,
    });
  } catch {
    // The file is already on its way; the extra copy is best effort.
  }
}

let renderRun = 0;

async function render(data, cached = false) {
  const run = (renderRun += 1);
  state.data = data;
  fillUpgradeForm(data);
  const score = Number(data.score) || 0;
  const tier = scoreTier(score);

  if (els.host.length) {
    els.host.forEach((node) => {
      node.textContent = data.host || hostOf(data.url);
    });
  }
  if (els.score) {
    els.score.textContent = String(score);
    initCountUp(els.score);
    els.score.dataset.tier = tier;
  }
  if (els.summary) els.summary.textContent = summaryText(data);
  renderMeta(data);
  await renderFindings(data.findings);
  if (run !== renderRun) return;
  renderChecksSoon(data);
  updateScoreCard({
    host: data.host || hostOf(data.url),
    before: Number(data.score) || 0,
    after: null,
  });
  state.best = null;
  for (const finding of Array.isArray(data.findings) ? data.findings : []) {
    offerFinding(finding.id, findingText(finding).title);
  }
  refreshShare();
  show("result");
  renderPlan();
  renderResearch();
  if (!cached) {
    rememberCheck(data);
    void afterCheck(data, score);
  } else {
    updateSaveLine(null);
  }
  progressStop();
  document.title = `${data.host || hostOf(data.url)} — ${score}/100 · Uplift`;
  onceInView(els.ring, () => drawRing(score));
  if (!jobResumed) {
    jobResumed = true;
    resumeUpgradeJob();
  }
}

/** Text that depends on the language, repainted in place. */
function rememberCheck(data) {
  const host = data.host || hostOf(data.url);
  const checkedAt = data.checkedAt || new Date().toISOString();
  const saved = saveCheck({
    host,
    url: data.url || state.url,
    score: Number(data.score) || 0,
    style: data.style || upgrade.style || "brand",
    checkedAt,
  });
  updateSaveLine(saved);
  try {
    localStorage.setItem("uplift:last-check", JSON.stringify({
      host,
      url: data.url || state.url,
      score: Number(data.score) || 0,
      metrics: data.metrics || {},
      engine: data.engine || "",
      summary: summaryText(data),
      findings: Array.isArray(data.findings) ? data.findings.slice(0, 8) : [],
      checkedAt,
    }));
  } catch {
    // A full or private storage must not stop the live result.
  }
}

async function showCachedCheck() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem("uplift:last-check") || "null");
  } catch {
    saved = null;
  }
  if (!saved || (!saved.host && !saved.url)) return false;
  await render(saved, true);
  const note = document.createElement("p");
  note.className = "offline-note glass";
  note.setAttribute("role", "status");
  note.textContent = t("error.offlineSaved");
  els.result?.prepend(note);
  announce(note.textContent);
  return true;
}

let relocalizeRun = 0;

async function relocalize() {
  const run = (relocalizeRun += 1);
  const lang = getLang();
  if (lang !== "en" && lang !== "de" && !TABLES.findings[lang]) {
    await loadWords();
    // A cold language pack lands on the next paint; ready words rebuild at once.
    await paintFirst();
    if (run !== relocalizeRun) return;
  }
  if (state.data) {
    if (els.summary) els.summary.textContent = summaryText(state.data);
    renderMeta(state.data);
    await renderFindings(state.data.findings);
    if (run !== relocalizeRun) return;
    renderChecksSoon(state.data);
    state.best = null;
    for (const finding of Array.isArray(state.data.findings) ? state.data.findings : []) {
      offerFinding(finding.id, findingText(finding).title);
    }
    refreshShare();
    if (state.saved !== null) updateSaveLine(state.saved);
  }
  if (upgrade.data) {
    renderSummary(upgrade.data);
    renderChanges(upgrade.data.changes);
    renderReady(upgrade.data.html);
    if (els.upgradeEngine) els.upgradeEngine.textContent = engineLine(upgrade.data);
  }
  renderPlan();
  renderResearch();
  applyPlanGates();
}
document.addEventListener("uplift:lang", relocalize);

async function run(url) {
  const runId = (state.checkRun += 1);
  renderRun += 1;
  relocalizeRun += 1;
  state.url = url;
  state.data = null;
  updateSaveLine(null);
  stopUpgrade();
  upgrade.data = null;
  upgrade.style = categoryStyle(readCategory()) || "brand";
  upgrade.restored = false;
  const styleGroup = document.querySelector("[data-preview-styles]");

  // A second URL check aborts the first fetch at once.
  state.controller?.abort();
  state.controller = null;
  await paintFirst(() => {
    if (styleGroup) styleGroup.hidden = false;
    upgradeView("start");
    if (els.host.length) els.host.forEach((node) => (node.textContent = hostOf(url)));
    show("loading");
    progressStart();
    announce(t("result.loading"));
  });
  if (runId !== state.checkRun) return;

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

    if (runId !== state.checkRun || state.controller !== controller) return;
    if (!response.ok || !payload?.ok) {
      showError(payload?.error?.message || t("error.message"));
      return;
    }
    await render(payload);
  } catch (error) {
    if (runId !== state.checkRun || state.controller !== controller) return;
    const offline = navigator.onLine === false || error?.name === "TypeError";
    if (offline && (await showCachedCheck())) return;
    showError(
      offline ? t("error.offline") : error?.name === "AbortError" ? t("error.slow") : t("error.network"),
      offline ? t("error.offlineHint") : t("error.hint"),
    );
  } finally {
    window.clearTimeout(timeout);
    if (state.controller === controller) state.controller = null;
  }
}

function go(value) {
  const clean = String(value || "").trim();
  if (!clean) return;
  const hash = `#${withCategory(`u=${encodeURIComponent(clean)}`, readCategory())}`;
  if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
  run(clean);
}

els.upgradeForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  const button = event.submitter || els.upgradeGo;
  // The press answers at once: the button shows it is busy, then the work runs.
  void paintFirst(() => {
    if (button) {
      button.setAttribute("aria-busy", "true");
      button.dataset.pressed = "true";
    }
  }).then(() => startUpgrade());
});
els.upgradeSkip?.addEventListener("click", () => startUpgrade(null));
els.upgradeRetry?.addEventListener("click", retryUpgrade);
els.upgradeOld?.addEventListener("click", () => void startUpgrade(upgrade.answers, { old: true }));
els.upgradeLast?.addEventListener("click", downloadLastGood);
els.downloadOriginal?.addEventListener("click", downloadOriginal);
els.restoreOriginal?.addEventListener("click", restoreOriginal);
els.upgradeDownload?.addEventListener("click", downloadUpgrade);
els.upgradeCopy?.addEventListener("click", copyUpgrade);
els.badgeCopy?.addEventListener("click", () => void copyBadge());
els.shareButtons.forEach((button) => {
  const kind = button.getAttribute("data-share");
  button.addEventListener("click", () => {
    if (kind === "link" || kind === "post" || kind === "line") void copyShare(kind, button);
    else openShare(kind);
  });
});
els.keepUpgrade?.addEventListener("click", () => {
  if (!upgrade.data?.html) return;
  try {
    sessionStorage.setItem("uplift:keep:html", upgrade.data.html);
    window.location.href = "/keep";
  } catch {
    announce(t("freeKeep.error"));
  }
});
els.publishUpgrade?.addEventListener("click", () => {
  if (!upgrade.data?.html) return;
  openPublish({
    html: upgrade.data.html,
    title: hostOf(state.url),
    suggested: hostOf(state.url),
    host: hostOf(state.url),
  });
});
els.publishAnyway?.addEventListener("click", () => els.publishUpgrade?.click());
els.previewRegenerate?.addEventListener("click", startUpgrade);
els.previewDownload?.addEventListener("click", downloadUpgrade);
els.previewCopy?.addEventListener("click", copyUpgrade);
els.previewOpen?.addEventListener("click", openFullSite);
els.previewFull?.addEventListener("click", toggleFullPreview);
els.previewDevices.forEach((button) => {
  button.addEventListener("click", () => setPreviewDevice(button.getAttribute("data-preview-device")));
});
document.addEventListener("fullscreenchange", () => {
  const on = document.fullscreenElement === els.preview;
  els.previewFull?.setAttribute("aria-pressed", on ? "true" : "false");
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && els.preview?.classList.contains("is-expanded")) {
    els.preview.classList.remove("is-expanded");
  }
});
setPreviewDevice("phone");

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

upgrade.answers = lastGood()?.answers || readSavedAnswers();
fillUpgradeForm(state.data);

void refreshPlan();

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
