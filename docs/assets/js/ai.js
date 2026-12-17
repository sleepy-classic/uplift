// Uplift — the full AI chat. The key stays on the server; this page only talks
// to the open upl-assistant endpoint and keeps the conversation in this browser.
import { AI_STRENGTHS, ASSISTANT_ENDPOINT, VERSION } from "./config.js?v=1.50.0";
import { addStrings, initLanguage, t, translationsReady } from "./i18n.js?v=1.50.0";
import { AI_EXTRA } from "./i18n-ai.js?v=1.50.0";

addStrings(AI_EXTRA);
import { initAura, initTheme } from "./ui.js?v=1.50.0";
import "./support.js?v=1.50.0";
import { initPageView } from "./stats.js?v=1.50.0";
import { initReveals, initWords } from "./live.js?v=1.50.0";
import { paintFirst } from "./paint.js?v=1.50.0";

const STORAGE_KEY = "uplift:ai";
const STRENGTH_KEY = "uplift:ai-strength";
const MAX_STORED = 40;
const MAX_SENT_HISTORY = 6;
const REQUEST_TIMEOUT = 45000;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PAGE_BYTES = 200 * 1024;


const els = {
  thread: document.querySelector("[data-ai-thread]"),
  empty: document.querySelector("[data-ai-empty]"),
  form: document.querySelector("[data-ai-form]"),
  input: document.querySelector("[data-ai-input]"),
  send: document.querySelector("[data-ai-send]"),
  clear: document.querySelector("[data-ai-clear]"),
  stop: document.querySelector("[data-ai-stop]"),
  status: document.querySelector("[data-ai-status]"),
  strengthGroup: document.querySelector("[data-ai-strength-group]"),
  strength: [...document.querySelectorAll("[data-ai-strength]")],
  attach: document.querySelector("[data-ai-attach]"),
  file: document.querySelector("[data-ai-file]"),
  chip: document.querySelector("[data-ai-attachment]"),
  chipName: document.querySelector("[data-ai-attachment-name]"),
  remove: document.querySelector("[data-ai-attachment-remove]"),
};

const state = {
  messages: [],
  busy: false,
  controller: null,
  strength: "medium",
  attachment: null,
};

initLanguage();
initAura();
void translationsReady().then(() => initWords(document.querySelector(".ai-title")));
initReveals();
initTheme();
initPageView();
document.querySelectorAll("[data-version]").forEach((node) => {
  node.textContent = VERSION;
});

function readStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && (item.role === "user" || item.role === "assistant") && typeof item.content === "string")
      .map((item) => ({ role: item.role, content: item.content, source: item.source === "fallback" ? "fallback" : undefined }))
      .slice(-MAX_STORED);
  } catch {
    return [];
  }
}

function store() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.messages.slice(-MAX_STORED)));
  } catch {
    /* private mode: the chat still works for this tab */
  }
}

function say(text) {
  if (els.status) els.status.textContent = text;
}

function strengthKey(value) {
  return Object.prototype.hasOwnProperty.call(AI_STRENGTHS, value) ? value : "medium";
}

function paintStrength() {
  for (const button of els.strength) {
    const active = button.getAttribute("data-ai-strength") === state.strength;
    button.setAttribute("aria-pressed", active ? "true" : "false");
    button.classList.toggle("is-active", active);
  }
  els.strengthGroup?.setAttribute("data-strength", state.strength);
}

function setStrength(value, persist = true) {
  state.strength = strengthKey(value);
  paintStrength();
  if (persist) {
    try {
      localStorage.setItem(STRENGTH_KEY, state.strength);
    } catch {
      /* private mode: the choice lives for this page */
    }
  }
}

function readStrength() {
  try {
    return strengthKey(localStorage.getItem(STRENGTH_KEY));
  } catch {
    return "medium";
  }
}

