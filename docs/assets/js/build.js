// Uplift — the builder screen. The browser only sees files and a score. The
// service role, the site key and the signed-out key stay on the server.
import { debounce, paintFirst } from "./paint.js?v=1.51.0";
import { VERSION } from "./config.js?v=1.51.0";
import { getSession } from "./auth.js?v=1.51.0";
import { initAura, initGlassLit, initTheme, registerServiceWorker } from "./ui.js?v=1.51.0";
import { addStrings, getLang, initLanguage, t, translationsReady } from "./i18n.js?v=1.51.0";
import { BUILD_EXTRA } from "./i18n-build-extra.js?v=1.51.0";

addStrings(BUILD_EXTRA);
import { openPublish } from "./publish.js?v=1.51.0";
import { initPageLife } from "./live.js?v=1.51.0";
import { readNdjson } from "../../lib/ndjson.js?v=1.51.0";
import { hydrateFirstScreen } from "./hydrate.js?v=1.51.0";
import { initSharpen } from "./sharpen.js?v=1.51.0";
import { startBuildWarmup } from "./build-warmup.js?v=1.51.0";
import { normaliseLegalDetails, prefillLegalDetails } from "../../../shared/legal-pages.js?v=1.51.0";
import { renderKeptCard } from "./kept-card.js?v=1.51.0";
import { bindPreviewLinks, resolvePreviewPage } from "./preview-links.js?v=1.51.0";

const API = "/build/api";
const PAGES = [
  ["index.html", "build.pageStart"],
  ["services.html", "build.pageServices"],
  ["about.html", "build.pageAbout"],
  ["contact.html", "build.pageContact"],
  ["impressum.html", "build.pageLegal"],
  ["datenschutz.html", "build.pagePrivacy"],
];
const EXAMPLES = {
  bakery: {
    en: "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders",
    de: "eine Bäckerei in Leipzig, dunkles Brot, geöffnet 6:30 bis 18:00, Vorbestellungen",
    es: "una panadería en Leipzig, pan oscuro, abierta de 6:30 a 18:00, encargos",
    fr: "une boulangerie à Leipzig, pain noir, ouverte de 6h30 à 18h00, commandes",
    tr: "Leipzig'te bir fırın, koyu ekmek, 6:30-18:00 açık, ön sipariş",
  },
  electrician: {
    en: "an electrician in Dresden, emergency call-outs, fair fixed prices",
    de: "ein Elektrobetrieb in Dresden, Notdienst, faire Festpreise",
    es: "un electricista en Dresde, urgencias, precios fijos justos",
    fr: "un électricien à Dresde, dépannage, prix fixes justes",
    tr: "Dresden'de bir elektrikçi, acil servis, adil sabit fiyatlar",
  },
  illustrator: {
    en: "an illustrator in Berlin, portraits and book covers, commissions",
    de: "eine Illustratorin in Berlin, Porträts und Buchcover, Auftragsarbeit",
    es: "una ilustradora en Berlín, retratos y portadas, encargos",
    fr: "une illustratrice à Berlin, portraits et couvertures, commandes",
    tr: "Berlin'de bir illüstratör, portreler ve kitap kapakları, siparişler",
  },
};

hydrateFirstScreen();

const els = {
  form: document.querySelector("[data-builder]"),
  brief: document.querySelector("#build-brief"),
  count: document.querySelector("[data-brief-count]"),
  styles: [...document.querySelectorAll("[data-style]")],
  seed: document.querySelector("#build-seed"),
  seedValue: document.querySelector("[data-seed-value]"),
  surprise: document.querySelector("[data-surprise]"),
  upload: document.querySelector("[data-upload]"),
  uploadName: document.querySelector("[data-upload-name]"),
  uploadClear: document.querySelector("[data-upload-clear]"),
  langs: [...document.querySelectorAll("[data-build-lang]")],
  submit: document.querySelector("[data-build-submit]"),
  submitLabel: document.querySelector("[data-build-submit-label]"),
  status: document.querySelector("[data-build-status]"),
  wait: document.querySelector("[data-build-wait]"),
  waitSlow: document.querySelector("[data-build-slow]"),
  note: document.querySelector("[data-build-note]"),
  result: document.querySelector("[data-result]"),
  score: document.querySelector("[data-build-score]"),
  pageTabs: document.querySelector("[data-page-tabs]"),
  devices: [...document.querySelectorAll("button[data-device]")],
  stage: document.querySelector("[data-preview-stage]"),
  iframe: document.querySelector("[data-preview-iframe]"),
  placeholders: document.querySelector("[data-placeholders]"),
  keptCard: document.querySelector("[data-kept-card]"),
  networkLine: document.querySelector("[data-network-line]"),
  searchLine: document.querySelector("[data-search-line]"),
  version: document.querySelector("[data-version]"),
  versionNote: document.querySelector("[data-version-note]"),
  changeForm: document.querySelector("[data-change-form]"),
  change: document.querySelector("#build-change"),
  changeSubmit: document.querySelector("[data-change-submit]"),
  changeStatus: document.querySelector("[data-change-status]"),
  download: document.querySelector("[data-download]"),
  publish: document.querySelector("[data-publish]"),
  relook: document.querySelector("[data-relook]"),
  lookStatus: document.querySelector("[data-look-status]"),
  rhythmLine: document.querySelector("[data-rhythm-line]"),
  mySites: document.querySelector("[data-my-sites]"),
  keep: document.querySelector("[data-keep]"),
  keepStatus: document.querySelector("[data-keep-status]"),
  keepDialog: document.querySelector("[data-keep-dialog]"),
  keepForm: document.querySelector("[data-keep-form]"),
  keepEmail: document.querySelector("#keep-email"),
  keepError: document.querySelector("[data-keep-error]"),
  keepClose: document.querySelector("[data-keep-close]"),
  legalDetails: document.querySelector("[data-legal-details]"),
  legalFields: Object.fromEntries([...document.querySelectorAll("[data-legal-field]")].map((input) => [input.getAttribute("data-legal-field"), input])),
};

