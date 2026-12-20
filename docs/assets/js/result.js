// Uplift — result screen. Reads the address from the URL hash, calls the
// audit function, renders the score and the findings. No keys, no model.
import { ANALYZE_ENDPOINT, VERSION } from "./config.js?v=1.51.0";
import { startCraft } from "./craft.js?v=1.51.0";
import { afterPaint, paintFirst } from "./paint.js?v=1.51.0";
import { sharePage } from "../../lib/share.js?v=1.51.0";
import { shareLine, sharePost, shareSubject } from "./share-text.js?v=1.51.0";
import { copyText, flashCopied, mailtoUrl, publicResultUrl, whatsappUrl } from "./share.js?v=1.51.0";
import { rankOf } from "./rank.js?v=1.51.0";
import { categoryFromSearch, categoryStyle, withCategory } from "./categories.js?v=1.51.0";
import "./support.js?v=1.51.0";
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
} from "./ui.js?v=1.51.0";
import { fitCompare, initAllCompare } from "./slider.js?v=1.51.0";
import { initCountUp, initPageLife } from "./live.js?v=1.51.0";
import { generateUpgrade, getUpgradeJob, jobUnavailable, startUpgradeJob, stepUpgradeJob } from "../../lib/upgrade.js?v=1.51.0";
import { clearStoredJob, loadStoredJob, runJobLoop, saveStoredJob, stepLabelKey } from "../../lib/upgrade-job.js?v=1.51.0";
import {
  barPercent,
  progressLine,
  runUpgradeSteps,
} from "../../lib/upgrade-progress.js?v=1.51.0";
import { openPublish } from "./publish.js?v=1.51.0";
import { readyReport } from "./ready-check.js?v=1.51.0";
import { accessibilityLine, upgradeSummary } from "./upgrade-summary.js?v=1.51.0";
import { renderKeptCard } from "./kept-card.js?v=1.51.0";
import { badgeAlt, badgeLine } from "./badge.js?v=1.51.0";
import { speedChip } from "./speed.js?v=1.51.0";
import { saveCheck } from "./mine-store.js?v=1.51.0";
import { accountRpc, getSession } from "./auth.js?v=1.51.0";
import { canUse, normalizePlan, researchChecklist, researchLinks, remaining, usageLine } from "./plans.js?v=1.0.0";
import { initPageView, recordEvent } from "./stats.js?v=1.51.0";
import { initSettings } from "./settings.js?v=1.51.0";
import { enrichPreview, isThinAudit, PREVIEW_INTERACTIVE_CSS } from "./preview-demo.js?v=1.51.0";
import {
  actionSummaryText,
  actionText,
  changeText,
  findingText,
  getLang,
  initLanguage,
  setFindingTables,
  severityLabels,
  summaryText,
  t,
  translationsReady,
} from "./i18n.js?v=1.51.0";
import {
  PHONE_PROBLEM_CAP,
  categoryLabel,
  notCheckedText,
  passFindings,
  passesHeading,
  problemItems,
  setAuditWords,
  showAllText,
  verdictLabel,
  verdictText,
} from "./verdict.js?v=1.51.0";

const q = (sel) => document.querySelector(sel);