function sizeText(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function syncChip() {
  if (!els.chip) return;
  const attachment = state.attachment;
  els.chip.hidden = !attachment;
  if (els.chipName) els.chipName.textContent = attachment ? `${attachment.name} · ${sizeText(attachment.size)}` : "";
  els.attach?.classList.toggle("is-loaded", Boolean(attachment));
  els.attach?.setAttribute("aria-label", attachment ? `Replace attachment, currently ${attachment.name}` : "Attach a picture or page file");
}

function clearAttachment() {
  state.attachment = null;
  if (els.file) els.file.value = "";
  syncChip();
}

function readDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("read"));
    reader.readAsDataURL(file);
  });
}

function paletteFromDataUrl(dataUrl) {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 36;
        canvas.height = 36;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return resolve([]);
        context.drawImage(image, 0, 0, 36, 36);
        const pixels = context.getImageData(0, 0, 36, 36).data;
        const counts = new Map();
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 3] < 160) continue;
          const r = Math.min(255, Math.round(pixels[i] / 32) * 32);
          const g = Math.min(255, Math.round(pixels[i + 1] / 32) * 32);
          const b = Math.min(255, Math.round(pixels[i + 2] / 32) * 32);
          const hex = `#${[r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
          counts.set(hex, (counts.get(hex) || 0) + 1);
        }
        resolve([...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([hex]) => hex));
      } catch {
        resolve([]);
      }
    };
    image.onerror = () => resolve([]);
    image.src = dataUrl;
  });
}

async function selectFile(file) {
  if (!file || state.busy) return;
  const name = String(file.name || "attachment");
  const ext = name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] || "";
  const type = String(file.type || "").toLowerCase();
  const image = ["jpg", "jpeg", "png", "webp"].includes(ext) || ["image/jpeg", "image/png", "image/webp"].includes(type);
  const page = ["txt", "text", "html", "htm"].includes(ext) || ["text/plain", "text/html", "application/xhtml+xml"].includes(type);
  if (!image && !page) {
    say(t("ai.fileRefusal"));
    clearAttachment();
    return;
  }
  if (image && file.size > MAX_IMAGE_BYTES) {
    say(t("ai.fileBig"));
    clearAttachment();
    return;
  }
  if (page && file.size > MAX_PAGE_BYTES) {
    say(t("ai.fileTextBig"));
    clearAttachment();
    return;
  }

  try {
    if (image) {
      const data = await readDataUrl(file);
      const palette = await paletteFromDataUrl(data);
      state.attachment = {
        kind: "image",
        name,
        type: ["image/jpeg", "image/png", "image/webp"].includes(type) ? type : `image/${ext === "jpg" ? "jpeg" : ext}`,
        size: file.size,
        data,
        palette,
      };
    } else {
      const text = await file.text();
      if (!text.trim()) {
        say(t("ai.fileEmpty"));
        clearAttachment();
        return;
      }
      state.attachment = {
        kind: "page",
        name,
        type: ["text/html", "application/xhtml+xml"].includes(type) || ["html", "htm"].includes(ext) ? "text/html" : "text/plain",
        size: file.size,
        text,
      };
    }
    syncChip();
    say(t("ai.fileReady"));
    els.input?.focus({ preventScroll: true });
  } catch {
    say(t("ai.fileRead"));
    clearAttachment();
  } finally {
    if (els.file) els.file.value = "";
  }
}

function syncClear() {
  if (els.clear) els.clear.disabled = state.messages.length === 0;
}

function emptyState() {
  if (els.empty) els.empty.hidden = state.messages.length > 0;
}

function paragraphs(text) {
  const value = String(text || "").trim();
  if (!value) return [];
  return value
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function messageNode(message) {
  const article = document.createElement("article");
  article.className = `ai-msg${message.role === "user" ? " ai-msg--user" : ""}`;
  if (message.role === "assistant") {
    const avatar = document.createElement("span");
    avatar.className = "ai-msg__avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = "U";
    article.append(avatar);
  }

  const body = document.createElement("div");
  body.className = "ai-msg__body";
  const text = document.createElement("div");
  text.className = "ai-msg__text";
  for (const part of paragraphs(message.content)) {
    const p = document.createElement("p");
    p.textContent = part;
    text.append(p);
  }
  body.append(text);

  if (message.role === "assistant") {
    const meta = document.createElement("div");
    meta.className = "ai-msg__meta";
    const source = document.createElement("span");
    source.className = "ai-msg__source";
    source.textContent = message.source === "fallback" ? "Written answer" : "Uplift AI";
    const copy = document.createElement("button");
    copy.className = "ai-copy";
    copy.type = "button";
    copy.setAttribute("aria-label", "Copy this answer");
    copy.title = "Copy this answer";
    copy.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"></rect><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"></path></svg>';
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(message.content);
        copy.setAttribute("aria-label", "Copied");
        copy.title = "Copied";
        say(t("ai.copyOk"));
      } catch {
        say(t("ai.copyFail"));
      }
    });
    meta.append(source, copy);
    body.append(meta);
  }

  article.append(body);
  return article;
}

function paint() {
  if (!els.thread) return;
  els.thread.replaceChildren(...state.messages.map(messageNode));
  if (els.empty && !els.empty.isConnected) els.thread.append(els.empty);
  emptyState();
  syncClear();
}

function scrollToEnd() {
  requestAnimationFrame(() => {
    els.thread?.lastElementChild?.scrollIntoView({ block: "nearest" });
  });
}

function add(message) {
  state.messages.push(message);
  state.messages = state.messages.slice(-MAX_STORED);
  store();
  if (els.thread) {
    els.thread.append(messageNode(message));
    if (els.empty) els.empty.hidden = true;
    syncClear();
    scrollToEnd();
  }
  return message;
}

function typingNode(strength = state.strength) {
  const label = t(`ai.strength.${strengthKey(strength)}`);
  const article = document.createElement("article");
  article.className = "ai-msg ai-msg--thinking";
  article.setAttribute("aria-label", `${t("assistant.thinking")}, ${label}`);
  const avatar = document.createElement("span");
  avatar.className = "ai-msg__avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = "U";
  const body = document.createElement("div");
  body.className = "ai-msg__body";
  const thinking = document.createElement("span");
  thinking.className = "ai-thinking";
  thinking.innerHTML = `<span>Thinking · ${label}</span><span class="ai-thinking__dots" aria-hidden="true"><i></i><i></i><i></i></span>`;
  body.append(thinking);
  article.append(avatar, body);
  return article;
}

function setBusy(busy) {
  state.busy = busy;
  if (els.send) els.send.disabled = busy;
  if (els.stop) els.stop.hidden = !busy;
  if (els.attach) els.attach.disabled = busy;
  if (els.input) els.input.setAttribute("aria-busy", busy ? "true" : "false");
}

function showFailure(text) {
  add({ role: "assistant", content: text, source: "fallback" });
}

async function ask(question, attachment = state.attachment) {
  const clean = String(question || "").trim();
  if (!clean && !attachment) return;
  if (clean.length > 700) {
    say(t("ai.tooLong"));
    return;
  }

  const strength = state.strength;
  const file = attachment;
  const history = state.messages
    .filter((message) => message.content)
    .slice(-MAX_SENT_HISTORY)
    .map((message) => ({ role: message.role, content: message.content }));

  // A newer question stops the older request; its answer cannot paint here.
  state.controller?.abort("superseded");
  state.controller = null;

  add({ role: "user", content: clean || "Please read the attached file." });
  if (els.input) {
    els.input.value = "";
    els.input.style.height = "auto";
  }
  setBusy(true);
  const typing = typingNode(strength);
  els.thread?.append(typing);
  scrollToEnd();
  say(t("ai.answerProgress").replace("{strength}", t(`ai.strength.${strength}`)));

  const controller = new AbortController();
  state.controller = controller;
  const timeout = setTimeout(() => controller.abort("timeout"), REQUEST_TIMEOUT);

  try {
    await paintFirst();
    if (state.controller !== controller) {
      typing.remove();
      return;
    }
    const response = await fetch(ASSISTANT_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        question: clean,
        history,
        lang: (document.documentElement.lang || "en").slice(0, 2),
        mode: "general",
        strength,
        attachment: file ? { kind: file.kind, name: file.name, type: file.type, data: file.data, text: file.text, palette: file.palette } : null,
      }),
      signal: controller.signal,
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (state.controller !== controller) {
      typing.remove();
      return;
    }
    typing.remove();

    if (!response.ok || !payload?.ok || typeof payload.answer !== "string") {
      const message = payload?.error?.message || t("ai.unavailable");
      showFailure(message);
      say(message);
      return;
    }

    const answer = payload.answer.slice(0, AI_STRENGTHS[strength].maxChars);
    const message = add({ role: "assistant", content: answer, source: payload.source === "fallback" ? "fallback" : undefined });
    say(payload.source === "fallback" ? t("ai.answerFallback") : t("ai.answerReady").replace("{strength}", t(`ai.strength.${strength}`)));
    scrollToEnd();
    els.input?.focus({ preventScroll: true });
    return message;
  } catch (error) {
    if (state.controller !== controller) {
      typing.remove();
      return;
    }
    typing.remove();
    if (error?.name === "AbortError" && controller.signal.reason !== "timeout") {
      showFailure("Stopped. Ask again when you are ready.");
      say(t("ai.stopped"));
      return;
    }
    showFailure("The AI took too long or the connection dropped. Try again.");
    say(t("ai.failed"));
  } finally {
    clearTimeout(timeout);
    if (state.controller === controller) {
      state.controller = null;
      if (file && state.attachment === file) clearAttachment();
      setBusy(false);
    }
  }
}

document.addEventListener("uplift:leave", () => {
  const controller = state.controller;
  if (!controller) return;
  state.controller = null;
  controller.abort("leave");
  document.querySelectorAll(".ai-msg--thinking").forEach((node) => node.remove());
  setBusy(false);
  say(t("ai.stopped"));
});
document.addEventListener("uplift:restore", () => {
  if (state.controller) return;
  document.querySelectorAll(".ai-msg--thinking").forEach((node) => node.remove());
  setBusy(false);
});

if (els.input) {
  els.input.addEventListener("input", () => {
    els.input.style.height = "auto";
    els.input.style.height = `${Math.min(els.input.scrollHeight, 180)}px`;
  });
  els.input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      els.form?.requestSubmit();
    }
  });
}

els.strength.forEach((button) => {
  button.addEventListener("click", () => {
    setStrength(button.getAttribute("data-ai-strength"));
    say(t("ai.strengthSelected").replace("{strength}", t(`ai.strength.${state.strength}`)));
  });
});

els.attach?.addEventListener("click", () => els.file?.click());
els.file?.addEventListener("change", () => {
  const file = els.file.files?.[0];
  if (file) selectFile(file);
});
els.remove?.addEventListener("click", () => {
  clearAttachment();
  say(t("ai.removed"));
  els.attach?.focus({ preventScroll: true });
});

els.form?.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!els.input) return;
  const question = els.input.value.trim();
  if (!question && !state.attachment) {
    els.input.focus();
    say(t("ai.typeFirst"));
    return;
  }
  ask(question);
});

els.stop?.addEventListener("click", () => {
  state.controller?.abort("stopped");
  say(t("ai.stopping"));
});

els.clear?.addEventListener("click", () => {
  if (!state.messages.length) return;
  if (!window.confirm("Clear this conversation?")) return;
  const controller = state.controller;
  state.controller = null;
  if (controller) controller.abort("cleared");
  setBusy(false);
  state.messages = [];
  clearAttachment();
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* nothing to clear */
  }
  if (els.thread) {
    els.thread.replaceChildren();
    if (els.empty) els.thread.append(els.empty);
  }
  emptyState();
  syncClear();
  els.input?.focus();
  say(t("ai.cleared"));
});

document.querySelectorAll("[data-ai-suggest]").forEach((button) => {
  button.addEventListener("click", () => {
    if (!els.input) return;
    els.input.value = button.getAttribute("data-ai-suggest") || "";
    els.input.focus();
    els.form?.requestSubmit();
  });
});

state.messages = readStored();
setStrength(readStrength(), false);
if (els.empty && state.messages.length) els.empty.hidden = true;
paint();
if (state.messages.length) {
  // Keep the latest answer in view when the page opens again.
  requestAnimationFrame(() => {
    if (state.messages.length) els.thread?.lastElementChild?.scrollIntoView({ block: "nearest" });
  });
}