const WAIT_STEP_KEYS = ["build.waitReading", "build.waitWords", "build.waitRestyle", "build.waitFast"];
const state = {
  style: "brand",
  lang: getLang(),
  seedTouched: false,
  image: null,
  build: null,
  versions: [],
  page: "index.html",
  device: "phone",
  busy: false,
  session: null,
  legalTouched: {},
  searchPack: false,
};

let activeWait = null;
let buildAbort = null;
let cutBuild = false;
let scoreFrame = 0;

document.querySelectorAll("span[data-version]").forEach((node) => {
  node.textContent = VERSION;
});
initLanguage();
state.lang = getLang();
setLanguage(state.lang);
initTheme();
initAura();
void translationsReady().then(() => initPageLife({ words: document.querySelector(".build-intro h1") }));
const exampleFrame = document.querySelector(".build-example__frame iframe[data-src]");
if (exampleFrame) {
  const showExample = () => { exampleFrame.src = exampleFrame.dataset.src; };
  // Wait for the first paint, then load the sticky example after a short pause.
  void paintFirst().then(() => setTimeout(showExample, 300));
}
initGlassLit();
registerServiceWorker();
startBuildWarmup();
bind();

function bind() {
  els.form?.addEventListener("submit", onBuild);
  els.relook?.addEventListener("click", onRelook);
  const countBrief = debounce(() => {
    if (els.count) els.count.textContent = String(els.brief.value.length);
  }, 120);
  els.brief?.addEventListener("input", () => {
    els.brief.removeAttribute("aria-invalid");
    countBrief();
    syncLegalPrefill();
  });
  Object.entries(els.legalFields || {}).forEach(([key, input]) => {
    input.addEventListener("input", () => {
      state.legalTouched[key] = true;
    });
  });
  els.styles.forEach((button, index) => {
    button.addEventListener("click", () => {
      void paintFirst(() => selectStyle(button.getAttribute("data-style")));
    });
    button.addEventListener("keydown", (event) => {
      if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(event.key)) return;
      event.preventDefault();
      const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
      const next = els.styles[(index + (forward ? 1 : -1) + els.styles.length) % els.styles.length];
      next.focus();
      selectStyle(next.getAttribute("data-style"));
    });
  });
  els.seed?.addEventListener("input", () => setSeed(els.seed.value, true));
  els.surprise?.addEventListener("click", () => {
    void paintFirst(() => surpriseSeed());
  });
  els.upload?.addEventListener("change", onUpload);
  els.uploadClear?.addEventListener("click", clearUpload);
  els.langs.forEach((button) =>
    button.addEventListener("click", () => {
      void paintFirst(() => setLanguage(button.getAttribute("data-build-lang")));
    }),
  );
  document.addEventListener("uplift:lang", () => setLanguage(getLang()));
  document.querySelectorAll("[data-example]").forEach((button) => {
    button.addEventListener("click", () => fillExample(button.getAttribute("data-example")));
  });
  els.devices.forEach((button) => button.addEventListener("click", () => setDevice(button.getAttribute("data-device"))));
  els.version?.addEventListener("change", () => loadVersion(Number(els.version.value)));
  els.changeForm?.addEventListener("submit", onChange);
  els.download?.addEventListener("click", downloadZip);
  els.publish?.addEventListener("click", onPublish);
  els.keep?.addEventListener("click", onKeep);
  els.keepForm?.addEventListener("submit", onKeepSubmit);
  els.keepClose?.addEventListener("click", () => els.keepDialog?.close());
  trapDialogFocus(els.keepDialog);
  document.addEventListener("uplift:published", (event) => {
    const payload = event.detail || {};
    const version = Number(payload.site?.version);
    state.searchPack = Boolean(payload.searchPack === true && state.build && version === Number(state.build.version));
    renderSearchLine();
  });
  if (els.iframe) {
    els.iframe.addEventListener("load", () => {
      bindPreviewLinks(els.iframe.contentDocument, state.build?.previews || {}, openPreviewPage);
    });
  }
  initSharpen({
    root: document,
    brief: els.brief,
    lines: () => ({
      business: t("build.sharpen.businessLine"),
      audience: t("build.sharpen.audienceLine"),
      final: t("build.sharpen.finalLine"),
    }),
  });
  syncLegalPrefill();
  void restore();
  void refreshMySites();
}