const els = {
  loading: q("[data-loading]"),
  result: q("[data-result]"),
  error: q("[data-error]"),
  errorTitle: q("[data-error-title]"),
  errorMessage: q("[data-error-message]"),
  errorHint: q("[data-error-hint]"),
  retry: q("[data-retry]"),
  errorForm: q("[data-error-form]"),
  host: document.querySelectorAll("[data-host]"),
  score: q("[data-score]"),
  summary: q("[data-summary]"),
  meta: q("[data-meta]"),
  verdictLabel: q("[data-verdict-label]"),
  verdictText: q("[data-verdict-text]"),
  passes: q("[data-passes]"),
  passesTitle: q("[data-passes-title]"),
  passesList: q("[data-passes-list]"),
  findings: q("[data-findings]"),
  notChecked: q("[data-not-checked]"),
  a11y: q("[data-a11y]"),
  template: q("[data-template]"),
  phone: q("[data-phone]"),
  scoreCard: q("[data-score-card]"),
  badge: q("[data-badge-box]"),
  badgeImg: q("[data-badge-img]"),
  badgeCode: q("[data-badge-code]"),
  badgeCopy: q("[data-badge-copy]"),
  badgeStatus: q("[data-badge-status]"),
  share: q("[data-share-row]"),
  sharePost: q("[data-share-post]"),
  shareLine: q("[data-share-line]"),
  shareLineBox: q("[data-share-line-box]"),
  story: q("[data-story-card]"),
  shareStatus: q("[data-share-status]"),
  shareButtons: [...document.querySelectorAll("[data-share]")],
  saveLine: q("[data-save-line]"),
  saveText: q("[data-save-text]"),
  saveLink: q("[data-save-link]"),
  ogTitle: q("[data-og-title]"),
  ogDescription: q("[data-og-description]"),
  twitterTitle: q('meta[name="twitter:title"]'),
  twitterDescription: q('meta[name="twitter:description"]'),
  clean: q("[data-clean]"),
  checked: q("[data-checked]"),
  announce: q("[data-announce]"),
  ring: q("[data-ring]"),
  planLine: q("[data-plan-line]"),
  planText: q("[data-plan-text]"),
  planLink: q("[data-plan-link]"),
  research: q("[data-research]"),
  researchList: q("[data-research-list]"),
  rLinks: q("[data-research-links]"),
  researchLede: q("[data-research-lede]"),
  codeNote: q("[data-code-note]"),
  upStart: q("[data-upgrade-start]"),
  upForm: q("[data-upgrade-form]"),
  upgradeSkip: q("[data-upgrade-skip]"),
  features: q("[data-features]"),
  featuresList: q("[data-features-list]"),
  featuresNote: q("[data-features-note]"),
  fill: q("[data-fill]"),
  fillScreens: q("[data-fill-screens]"),
  fillEmpty: q("[data-fill-empty]"),
  fillNote: q("[data-fill-note]"),
  upProgress: q("[data-upgrade-progress]"),
  upgradeStep: q("[data-upgrade-step]"),
  upgradeBar: q("[data-upgrade-bar]"),
  upNote: q("[data-upgrade-save-note]"),
  upgradeCraft: q("[data-upgrade-craft]"),
  upgradeError: q("[data-upgrade-error]"),
  upErr: q("[data-upgrade-error-msg]"),
  upgradeGo: q("[data-upgrade-go]"),
  upRetry: q("[data-upgrade-retry]"),
  upgradeOld: q("[data-upgrade-old]"),
  upResult: q("[data-upgrade-result]"),
  upgradeBeforeFrame: q("[data-upgrade-before-frame]"),
  upgradeAfterFrame: q("[data-upgrade-frame]"),
  upBefore: q("[data-upgrade-before]"),
  upAfter: q("[data-upgrade-after]"),
  engine: q("[data-upgrade-engine]"),
  upSum: q("[data-upgrade-summary]"),
  sumKept: q("[data-upgrade-summary-kept]"),
  sumChanges: q("[data-upgrade-summary-changes]"),
  upChanges: q("[data-upgrade-changes]"),
  keptCard: q("[data-kept-card]"),
  keptTitle: q("[data-kept-title]"),
  keptAll: q("[data-kept-all]"),
  keptList: q("[data-kept-list]"),
  ready: q("[data-ready-card]"),
  readyTitle: q("[data-ready-title]"),
  readyStatus: q("[data-ready-status]"),
  readyList: q("[data-ready-list]"),
  publishAnyway: q("[data-publish-anyway]"),
  upCopy: q("[data-upgrade-copied]"),
  upgradeNote: q("[data-upgrade-note]"),
  qualityKept: q("[data-quality-kept]"),
  qImages: q("[data-quality-images]"),
  qualityScore: q("[data-quality-score]"),
  qualityPhone: q("[data-quality-phone]"),
  qualityJs: q("[data-quality-js]"),
  qualitySpeed: q("[data-quality-speed]"),
  qualityA11y: q("[data-quality-a11y]"),
  speed: q("[data-speed-chip]"),
  identity: q("[data-identity]"),
  identitySwatches: q("[data-identity-swatches]"),
  idFonts: q("[data-identity-fonts]"),
  idLogo: q("[data-identity-logo]"),
  idContrast: q("[data-identity-contrast]"),
  identityBlocks: q("[data-identity-blocks]"),
  idBlocksRow: q("[data-identity-blocks-row]"),
  downloadOriginal: q("[data-download-original]"),
  restoreOriginal: q("[data-restore-original]"),
  note: q("[data-restore-note]"),
  upLast: q("[data-upgrade-last]"),
  keepUpgrade: q("[data-keep-upgrade]"),
  upDownload: q("[data-upgrade-download]"),
  upCpy: q("[data-upgrade-copy]"),
  publishUpgrade: q("[data-publish-upgrade]"),
  pv: q("[data-preview]"),
  previewStage: q("[data-preview-stage]"),
  previewFrame: q("[data-preview-frame]"),
  previewIframe: q("[data-preview-iframe]"),
  previewScore: q("[data-preview-score]"),
  pvHint: q("[data-preview-hint]"),
  fullOpen: q("[data-preview-open]"),
  previewFull: q("[data-preview-full]"),
  previewDevices: [...document.querySelectorAll("[data-preview-device]")],
  previewStyles: [...document.querySelectorAll("[data-preview-style]")],
  previewRegenerate: q("[data-preview-regenerate]"),
  pvDownload: q("[data-preview-download]"),
  previewCopy: q("[data-preview-copy]"),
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
const TABLES = { findings: {}, changes: {}, summaries: {}, actions: {} };
async function loadWords() {
  const lang = getLang();
  if (lang === "en" || TABLES.findings[lang]) return;
  const words = await import(`./i18n-findings-${lang}.js?v=1.51.0`);
  Object.assign(TABLES.findings, words.FINDINGS_MORE);
  Object.assign(TABLES.changes, words.CHANGES_MORE);
  Object.assign(TABLES.summaries, words.SUMMARIES_MORE);
  if (words.ACTIONS_MORE) Object.assign(TABLES.actions, words.ACTIONS_MORE);
  if (words.AUDIT_MORE) {
    for (const [code, pack] of Object.entries(words.AUDIT_MORE)) setAuditWords(code, pack);
  }
  setFindingTables(TABLES);
}
const WAIT_KEYS = ["upgrade.step.read", "upgrade.step.facts", "upgrade.step.write", "upgrade.step.save"];
const upgrade = { data: null, baseHtml: "", style: "brand", loading: false, controller: null, share: null, restored: false, answers: null };
function makeProgress(craft, startedAt) {
  let waitIndex = 0;
  let serverElapsed = 0;
  let streamPercent = 0;
  const setStream = (index, percent) => {
    waitIndex = index;
    streamPercent = Math.max(streamPercent, percent);
  };
  const paint = (job) => {
    if (job?.step) {
      waitIndex = job.status === "done" || job.step === "save" ? 3 : job.step === "write" ? Math.min(3, 1 + Math.floor((Date.now() - startedAt) / 6000)) : 0;
    }
    craft.stage(waitIndex);
    if (job && Number.isFinite(job.elapsedMs)) serverElapsed = job.elapsedMs;
    if (job && Number.isFinite(job.progress?.percent)) {
      streamPercent = Math.max(streamPercent, Number(job.progress.percent));
    }
    const elapsed = Math.max(serverElapsed, Date.now() - startedAt);
    const percent = Math.max(barPercent(elapsed), Math.min(92, streamPercent));
    if (els.upgradeStep) els.upgradeStep.textContent = progressLine(t(WAIT_KEYS[waitIndex]), elapsed);
    if (els.upgradeBar) els.upgradeBar.style.width = `${percent}%`;
  };
  return { paint, setStream, save: () => (waitIndex = 3) };
}
const LAST_GOOD = "uplift:last-upgrade";
const ANSWERS_KEY = "uplift:upgrade-answers";
const preview = { device: "phone", hintTimer: 0 };
let leaveCheck;
let leaveUpgrade;

initLanguage();
await loadWords();
void initSettings();
initTheme();
initPageView();
initReveal();
void translationsReady().then(() => initPageLife({ words: q("[data-words]") }));
initWaitlist();
initAllCompare();
initStyles();
initAura();
initMagnetic();
registerServiceWorker();

function readHash() {
  const raw = location.hash.replace(/^#/, "");
  const fromHash = new URLSearchParams(raw).get("u");
  if (fromHash) return fromHash;
  return new URLSearchParams(location.search).get("u") || "";
}

function readCategory() {
  const raw = location.hash.replace(/^#/, "");
  return categoryFromSearch(raw) || categoryFromSearch(location.search);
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
  if (els.retry) els.retry.hidden = els.retry.disabled = false;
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
  for (const button of [els.upDownload, els.upCpy, els.pvDownload, els.previewCopy]) {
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
  if (els.rLinks) {
    els.rLinks.replaceChildren(...links.map((item) => {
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
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  const center = size / 2;
  const radius = center - 2;
  const start = -Math.PI / 2;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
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

function actionCard(raw) {
  const finding = actionText(raw);
  const article = document.createElement("article");
  article.className = "finding action-finding";
  article.dataset.actionId = finding.id;
  article.dataset.status = finding.status;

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
  article.append(top, why);

  if (finding.status === "fail" && finding.fix) {
    const fix = document.createElement("p");
    fix.className = "finding__fix";
    const label = document.createElement("b");
    label.textContent = t("result.fix");
    fix.append(label, document.createTextNode(finding.fix));
    article.append(fix);
  }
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
      console.warn(url, error);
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
  const blocks = [q(".result-actions")].filter(Boolean);
  const run = () => {
    checksStarted = true;
    void afterPaint().then(runChecksNow);
  };
  const start = () => {
    clearTimeout(checksDelay);
    window.removeEventListener("scroll", bump);
    removeEventListener("pointerdown", bump);
    removeEventListener("keydown", bump);
    if (checksStarted) return;
    run();
  };
  const bump = () => {
    clearTimeout(checksDelay);
    checksDelay = window.setTimeout(start, 700);
  };
  const arrive = () => {
    window.addEventListener("scroll", bump, { passive: true });
    addEventListener("pointerdown", bump, { passive: true });
    addEventListener("keydown", bump);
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

function renderVerdict(data) {
  const lang = getLang();
  if (els.verdictLabel) els.verdictLabel.textContent = verdictLabel(lang);
  if (els.verdictText) {
    els.verdictText.textContent = verdictText(data, lang, (item) =>
      item.kind === "action" ? actionText(item.raw).title : findingText(item.raw).title);
  }
}

function renderPasses(actions) {
  if (!els.passes || !els.passesList) return;
  const passes = passFindings(actions);
  if (!passes.length) {
    els.passes.hidden = true;
    els.passesList.replaceChildren();
    return;
  }
  if (els.passesTitle) els.passesTitle.textContent = passesHeading(getLang());
  const items = passes.map((raw) => {
    const finding = actionText(raw);
    const item = document.createElement("li");
    item.className = "pass-item";
    item.dataset.actionId = finding.id || "";
    const mark = document.createElement("span");
    mark.className = "pass-item__mark";
    mark.setAttribute("aria-hidden", "true");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "m4 12 5 5L20 6");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2");
    svg.append(path);
    mark.append(svg);
    const body = document.createElement("div");
    body.className = "pass-item__body";
    const title = document.createElement("b");
    title.className = "pass-item__title";
    title.textContent = finding.title;
    const why = document.createElement("span");
    why.className = "pass-item__why";
    why.textContent = finding.why;
    body.append(title, why);
    item.append(mark, body);
    return item;
  });
  els.passesList.replaceChildren(...items);
  els.passes.hidden = false;
}

function renderNotChecked() {
  if (els.notChecked) els.notChecked.textContent = notCheckedText(getLang());
}

async function renderFindings(findings, actions = null) {
  if (!els.findings) return;
  const run = (findingsRun += 1);
  els.findings.replaceChildren();
  els.findings.classList.remove("is-expanded");
  const list = Array.isArray(findings) ? findings : [];
  const actionList = Array.isArray(actions?.findings) ? actions.findings : [];
  const items = problemItems(actions, list);
  if (actionList.length) {
    const intro = document.createElement("p");
    intro.className = "action-summary";
    intro.dataset.actionSummary = "";
    intro.textContent = actionSummaryText(actions);
    els.findings.append(intro);
  }

  if (els.clean) els.clean.hidden = items.length > 0;

  const groups = [];
  for (const item of items) {
    let group = groups.find((entry) => entry.category === item.category);
    if (!group) {
      group = { category: item.category, items: [] };
      groups.push(group);
    }
    group.items.push(item);
  }

  let problemIndex = 0;
  for (const group of groups) {
    const section = document.createElement("section");
    section.className = "severity-group problem-group";
    section.dataset.category = group.category;
    const head = document.createElement("h3");
    head.className = "severity-head";
    const dot = document.createElement("span");
    dot.className = "severity-head__dot";
    dot.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.textContent = categoryLabel(group.category, getLang());
    const count = document.createElement("span");
    count.className = "severity-head__count";
    count.textContent = String(group.items.length);
    head.append(dot, text, count);

    const cards = document.createElement("div");
    cards.style.display = "grid";
    cards.style.gap = "12px";
    for (const item of group.items) {
      if (run !== findingsRun) return;
      const card = item.kind === "action" ? actionCard(item.raw) : findingCard(item.raw);
      card.classList.add("problem-item");
      card.dataset.problemIndex = String(problemIndex);
      if (problemIndex >= PHONE_PROBLEM_CAP) card.classList.add("problem-extra");
      cards.append(card);
      problemIndex += 1;
    }
    if (run !== findingsRun) return;
    section.append(head, cards);
    els.findings.append(section);
  }

  if (items.length > PHONE_PROBLEM_CAP) {
    const more = document.createElement("button");
    more.type = "button";
    more.className = "btn btn--quiet problems-more";
    more.dataset.problemsMore = "";
    more.setAttribute("aria-expanded", "false");
    more.textContent = showAllText(items.length, getLang());
    more.addEventListener("click", () => {
      els.findings.classList.add("is-expanded");
      more.setAttribute("aria-expanded", "true");
      more.hidden = true;
    });
    els.findings.append(more);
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
  if (!els.pvHint) return;
  els.pvHint.textContent = message;
  els.pvHint.dataset.state = "on";
  clearTimeout(preview.hintTimer);
  preview.hintTimer = setTimeout(() => {
    if (!els.pvHint) return;
    els.pvHint.textContent = t("preview.hint");
    delete els.pvHint.dataset.state;
  }, 5200);
}

function previewReducedMotion() {
  try {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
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
      else setTimeout(updateChrome, 16);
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
  if (!els.pv) return;
  if (document.fullscreenElement) return;
  try {
    if (els.pv.requestFullscreen) await els.pv.requestFullscreen();
    else els.pv.classList.add("is-expanded");
  } catch {
    els.pv.classList.add("is-expanded");
  }
  els.pv.scrollIntoView({ block: "start", behavior: "smooth" });
}

async function openFullSite() {
  const html = upgrade.data?.html;
  if (!html) return;
  const existing = upgrade.share?.html === html ? upgrade.share.url : "";
  if (existing) {
    window.open(existing, "_blank", "noopener");
    showPreviewHint(t("preview.shareReady"));
    return;
  }
  // The button and hint answer on this paint; the tab and share request follow.
  if (els.fullOpen) els.fullOpen.disabled = true;
  showPreviewHint(t("preview.open"));
  await paintFirst();
  try {
    const share = await sharePage(html);
    upgrade.share = { html, ...share };
    noteShared(share);
    window.open(share.url, "_blank", "noopener");
    showPreviewHint(t("preview.shareReady"));
  } catch (error) {
    await showPreviewFullscreen();
    showPreviewHint(t("preview.shareFallback"));
    announce(error?.message || t("preview.shareFallback"));
  } finally {
    if (els.fullOpen) els.fullOpen.disabled = false;
  }
}

async function toggleFullPreview() {
  if (!els.pv) return;
  const inPage = els.pv.classList.contains("is-expanded");
  try {
    if (inPage) els.pv.classList.remove("is-expanded");
    else if (document.fullscreenElement) await document.exitFullscreen?.();
    else if (els.pv.requestFullscreen) await els.pv.requestFullscreen();
    else els.pv.classList.add("is-expanded");
  } catch {
    els.pv.classList.toggle("is-expanded", !inPage);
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
  if (!q(`[data-preview-style="${key}"]`)) return;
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
    setTimeout(applyPreview, 120);
  } else {
    applyPreview();
  }
  document.querySelectorAll("[data-style][aria-pressed], [data-preview-style][aria-pressed]").forEach((button) => {
    const value = button.getAttribute("data-style") || button.getAttribute("data-preview-style");
    button.setAttribute("aria-pressed", value === key ? "true" : "false");
  });
  if (!silent) {
    const label = q(`[data-style="${key}"] .style-option__name`)?.textContent || key;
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
    setTimeout(measureFill, 300);
  });
  els.previewStyles.forEach((button) => {
    button.addEventListener("click", () => applyStyle(button.getAttribute("data-preview-style")));
  });
}

function upgradeView(view) {
  if (els.upStart) els.upStart.hidden = view !== "start";
  if (els.upProgress) els.upProgress.hidden = view !== "progress";
  if (els.upgradeError) els.upgradeError.hidden = view !== "error";
  if (els.upResult) els.upResult.hidden = view !== "result";
  if (view === "error" && els.upRetry) els.upRetry.hidden = els.upRetry.disabled = false;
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

function paintAccessibility(data) {
  const node = els.qualityA11y;
  if (!node) return;
  const line = accessibilityLine(data?.accessibility, t);
  node.textContent = line;
  const item = node.closest("li");
  if (item) item.hidden = !line;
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
  if (els.qImages) els.qImages.textContent = imagesTotal ? `${imagesKept} / ${imagesTotal}` : String(imagesKept);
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
  if (els.speed) {
    els.speed.textContent = speedChip(
      data.quality?.firstPaintBefore ?? data.firstPaintBefore,
      data.quality?.firstPaintAfter ?? data.firstPaintAfter,
      t("speed.faster"),
    );
    els.speed.hidden = !els.speed.textContent;
  }
  paintAccessibility(data);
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
  if (els.idFonts) {
    els.idFonts.textContent = heading || body
      ? `${heading || body}${body && heading && body !== heading ? ` · ${body}` : ""}`
      : t("identity.system");
  }
  if (els.idLogo) {
    els.idLogo.textContent = identity.logo?.src || t("identity.none");
    els.idLogo.title = identity.logo?.src || "";
  }
  if (els.idBlocksRow && els.identityBlocks) {
    const list = Array.isArray(widgets) ? widgets : [];
    els.idBlocksRow.hidden = !list.length;
    els.identityBlocks.textContent = list.length ? list.map((kind) => t(`blocks.${kind}`)).join(", ") : "—";
  }
  if (els.idContrast) {
    const c = identity.contrast || {};
    els.idContrast.textContent = t("identity.contrast").replace("{ratio}", String(c.inkBg ?? ""));
    els.idContrast.dataset.pass = c.aa ? "yes" : "no";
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
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function downloadOriginal() {
  const html = upgrade.data?.beforeHtml;
  if (!html) return;
  const name = `original-${(pageHost() || "page").replace(/[^a-z0-9.-]+/gi, "-")}.html`;
  saveBlob(html, name);
  if (els.note) els.note.textContent = t("keep.downloaded");
  announce(t("keep.downloaded"));
}

function restoreOriginal() {
  const html = upgrade.data?.beforeHtml;
  if (!html) return;
  upgrade.restored = true;
  if (els.upgradeAfterFrame) els.upgradeAfterFrame.srcdoc = html;
  if (els.previewIframe) els.previewIframe.srcdoc = html;
  if (els.note) els.note.textContent = t("keep.restored");
  announce(t("keep.restored"));
}

function downloadLastGood() {
  const saved = lastGood();
  if (!saved) return;
  saveBlob(saved.html, `uplift-${(saved.host || "page").replace(/[^a-z0-9.-]+/gi, "-")}.html`);
  announce(t("upgrade.lastSaved"));
}

function renderSummary(data) {
  if (!els.upSum) return;
  const summary = upgradeSummary(data, getLang());
  if (els.sumKept) {
    els.sumKept.textContent = summary.keptLine;
    els.sumKept.hidden = !summary.keptLine;
  }
  if (els.sumChanges) {
    els.sumChanges.textContent = summary.changesLine;
    els.sumChanges.hidden = !summary.changesLine;
  }
  els.upSum.hidden = summary.hidden;
}

function renderChanges(changes) {
  if (!els.upChanges) return;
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
  els.upChanges.replaceChildren(...items);
}

/** One calm local check on the page we built, before anyone publishes it. */
function renderReady(html) {
  if (!els.ready) return;
  if (!html) {
    els.ready.hidden = true;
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
  els.ready.dataset.state = report.ready ? "ready" : "not-ready";
  els.ready.hidden = false;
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
  const form = els.upForm;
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
  const form = els.upForm;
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

function renderKept() {
  if (!els.keptCard) return;
  const box = els.upForm?.querySelector('textarea[name="brief"]');
  const brief = upgrade.answers?.brief || box?.value || readSavedAnswers()?.brief || "";
  renderKeptCard(els.keptCard, {
    brief,
    html: upgrade.data?.html || "",
    lang: getLang(),
    box,
    onFix: (prompt) => {
      upgrade.answers = { ...(upgrade.answers || collectAnswers() || {}), brief: prompt };
      writeSavedAnswers(upgrade.answers);
      upgradeView("start");
      box?.focus({ preventScroll: true });
      box?.scrollIntoView({ block: "center" });
      announce(prompt);
    },
  });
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
  if (els.upBefore) els.upBefore.textContent = String(data.scoreBefore);
  if (els.upAfter) els.upAfter.textContent = String(data.scoreAfter);
  if (els.engine) els.engine.textContent = engineLine(data);
  if (els.upCopy) els.upCopy.textContent = "";
  if (els.note) els.note.textContent = "";
  upgrade.restored = false;
  paintQuality(data);
  renderFeatures(data.features);
  fillUpgradeForm(data);
  renderIdentity(data.identity, data.widgets);
  rememberGood(data);

  const styleGroup = q("[data-preview-styles]");
  if (styleGroup) styleGroup.hidden = data.mode === "ai";

  renderSummary(data);
  renderChanges(data.changes);
  renderReady(data.html);
  renderKept();
  upgradeView("result");
  if (els.upNote) els.upNote.hidden = true;
  const saving = save ? afterUpgrade(data) : Promise.resolve(null);
  // Both pictures now exist: turn the single frame into the real slider.
  requestAnimationFrame(() => initAllCompare());
  setTimeout(measureFill, 500);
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
  if (els.upRetry) els.upRetry.hidden = false;
  if (els.upgradeOld) els.upgradeOld.hidden = true;
  upgradeView("progress");
  progressStart();
  announce(t("upgrade.building"));
  const craft = startCraft(els.upgradeCraft, WAIT_KEYS.map(t));

  const controller = new AbortController();
  upgrade.controller = controller;
  const startedAt = Date.now();
  const progress = makeProgress(craft, startedAt);
  const paint = progress.paint;
  paint();
  const ticker = setInterval(() => {
    if (upgrade.controller === controller) paint();
  }, 1000);
  // The job stops itself at fifteen minutes; this cap waits a little longer.
  const timeout = setTimeout(() => controller.abort("timeout"), 900000);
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
              progress.setStream(stage === "repair" ? 3 : 2, stage === "repair" ? (done ? 90 : 86) : (done ? 82 : 45));
            } else if (stage === "done") {
              progress.setStream(3, 92);
            } else if (stage) {
              const base = stage === "styles" ? 22 : stage === "analyze" ? 30 : stage === "sections" ? 38 : 12;
              progress.setStream(stage === "sections" ? 1 : 0, done ? base + 6 : base);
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
        if (id === "save") progress.save();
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
      if (els.upNote) {
        els.upNote.textContent = t("upgrade.step.save.failed");
        els.upNote.hidden = false;
      }
      announce(t("upgrade.step.save.failed"));
      craft.done();
      progressStop();
      return;
    }
    const message = t(outcome.error?.name === "AbortError" ? "upgrade.step.write.tooLong" : "upgrade.step.write.failed");
    if (els.upErr) els.upErr.textContent = message;
    if (els.upLast) els.upLast.hidden = !lastGood();
    upgradeView("error");
    announce(message);
    craft.fail();
    progressStop();
  } catch (error) {
    if (upgrade.controller !== controller) return;
    const message = t(error?.name === "AbortError" ? "upgrade.step.write.tooLong" : "upgrade.error");
    if (els.upErr) els.upErr.textContent = message;
    if (els.upLast) els.upLast.hidden = !lastGood();
    upgradeView("error");
    announce(message);
    craft.fail();
    progressStop();
  } finally {
    clearInterval(ticker);
    clearTimeout(timeout);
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
      if (els.upNote) {
        els.upNote.textContent = t("upgrade.step.save.failed");
        els.upNote.hidden = false;
      }
    }
    return;
  }
  const capped = job?.status === "too_large";
  if (capped) clearStoredJob(sessionStorage);
  const step = job?.error?.step || job?.step || "write";
  const message = t(capped ? "upgrade.job.tooLarge" : stepLabelKey(step) === "upgrade.step.write" ? "upgrade.step.write.failed" : "upgrade.step.save.failed");
  if (els.upErr) els.upErr.textContent = message;
  if (els.upLast) els.upLast.hidden = !lastGood();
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
  const craft = startCraft(els.upgradeCraft, WAIT_KEYS.map(t));
  const startedAt = Date.now();
  const progress = makeProgress(craft, startedAt);
  const paint = progress.paint;
  paint();
  const controller = new AbortController();
  upgrade.controller = controller;
  const ticker = setInterval(() => {
    if (upgrade.controller === controller) paint();
  }, 1000);
  const timeout = setTimeout(() => controller.abort("timeout"), 900000);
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
    const message = t("upgrade.error");
    if (els.upErr) els.upErr.textContent = message;
    upgradeView("error");
    announce(message);
    craft.fail();
    progressStop();
  } finally {
    clearInterval(ticker);
    clearTimeout(timeout);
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
  if (temporary) setTimeout(() => URL.revokeObjectURL(url), 4000);
  if (els.upCopy) els.upCopy.textContent = t("upgrade.saved");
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
    if (els.upCopy) els.upCopy.textContent = t("upgrade.copied");
    announce(t("upgrade.copied"));
  } catch {
    if (els.upCopy) els.upCopy.textContent = t("upgrade.copyFail");
    announce(t("upgrade.copyFail"));
  }
}

function pageHost() {
  return state.data?.host || hostOf(state.url);
}

function pageTitle() {
  return state.data?.metrics?.title || state.data?.title || pageHost();
}

/** One line from the customer's brief, for the share description. */
function briefShareLine() {
  const raw = upgrade.answers?.brief || readSavedAnswers()?.brief || "";
  return raw.split(/\r?\n/).map((part) => part.trim()).find(Boolean) || "";
}

async function afterCheck(data, score) {
  const host = data.host || hostOf(state.url);
  await recordEvent("check", { host, scoreBefore: score, score });
  updateScoreCard({ host, before: Number(data.score) || 0, after: null });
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
  if (els.story) {
    const storyUrl = `${url}&shape=story`;
    els.story.href = storyUrl;
    els.story.setAttribute("download", `uplift-story-${cardHost.replace(/[^a-z0-9.-]/gi, "-")}.png`);
    fetch(storyUrl, { method: "HEAD" })
      .then((response) => {
        if (response.ok) els.story.hidden = false;
      })
      .catch(() => {});
  }
  const score = a !== null && b !== null ? `${b} → ${a} (+${Math.max(0, a - b)})` : `${a ?? b ?? 0}/100`;
  const shareTitle = `${pageTitle() || host} — Uplift`;
  const shareDescription = briefShareLine() || `${host}: ${score}/100 — Uplift.`;
  const shareMetas = [
    [els.ogTitle, shareTitle],
    [els.ogDescription, shareDescription],
    [els.twitterTitle, shareTitle],
    [els.twitterDescription, shareDescription],
  ];
  for (const [node, value] of shareMetas) node?.setAttribute("content", value);
  updateBadge({ host: cardHost, score: a ?? b });
}

let badgeToken = 0;

// The badge box appears only when the badge route has a real score on record.
function updateBadge({ host, score }) {
  if (!els.badge) return;
  const value = score === null || score === undefined || score === "" || !Number.isFinite(Number(score)) ? null : Math.round(Number(score));
  if (!host || value === null) {
    els.badge.hidden = true;
    return;
  }
  els.badge.hidden = true;
  const token = (badgeToken += 1);
  const url = `/badge?host=${encodeURIComponent(host)}&v=1`;
  const line = badgeLine({ origin: location.origin, resultUrl: state.url, host, score: value });
  if (!line) return;
  const show = () => {
    if (token !== badgeToken) return;
    els.badgeImg.src = url;
    els.badgeImg.alt = badgeAlt(value);
    els.badgeCode.textContent = line;
    els.badge.hidden = false;
  };
  const check = (attempt) => {
    fetch(url, { method: "HEAD" })
      .then((response) => {
        if (response.ok) show();
        else if (attempt < 2) setTimeout(() => check(attempt + 1), 1200 + attempt * 1200);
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
  if (!els.share) return;
  const value = Number(score);
  if (!host || !Number.isFinite(value)) {
    els.share.hidden = true;
    return;
  }
  const link = publicResultUrl({ origin: location.origin, url: state.url || host, lang: getLang() });
  const post = sharePost({ host, score: value, link, lang: getLang() });
  if (!link || !post) {
    els.share.hidden = true;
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
  els.share.hidden = false;
}

function updateSaveLine(saved) {
  state.saved = saved;
  if (!els.saveLine) return;
  els.saveLine.hidden = saved === null;
  if (saved === null) return;
  if (els.saveText) els.saveText.textContent = t(saved ? "result.saved" : "result.saveBlocked");
  if (els.saveLink) els.saveLink.hidden = !saved;
}

async function copyShare(kind, button) {
  const text = kind === "link" ? state.share.link : kind === "line" ? state.share.line : state.share.post;
  if (!text) return;
  const label = button?.querySelector("[data-share-label]") || button;
  const reset = t(kind === "link" ? "result.shareCopyLink" : kind === "line" ? "result.shareCopyLine" : "result.shareCopyPost");
  const say = (msg) => {
    flashCopied(label, msg, reset);
    if (els.shareStatus) els.shareStatus.textContent = msg;
    announce(msg);
  };
  say(t("result.shareCopied"));
  if (!(await copyText(text))) say(t("result.shareCopyError"));
}

function openShare(kind) {
  if (kind === "whatsapp") {
    if (!state.share.post) return;
    window.open(whatsappUrl(state.share.post), "_blank", "noopener");
    return;
  }
  if (kind === "email") {
    if (!state.share.post) return;
    location.href = mailtoUrl({ subject: state.share.subject, body: state.share.post });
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
  renderVerdict(data);
  renderPasses(data.actions);
  await renderFindings(data.findings, data.actions);
  renderNotChecked();
  if (run !== renderRun) return;
  renderChecksSoon(data);
  if (cached) {
    updateScoreCard({
      host: data.host || hostOf(data.url),
      before: Number(data.score) || 0,
      after: null,
    });
  }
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
  document.title = `${pageTitle() || data.host || hostOf(data.url)} — ${score}/100 · Uplift`;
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
      actions: data.actions || null,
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
  if (lang !== "en" && !TABLES.findings[lang]) {
    await loadWords();
    // A cold language pack lands on the next paint; ready words rebuild at once.
    await paintFirst();
    if (run !== relocalizeRun) return;
  }
  if (state.data) {
    if (els.summary) els.summary.textContent = summaryText(state.data);
    renderMeta(state.data);
    renderVerdict(state.data);
    renderPasses(state.data.actions);
    await renderFindings(state.data.findings, state.data.actions);
    renderNotChecked();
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
    renderKept();
    if (els.engine) els.engine.textContent = engineLine(upgrade.data);
  }
  renderPlan();
  renderResearch();
  applyPlanGates();
}
document.addEventListener("uplift:lang", relocalize);
document.addEventListener("uplift:leave", () => {
  if (state.controller) leaveCheck = 1, state.controller.abort();
  if (upgrade.controller) leaveUpgrade = 1, stopUpgrade();
});
document.addEventListener("uplift:restore", () => {
  if (leaveCheck) leaveCheck = 0, run(state.url);
  else refreshPlan(), state.data && relocalize();
  if (leaveUpgrade) {
    leaveUpgrade = 0;
    loadStoredJob(sessionStorage, state.url) ? resumeUpgradeJob() : startUpgrade(upgrade.answers);
  }
});

async function run(url) {
  const runId = (state.checkRun += 1);
  renderRun += 1;
  relocalizeRun += 1;
  state.url = url;
  if (els.errorForm) els.errorForm.elements.url.value = url;
  state.data = null;
  updateSaveLine(null);
  stopUpgrade();
  upgrade.data = null;
  if (els.keptCard) els.keptCard.hidden = true;
  upgrade.style = categoryStyle(readCategory()) || "brand";
  upgrade.restored = false;
  const styleGroup = q("[data-preview-styles]");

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
  const timeout = setTimeout(() => controller.abort(), 22000);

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
      const code = payload?.error?.code || "";
      showError(t(code === "TIMEOUT" ? "error.slow" : /EMPTY|BAD|SCHEME|CREDENTIAL|PRIVATE|TOO_LONG/.test(code) ? "error.noUrl" : "error.message"));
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
    clearTimeout(timeout);
    if (state.controller === controller) state.controller = null;
  }
}

function go(value) {
  const clean = String(value || "").trim();
  if (!clean) return;
  const hash = `#${withCategory(`u=${encodeURIComponent(clean)}`, readCategory())}`;
  if (location.hash !== hash) window.history.replaceState(null, "", hash);
  run(clean);
}

els.upForm?.addEventListener("submit", (event) => {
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
els.upRetry?.addEventListener("click", retryUpgrade);
els.upgradeOld?.addEventListener("click", () => void startUpgrade(upgrade.answers, { old: true }));
els.upLast?.addEventListener("click", downloadLastGood);
els.downloadOriginal?.addEventListener("click", downloadOriginal);
els.restoreOriginal?.addEventListener("click", restoreOriginal);
els.upDownload?.addEventListener("click", downloadUpgrade);
els.upCpy?.addEventListener("click", copyUpgrade);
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
    location.href = "/keep";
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
els.pvDownload?.addEventListener("click", downloadUpgrade);
els.previewCopy?.addEventListener("click", copyUpgrade);
els.fullOpen?.addEventListener("click", openFullSite);
els.previewFull?.addEventListener("click", toggleFullPreview);
els.previewDevices.forEach((button) => {
  button.addEventListener("click", () => setPreviewDevice(button.getAttribute("data-preview-device")));
});
document.addEventListener("fullscreenchange", () => {
  const on = document.fullscreenElement === els.pv;
  els.previewFull?.setAttribute("aria-pressed", on ? "true" : "false");
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && els.pv?.classList.contains("is-expanded")) {
    els.pv.classList.remove("is-expanded");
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
    const value = String(input?.value || "").trim();
    if (!value) {
      showError(t("error.noUrl"), t("error.noUrlHint"));
      return;
    }
    go(value);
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

addEventListener("hashchange", () => {
  const value = readHash();
  if (value && value !== state.url) go(value);
});