function legalValues() {
  const out = {};
  for (const key of ["name", "street", "postcode", "city", "email", "vatId"]) {
    const value = String(els.legalFields?.[key]?.value || "").replace(/\s+/g, " ").trim();
    if (value) out[key] = value;
  }
  if (String(els.legalFields?.onlineSales?.value || "") === "yes") out.onlineSales = true;
  return out;
}

function syncLegalPrefill() {
  if (!els.legalFields) return;
  const found = prefillLegalDetails(String(els.brief?.value || ""));
  for (const key of ["name", "street", "postcode", "city", "email"]) {
    if (state.legalTouched[key]) continue;
    const input = els.legalFields[key];
    if (input) input.value = found[key] || "";
  }
}

function applyLegalValues(values) {
  if (!values || !els.legalFields) return;
  const legal = normaliseLegalDetails(values, "");
  for (const key of ["name", "street", "postcode", "city", "email", "vatId", "onlineSales"]) {
    if (state.legalTouched[key]) continue;
    const input = els.legalFields[key];
    if (!input) continue;
    if (key === "onlineSales") input.value = legal.onlineSales === true ? "yes" : "no";
    else if (legal[key]) input.value = legal[key];
  }
}

function onPublish() {
  if (!state.build) return;
  openPublish({
    buildId: state.build.id,
    version: state.build.version,
    title: state.build.title,
    brief: state.build.brief,
    suggested: state.build.title,
  });
}

async function refreshMySites() {
  if (!els.mySites) return;
  let any = false;
  try {
    const local = localStorage.getItem("uplift:publish:last");
    any = Boolean(local);
  } catch {
    any = false;
  }
  const session = await getSession();
  if (session?.access_token) {
    try {
      const response = await fetch("/publish/api?action=list", {
        headers: { accept: "application/json", authorization: `Bearer ${session.access_token}` },
        credentials: "same-origin",
      });
      const payload = await response.json();
      if (Array.isArray(payload?.sites) && payload.sites.length) any = true;
    } catch {
      // The builder still works without the little account link.
    }
  }
  els.mySites.hidden = !any;
}

function setStatus(message = "", stateName = "") {
  if (!els.status) return;
  els.status.textContent = message;
  if (stateName) els.status.dataset.state = stateName;
  else delete els.status.dataset.state;
}

const FIELD_ERROR_KEYS = {
  BRIEF: "build.statusBrief",
  IMAGE: "build.statusPictureRead",
  CHANGE: "build.statusChangeEmpty",
  EMAIL: "build.statusEmail",
};
const BUILD_ERROR_KEYS = {
  ...FIELD_ERROR_KEYS,
  ONE_FREE: "build.statusOneFree",
  RATE_LIMIT: "build.statusTooMany",
  PLAN_LIMIT: "build.statusPlanLimit",
  CHECK: "build.statusCheck",
  TOO_LARGE: "build.statusTooLarge",
  SAVE: "build.statusSave",
  NETWORK: "build.statusNetwork",
  STREAM: "build.statusStream",
  WRITE: "build.statusWrite",
  TIMEOUT: "build.statusTimeout",
  SESSION: "build.statusSession",
  KEEP: "build.statusKeepFail",
  KEEP_SENT: "build.statusKeepSentFail",
  KEEP_RATE: "build.statusKeepRate",
  KEEP_DAILY: "build.statusKeepDaily",
};

function failureText(error, fallbackKey = "build.statusFailed", keys = FIELD_ERROR_KEYS) {
  return t(keys[String(error?.code || "")] || fallbackKey);
}

function setSeed(value, touched = false) {
  const seed = /^#[0-9a-f]{6}$/i.test(String(value || "")) ? String(value).toLowerCase() : "#9a6828";
  if (els.seed) els.seed.value = seed;
  if (els.seedValue) els.seedValue.textContent = seed;
  state.seedTouched = touched || state.seedTouched;
}

function surpriseSeed() {
  const hue = Math.floor(Math.random() * 360);
  const light = 34 + Math.floor(Math.random() * 24);
  const colour = hslToHex(hue, 58, light);
  setSeed(colour, true);
}

function hslToHex(h, s, l) {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return `#${[f(0), f(8), f(4)].map((part) => part.toString(16).padStart(2, "0")).join("")}`;
}

function selectStyle(style) {
  if (!style) return;
  state.style = style;
  els.styles.forEach((button) => {
    const on = button.getAttribute("data-style") === style;
    button.setAttribute("aria-checked", on ? "true" : "false");
    button.tabIndex = on ? 0 : -1;
  });
}

function setLanguage(lang) {
  state.lang = ["en", "de", "es", "fr", "tr"].includes(lang) ? lang : "en";
  document.documentElement.lang = state.lang;
  els.langs.forEach((button) => button.setAttribute("aria-pressed", button.getAttribute("data-build-lang") === state.lang ? "true" : "false"));
  const example = document.querySelector("[data-example]");
  if (example && els.brief?.placeholder) {
    els.brief.placeholder = t("build.briefPlaceholder");
  }
  renderSearchLine();
}

function fillExample(name) {
  const text = EXAMPLES[name]?.[state.lang] || EXAMPLES[name]?.en;
  if (!text || !els.brief) return;
  // The filled field lands on this paint; focus follows after the yield.
  void paintFirst(() => {
    els.brief.value = text;
    els.brief.dispatchEvent(new Event("input", { bubbles: true }));
    setStatus("");
  }).then(() => els.brief?.focus({ preventScroll: true }));
}

async function onUpload() {
  const file = els.upload?.files?.[0];
  if (!file) return;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    setStatus(t("build.statusPictureType"), "error");
    els.upload.value = "";
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    setStatus(t("build.statusPictureBig"), "error");
    els.upload.value = "";
    return;
  }
  try {
    const data = await readFile(file);
    const palette = await paletteFromDataUrl(data);
    state.image = { name: file.name, type: file.type, data, palette };
    if (els.uploadName) els.uploadName.textContent = `${file.name} · ${Math.round(file.size / 1024)} KB`;
    if (els.uploadClear) els.uploadClear.hidden = false;
    if (!state.seedTouched && palette[0]) setSeed(palette[0], false);
    setStatus(t("build.statusPictureReady"), "ok");
  } catch {
    setStatus(t("build.statusPictureRead"), "error");
  }
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("file"));
    reader.readAsDataURL(file);
  });
}

function paletteFromDataUrl(dataUrl) {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 24;
        canvas.height = 24;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return resolve([]);
        context.drawImage(image, 0, 0, 24, 24);
        const pixels = context.getImageData(0, 0, 24, 24).data;
        const counts = new Map();
        for (let i = 0; i < pixels.length; i += 4) {
          const alpha = pixels[i + 3];
          if (alpha < 180) continue;
          const rgb = [pixels[i], pixels[i + 1], pixels[i + 2]];
          const max = Math.max(...rgb);
          const min = Math.min(...rgb);
          if (max < 26 || min > 238) continue;
          if (max - min < 12) continue;
          const key = rgb.map((part) => Math.round(part / 24) * 24).map((part) => Math.min(255, part).toString(16).padStart(2, "0")).join("");
          counts.set(`#${key}`, (counts.get(`#${key}`) || 0) + 1);
        }
        resolve([...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([colour]) => colour));
      } catch {
        resolve([]);
      }
    };
    image.onerror = () => resolve([]);
    image.src = dataUrl;
  });
}

function clearUpload() {
  state.image = null;
  if (els.upload) els.upload.value = "";
  if (els.uploadName) els.uploadName.textContent = t("build.uploadNote");
  if (els.uploadClear) els.uploadClear.hidden = true;
}

async function api(action, options = {}) {
  const session = await getSession();
  state.session = session;
  const headers = { accept: options.stream ? "application/x-ndjson, application/json" : "application/json" };
  if (options.body) headers["content-type"] = "application/json";
  if (session?.access_token) headers.authorization = `Bearer ${session.access_token}`;
  let response;
  try {
    response = await fetch(`${API}?action=${encodeURIComponent(action)}${options.query || ""}`, {
      method: options.method || "GET",
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: "same-origin",
      signal: options.signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    const offline = new Error(t("build.statusNetwork"));
    offline.code = "NETWORK";
    throw offline;
  }
  let payload = null;
  try {
    // Newer deployments answer with progress lines then the final build; an
    // older function answers with one JSON body, and both paths work here.
    payload = options.stream ? await readNdjson(response, options.onProgress) : null;
    if (payload === null) payload = await response.json();
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    if (error?.stream) {
      const failure = new Error(error.message || t("build.statusFailed"));
      failure.code = error.code || "STREAM";
      failure.status = error.status || response.status;
      throw failure;
    }
    const offline = new Error(t("build.statusNetwork"));
    offline.code = "NETWORK";
    offline.status = response.status;
    throw offline;
  }
  if (!response.ok || payload?.ok === false) {
    const message = payload?.error?.message || (response.status === 429 ? t("build.statusTooMany") : t("build.statusFailed"));
    const error = new Error(message);
    error.code = payload?.error?.code || (response.status === 429 ? "RATE_LIMIT" : response.status === 401 ? "SESSION" : "");
    error.status = response.status;
    throw error;
  }
  return payload;
}

async function restore() {
  const was = state.build ? `${state.build.id}:${state.build.version}` : "";
  let cachedBuild = null;
  try {
    cachedBuild = JSON.parse(localStorage.getItem("uplift:last-build") || "null");
  } catch {
    cachedBuild = null;
  }
  const session = cachedBuild ? null : await getSession();
  if (!cachedBuild && !session?.access_token) return false;
  try {
    const payload = await api("get");
    if (payload?.build) {
      applyPayload(payload);
      return `${payload.build.id}:${payload.build.version}` !== was;
    }
  } catch {
    // No network? The last build on this phone still has a readable page.
    try {
      const saved = JSON.parse(localStorage.getItem("uplift:last-build") || "null");
      if (saved?.preview) {
        applyPayload({
          build: {
            id: saved.id,
            version: saved.version || 1,
            title: saved.title || t("build.resultTitle"),
            score: saved.score || 100,
            brief: saved.brief || "",
            placeholders: saved.placeholders || [],
            facts: saved.facts || null,
            rhythm: saved.rhythm || null,
            thirdParty: saved.thirdParty || null,
            previews: { "index.html": saved.preview },
            files: {},
          },
          versions: [{ version: saved.version || 1, score: saved.score || 100 }],
          anon: true,
        }, true);
        setStatus(t("build.statusOffline"), "error");
      }
    } catch {
      // A first visit with no connection has nothing to show yet.
    }
  }
  return false;
}

function progressStep(event) {
  const stage = event?.stage;
  const status = event?.status;
  if (stage === "queued" || stage === "input") return 0;
  if (stage === "limits") return 1;
  if (stage === "copy") return status === "start" ? 1 : 2;
  if (stage === "render") return status === "start" ? 2 : 3;
  if (stage === "save") return status === "start" ? 3 : 4;
  return 0;
}

function startBuildWait() {
  activeWait?.stop();
  const host = els.wait;
  const steps = [...document.querySelectorAll("[data-build-step]")];
  const slow = els.waitSlow;
  let revealTimer = 0;
  let slowTimer = 0;
  let hideTimer = 0;
  let shown = false;
  let finished = false;
  let current = 0;

  const paint = (index) => {
    steps.forEach((item, i) => {
      item.classList.toggle("is-done", i < index);
      item.classList.toggle("is-active", i === index);
    });
  };
  const announce = () => {
    if (!shown || finished) return;
    const key = WAIT_STEP_KEYS[Math.min(current, WAIT_STEP_KEYS.length - 1)];
    setStatus(t(key));
  };
  const clear = () => {
    clearTimeout(revealTimer);
    clearTimeout(slowTimer);
    clearTimeout(hideTimer);
  };
  const reset = () => {
    if (host) {
      host.hidden = true;
      host.classList.remove("is-on", "is-done", "is-slow");
    }
    if (slow) slow.hidden = true;
  };
  const show = () => {
    if (shown || finished || !host) return;
    shown = true;
    host.hidden = false;
    host.classList.add("is-on");
    paint(current);
    announce();
    slowTimer = setTimeout(() => {
      if (finished) return;
      host.classList.add("is-slow");
      if (slow) slow.hidden = false;
    }, 60000);
  };

  reset();
  paint(0);
  // A fast build never flashes a loader: the wait panel appears after 300 ms.
  revealTimer = setTimeout(show, 300);

  const controller = {
    step(index) {
      if (finished) return;
      const next = Math.max(0, Math.min(steps.length, Number(index) || 0));
      if (next <= current) return;
      current = next;
      paint(current);
      announce();
    },
    finish() {
      if (finished) return;
      finished = true;
      clear();
      if (!shown || !host) {
        reset();
        return;
      }
      paint(steps.length);
      host.classList.add("is-done");
      hideTimer = setTimeout(reset, 220);
    },
    fail() {
      finished = true;
      clear();
      reset();
    },
    stop() {
      finished = true;
      clear();
      reset();
    },
  };
  activeWait = controller;
  return controller;
}

function animateScore(value) {
  if (!els.score) return;
  const target = Number.isFinite(Number(value)) ? Math.max(0, Math.min(100, Math.round(Number(value)))) : 100;
  if (scoreFrame) cancelAnimationFrame(scoreFrame);
  scoreFrame = 0;
  const reduce = Boolean(matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  if (reduce) {
    els.score.textContent = String(target);
    return;
  }
  const began = performance.now();
  const duration = 620;
  els.score.textContent = "0";
  const tick = (now) => {
    const progress = Math.max(0, Math.min(1, (now - began) / duration));
    const eased = 1 - Math.pow(1 - progress, 3);
    els.score.textContent = String(Math.round(target * eased));
    if (progress < 1) scoreFrame = requestAnimationFrame(tick);
    else {
      scoreFrame = 0;
      els.score.textContent = String(target);
    }
  };
  scoreFrame = requestAnimationFrame(tick);
}

async function onBuild(event) {
  event.preventDefault();
  if (state.busy) return;
  const briefInput = String(els.brief?.value || "");
  const brief = briefInput.replace(/\s+/g, " ").trim();
  if (brief.length < 8) {
    els.brief?.setAttribute("aria-invalid", "true");
    setStatus(t("build.statusBrief"), "error");
    els.brief?.focus();
    return;
  }
  els.brief?.removeAttribute("aria-invalid");
  state.busy = true;
  if (els.submit) els.submit.disabled = true;
  if (els.submitLabel) els.submitLabel.textContent = t("build.waitButton");
  els.form?.setAttribute("aria-busy", "true");
  setStatus("");
  const controller = new AbortController();
  buildAbort = controller;
  const timeoutTimer = setTimeout(() => {
    if (!controller.signal.aborted) controller.abort("timeout");
  }, 155000);
  const wait = startBuildWait();
  await paintFirst();
  try {
    const payload = await api("build", {
      method: "POST",
      stream: true,
      signal: controller.signal,
      onProgress: (event) => {
        if (event?.type === "progress") wait.step(progressStep(event));
      },
      body: {
        brief,
        style: state.style,
        seed: state.seedTouched ? els.seed?.value || "" : "",
        language: state.lang,
        legal: legalValues(),
        stream: true,
        ...(state.image ? { image: { name: state.image.name, type: state.image.type, data: state.image.data, palette: state.image.palette } } : {}),
      },
    });
    applyPayload(payload, false, true);
    wait.finish();
    setStatus(t("build.statusReady"), "ok");
    const reduce = Boolean(matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    els.result?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  } catch (error) {
    wait.fail();
    if (els.brief && !els.brief.value) els.brief.value = briefInput;
    if (error?.name === "AbortError") {
      const timedOut = controller.signal.reason === "timeout";
      setStatus(t(timedOut ? "build.statusTimeout" : "build.statusFailed"), "error");
    } else {
      setStatus(failureText(error, "build.statusFailed", BUILD_ERROR_KEYS), "error");
    }
  } finally {
    clearTimeout(timeoutTimer);
    if (buildAbort === controller) buildAbort = null;
    state.busy = false;
    els.form?.removeAttribute("aria-busy");
    if (els.submit) els.submit.disabled = false;
    if (els.submitLabel) els.submitLabel.textContent = t("build.buildIt");
  }
}

document.addEventListener("uplift:leave", () => {
  if (!buildAbort) return;
  cutBuild = true;
  buildAbort.abort();
});
document.addEventListener("uplift:restore", () => {
  if (cutBuild || state.busy) {
    cutBuild = false;
    state.busy = false;
    activeWait?.stop();
    els.form?.removeAttribute("aria-busy");
    if (els.submit) els.submit.disabled = false;
    if (els.relook) els.relook.disabled = false;
    if (els.changeSubmit) els.changeSubmit.disabled = false;
    if (els.submitLabel) els.submitLabel.textContent = t("build.buildIt");
    setStatus(t("build.waitButton"));
    void restore().then((fresh) => {
      if (fresh) setStatus(t("build.statusReady"), "ok");
    });
    return;
  }
  void restore();
});

async function onRelook() {
  if (state.busy || !state.build) return;
  state.busy = true;
  if (els.relook) els.relook.disabled = true;
  if (els.lookStatus) els.lookStatus.textContent = t("build.statusLook");
  await paintFirst();
  try {
    const payload = await api("relook", {
      method: "POST",
      body: {
        buildId: state.build.id,
        version: Number(state.build.version),
        salt: Math.random().toString(36).slice(2, 10),
      },
    });
    applyPayload(payload);
    if (els.lookStatus) els.lookStatus.textContent = t("build.statusLookDone");
  } catch (error) {
    if (els.lookStatus) els.lookStatus.textContent = failureText(error, "build.statusLookFail");
  } finally {
    state.busy = false;
    if (els.relook) els.relook.disabled = false;
  }
}

function applyPayload(payload, cached = false, reveal = false) {
  if (!payload?.build) return;
  state.build = payload.build;
  state.searchPack = false;
  state.versions = Array.isArray(payload.versions) ? payload.versions : [{ version: payload.build.version, score: payload.build.score }];
  state.page = "index.html";
  const reduce = Boolean(matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const shouldReveal = Boolean(reveal && !cached && !reduce);
  if (shouldReveal) {
    els.result.classList.remove("is-revealed");
    els.result.classList.add("is-entering");
  } else {
    els.result.classList.remove("is-entering", "is-revealed");
  }
  els.result.hidden = false;
  applyLegalValues(payload.build.legal);
  rememberBuild(payload.build);
  renderBuild();
  if (shouldReveal) {
    if (els.score) els.score.textContent = "0";
    void els.result.offsetWidth;
    requestAnimationFrame(() => {
      els.result.classList.remove("is-entering");
      els.result.classList.add("is-revealed");
    });
    animateScore(payload.build.score ?? 100);
  }
  if (payload.limit && els.note) {
    const count = Number(payload.limit) || 1;
    els.note.textContent = payload.anon
      ? t("build.limitFree")
      : t(count === 1 ? "build.limitAccountOne" : "build.limitAccount").replace("{limit}", String(count));
  }
}

function rememberBuild(build) {
  if (!build || cachedBuildOnly(build)) return;
  try {
    localStorage.setItem("uplift:last-build", JSON.stringify({
      id: build.id,
      version: build.version || 1,
      title: build.title || "Built site",
      score: build.score || 100,
      brief: build.brief || "",
      placeholders: Array.isArray(build.placeholders) ? build.placeholders.slice(0, 8) : [],
      facts: build.facts || null,
      rhythm: build.rhythm || null,
      thirdParty: build.thirdParty || null,
      preview: build.previews?.["index.html"] || "",
    }));
  } catch {
    // Storage can be full or blocked. The live build still works.
  }
}

function cachedBuildOnly(build) {
  return !build.files || !Object.keys(build.files).length;
}

function renderBuild() {
  const build = state.build;
  if (!build) return;
  if (els.score) els.score.textContent = String(build.score ?? 100);
  renderRhythm(build);
  renderPlaceholders(build.placeholders);
  renderKept(build);
  renderNetworkLine(build);
  renderSearchLine();
  renderPageTabs();
  renderVersion();
  renderPreview();
}

function renderRhythm(build) {
  if (!els.rhythmLine) return;
  const report = build?.rhythm?.report;
  const plain = report?.[state.lang] || report?.en || report?.plain || "";
  const detail = state.lang === "de" ? (report?.detailDe || report?.detail || "") : (report?.detailEn || report?.detail || "");
  const text = [plain, detail].filter(Boolean).join(" ");
  els.rhythmLine.textContent = text;
  els.rhythmLine.hidden = !text;
}

function renderKept(build) {
  if (!els.keptCard) return;
  renderKeptCard(els.keptCard, {
    storedReport: build?.facts || null,
    lang: state.lang,
    box: els.change,
    onFix: () => {
      els.change?.scrollIntoView({ block: "center" });
      els.change?.focus({ preventScroll: true });
    },
  });
}

function renderNetworkLine(build) {
  if (!els.networkLine) return;
  const report = build?.thirdParty;
  const plain = report?.plain?.[state.lang] || report?.plain?.en || report?.summary || "";
  els.networkLine.textContent = plain;
  els.networkLine.hidden = !plain;
}

function renderSearchLine() {
  if (!els.searchLine) return;
  els.searchLine.textContent = t("build.searchLine");
  els.searchLine.hidden = !state.searchPack;
}

function renderPlaceholders(items) {
  if (!els.placeholders) return;
  els.placeholders.replaceChildren();
  const list = Array.isArray(items) ? items : [];
  if (!list.length) {
    const li = document.createElement("li");
    li.dataset.empty = "true";
    li.textContent = t("build.factsFilled");
    els.placeholders.append(li);
    return;
  }
  for (const item of list) {
    const li = document.createElement("li");
    li.textContent = item.label || item;
    els.placeholders.append(li);
  }
}

function trapDialogFocus(box) {
  if (!box) return;
  box.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const focusable = [...box.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");
    if (!focusable.length) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || !box.contains(active) || active === box) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !box.contains(active) || active === box) {
      event.preventDefault();
      first.focus();
    }
  });
}

function renderPageTabs() {
  if (!els.pageTabs) return;
  els.pageTabs.replaceChildren();
  const previewFiles = PAGES.map(([file]) => file).filter((file) => state.build?.previews?.[file]);
  const activeFile = previewFiles.includes(state.page) ? state.page : previewFiles[0];
  for (const [file, label] of PAGES) {
    if (!state.build?.previews?.[file]) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.page = file;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", activeFile === file ? "true" : "false");
    button.tabIndex = activeFile === file ? 0 : -1;
    button.textContent = t(label);
    button.addEventListener("keydown", (event) => {
      if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
      const tabs = [...els.pageTabs.querySelectorAll('[role="tab"]')];
      const index = tabs.indexOf(button);
      if (index < 0) return;
      event.preventDefault();
      const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      const next = tabs[nextIndex];
      next.focus();
      next.click();
    });
    button.addEventListener("click", () => {
      state.page = file;
      for (const item of els.pageTabs.querySelectorAll('[role="tab"]')) {
        const on = item === button;
        item.setAttribute("aria-selected", on ? "true" : "false");
        item.tabIndex = on ? 0 : -1;
      }
      // The chosen tab lands on this paint; the iframe reload follows.
      void paintFirst().then(renderPreview);
    });
    els.pageTabs.append(button);
  }
}

function openPreviewPage(page) {
  const file = resolvePreviewPage(page, state.build?.previews || {});
  if (!file) return;
  state.page = file;
  for (const item of els.pageTabs?.querySelectorAll('[role="tab"]') || []) {
    const on = item.dataset.page === file;
    item.setAttribute("aria-selected", on ? "true" : "false");
    item.tabIndex = on ? 0 : -1;
  }
  renderPreview();
}

function syncPreviewChrome() {
  if (els.stage) els.stage.dataset.device = state.device;
  els.devices.forEach((button) => {
    const on = button.getAttribute("data-device") === state.device;
    button.classList.toggle("is-on", on);
    button.setAttribute("aria-pressed", on ? "true" : "false");
  });
}

function renderPreview() {
  const html = state.build?.previews?.[state.page];
  if (els.iframe) els.iframe.srcdoc = html || `<!doctype html><title>Preview</title><p>${t("build.previewEmpty")}</p>`;
  syncPreviewChrome();
}

function setDevice(device) {
  state.device = device === "desktop" ? "desktop" : "phone";
  // The selected device lands on this paint; the iframe reload follows.
  void paintFirst(() => syncPreviewChrome()).then(renderPreview);
}

function renderVersion() {
  if (!els.version) return;
  els.version.replaceChildren();
  const versions = state.versions.length ? state.versions : [{ version: state.build?.version || 1, score: state.build?.score || 100 }];
  for (const item of versions) {
    const option = document.createElement("option");
    option.value = String(item.version);
    option.textContent = t("build.versionOption").replace("{version}", String(item.version)).replace("{score}", String(item.score));
    els.version.append(option);
  }
  els.version.value = String(state.build?.version || versions[0].version);
  if (els.versionNote) {
    const latest = versions[0]?.version || 1;
    els.versionNote.textContent = t("build.versionNote").replace("{version}", String(state.build?.version || latest)).replace("{count}", String(versions.length));
  }
}

async function loadVersion(version) {
  if (!version || version === Number(state.build?.version)) return;
  try {
    const payload = await api("get", { query: `&version=${version}${state.build?.id ? `&buildId=${encodeURIComponent(state.build.id)}` : ""}` });
    if (payload?.build) {
      state.build = payload.build;
      state.versions = payload.versions || state.versions;
      renderBuild();
      setStatus(t("build.statusVersion").replace("{version}", String(version)), "ok");
    }
  } catch (error) {
    setStatus(failureText(error, "build.statusVersionFail"), "error");
  }
}

async function onChange(event) {
  event.preventDefault();
  if (state.busy || !state.build) return;
  const change = String(els.change?.value || "").replace(/\s+/g, " ").trim();
  if (change.length < 3) {
    if (els.changeStatus) els.changeStatus.textContent = t("build.statusChangeEmpty");
    els.change?.focus();
    return;
  }
  state.busy = true;
  if (els.changeSubmit) els.changeSubmit.disabled = true;
  if (els.changeStatus) els.changeStatus.textContent = t("build.statusChanging");
  await paintFirst();
  try {
    const payload = await api("change", {
      method: "POST",
      body: { change, version: Number(state.build.version), ...(state.build.id ? { buildId: state.build.id } : {}) },
    });
    applyPayload(payload);
    if (els.change) els.change.value = "";
    if (els.changeStatus) els.changeStatus.textContent = t("build.changeDone").replace("{version}", String(payload.build.version));
  } catch (error) {
    if (els.changeStatus) els.changeStatus.textContent = failureText(error, "build.statusChangeFail");
  } finally {
    state.busy = false;
    if (els.changeSubmit) els.changeSubmit.disabled = false;
  }
}

async function downloadZip() {
  if (!state.build) return;
  if (els.download) els.download.disabled = true;
  try {
    const session = await getSession();
    const headers = {};
    if (session?.access_token) headers.authorization = `Bearer ${session.access_token}`;
    const query = `?action=zip&version=${Number(state.build.version)}${state.build.id ? `&buildId=${encodeURIComponent(state.build.id)}` : ""}`;
    const response = await fetch(`${API}${query}`, { headers, credentials: "same-origin" });
    if (!response.ok) {
      throw new Error(t("build.statusDownloadFail"));
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "uplift-site.zip";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    if (els.keepStatus) els.keepStatus.textContent = t("build.statusZip");
  } catch {
    if (els.keepStatus) els.keepStatus.textContent = t("build.statusDownloadFail");
  } finally {
    if (els.download) els.download.disabled = false;
  }
}

async function onKeep() {
  if (!state.build) return;
  const session = await getSession();
  if (session?.access_token) {
    if (els.keepStatus) els.keepStatus.textContent = t("build.statusSaved");
    return;
  }
  els.keepEmail?.removeAttribute("aria-invalid");
  els.keepDialog?.showModal();
  els.keepEmail?.focus();
}

async function onKeepSubmit(event) {
  event.preventDefault();
  if (!els.keepEmail) return;
  const email = String(els.keepEmail.value || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) {
    if (els.keepError) {
      els.keepError.textContent = t("build.statusEmail");
      els.keepError.hidden = false;
    }
    els.keepEmail.setAttribute("aria-invalid", "true");
    els.keepEmail.focus();
    return;
  }
  els.keepEmail.removeAttribute("aria-invalid");
  if (els.keepError) els.keepError.hidden = true;
  const button = els.keepForm?.querySelector('button[type="submit"]');
  if (button) button.disabled = true;
  await paintFirst();
  try {
    await api("keep", {
      method: "POST",
      body: { email, lang: state.lang, url: `${location.origin}/build` },
    });
    els.keepDialog?.close();
    if (els.keepStatus) els.keepStatus.textContent = t("build.statusKept");
  } catch (error) {
    if (els.keepError) {
      els.keepError.textContent = failureText(error, "build.statusKeepFail", BUILD_ERROR_KEYS);
      els.keepError.hidden = false;
    }
    els.keepEmail.focus();
  } finally {
    if (button) button.disabled = false;
  }
}
