// Uplift — the support assistant on every page. It keeps the conversation in
// this tab only, sends questions to the edge function, and never holds a key.
import { ASSISTANT_ENDPOINT, WAITLIST_ENDPOINT } from "./config.js?v=1.50.0";
import { applyTranslations, getLang, hasKey, t } from "./i18n.js?v=1.50.0";
import { initAura, isEmail } from "./ui.js?v=1.50.0";
import { paintFirst } from "./paint.js?v=1.50.0";

const STORAGE_KEY = "uplift:support";
const MAX_STORED = 24;
const MAX_SENT_HISTORY = 6;

const CHIPS = [
  { id: "check", key: "assistant.chipCheck", fallback: "Check my site", question: { en: "How do I check my site?", de: "Wie prüfe ich meine Seite?" } },
  { id: "price", key: "assistant.chipPrice", fallback: "Price", question: { en: "What is the price?", de: "Was kostet es?" } },
  { id: "how", key: "assistant.chipHow", fallback: "How it works", question: { en: "How does Uplift work?", de: "Wie funktioniert Uplift?" } },
  { id: "styles", key: "assistant.chipStyles", fallback: "Styles", question: { en: "Which styles are there?", de: "Welche Stile gibt es?" } },
  { id: "waitlist", key: "assistant.chipWaitlist", fallback: "Waitlist", question: { en: "What is the waitlist?", de: "Was ist die Warteliste?" } },
  { id: "other", key: "assistant.chipOther", fallback: "Something else", question: null },
];

const NEXT_FALLBACK = {
  kind: "check",
  label: { en: "Check my site", de: "Meine Seite prüfen" },
  href: "/#top",
};

function copy(key, fallback) {
  const value = hasKey(key) ? t(key) : "";
  return value || fallback;
}

function localHref(href) {
  const value = String(href || "/#top");
  try {
    const url = new URL(value, window.location.href);
    if (url.origin !== window.location.origin && !/^https?:/i.test(value)) return value;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/#top";
  }
}

function nextFor(lang) {
  return { kind: NEXT_FALLBACK.kind, label: NEXT_FALLBACK.label[lang] || NEXT_FALLBACK.label.en, href: NEXT_FALLBACK.href };
}

function readStored() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && (item.role === "user" || item.role === "assistant") && typeof item.content === "string")
      .map((item) => ({
        role: item.role,
        content: item.content.slice(0, 900),
        source: item.source === "fallback" ? "fallback" : undefined,
        next: item.role === "assistant" && item.next ? { kind: String(item.next.kind || "check"), label: String(item.next.label || ""), href: localHref(item.next.href) } : undefined,
      }))
      .slice(-MAX_STORED);
  } catch {
    return [];
  }
}

function createMarkup() {
  const chips = CHIPS.map(
    (chip) =>
      `<button class="support-chip" type="button" data-support-chip="${chip.id}" data-i18n="${chip.key}">${chip.fallback}</button>`,
  ).join("");

  return `
  <div class="support" data-support>
    <button class="support__bubble glass" type="button" data-support-open aria-expanded="false" aria-controls="uplift-assistant" aria-label="${copy("assistant.open", "Ask Uplift")}" data-i18n-attr="aria-label:assistant.open">
      <span class="support__bubble-orb" aria-hidden="true"></span>
      <svg class="support__bubble-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
        <path d="M12 3.5a8.2 8.2 0 0 1 8.2 8.2c0 4.5-3.7 8.2-8.2 8.2a8.4 8.4 0 0 1-3.4-.7L4 20.5l1.3-4.6A8.2 8.2 0 0 1 12 3.5Z"></path>
        <path d="m8.8 11.8 2 2 4.3-4.4"></path>
      </svg>
    </button>
    <div class="support__scrim" data-support-scrim hidden></div>
    <section class="support__panel glass" id="uplift-assistant" role="dialog" aria-modal="true" aria-labelledby="support-title" hidden>
      <header class="support__head">
        <span class="support__mark" aria-hidden="true"></span>
        <div class="support__title-wrap">
          <p class="support__eyebrow">Uplift</p>
          <h2 class="support__title" id="support-title" data-i18n="assistant.title">${copy("assistant.title", "Uplift helper")}</h2>
          <p class="support__subtitle" data-i18n="assistant.subtitle">${copy("assistant.subtitle", "Ask about the site, price or styles")}</p>
        </div>
        <button class="support__close" type="button" data-support-close aria-label="${copy("assistant.close", "Close assistant")}" data-i18n-attr="aria-label:assistant.close">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"></path></svg>
        </button>
      </header>

      <div class="support__chips" role="group" aria-label="${copy("assistant.topics", "Quick topics")}" data-i18n-attr="aria-label:assistant.topics">${chips}</div>

      <div class="support__thread" data-support-thread role="log" aria-live="polite" aria-relevant="additions">
        <div class="support__empty" data-support-empty>
          <p class="support__empty-title" data-i18n="assistant.intro">${copy("assistant.intro", "Ask a short question and I will point you to the next step.")}</p>
          <p class="support__empty-body" data-i18n="assistant.introBody">${copy("assistant.introBody", "For Uplift, your website, the price, the styles or the waitlist.")}</p>
        </div>
      </div>

      <div class="support__typing" data-support-typing hidden role="status">
        <span class="support__avatar" aria-hidden="true">U</span>
        <span class="support__typing-text" data-i18n="assistant.thinking">${copy("assistant.thinking", "Uplift is thinking")}</span>
        <span class="support__dots" aria-hidden="true"><i></i><i></i><i></i></span>
      </div>

      <div class="support__human" data-support-human hidden>
        <button class="support__human-open" type="button" data-support-human-open data-i18n="assistant.human">${copy("assistant.human", "Talk to a human")}</button>
        <form class="support__human-form" data-support-human-form novalidate hidden>
          <p class="support__human-title" data-i18n="assistant.humanTitle">${copy("assistant.humanTitle", "Leave your email")}</p>
          <p class="support__human-lede" data-i18n="assistant.humanLede">${copy("assistant.humanLede", "The owner can follow up. Your last question is attached as a note.")}</p>
          <label class="sr-only" for="support-human-email" data-i18n="assistant.humanEmail">${copy("assistant.humanEmail", "Email")}</label>
          <input class="support__human-input" id="support-human-email" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="you@your-shop.de" required>
          <button class="support__human-send" type="submit" data-i18n="assistant.humanSend">${copy("assistant.humanSend", "Send to the owner")}</button>
          <p class="support__human-msg" data-support-human-msg role="status" aria-live="polite"></p>
        </form>
        <div class="support__human-done" data-support-human-done role="status" hidden>
          <span data-i18n="assistant.humanDone">${copy("assistant.humanDone", "Saved. The owner can follow up.")}</span>
        </div>
      </div>

      <form class="support__composer" data-support-form novalidate>
        <label class="sr-only" for="support-question" data-i18n="assistant.placeholder">${copy("assistant.placeholder", "Ask about Uplift…")}</label>
        <input class="support__input" id="support-question" name="question" type="text" maxlength="600" autocomplete="off" placeholder="${copy("assistant.placeholder", "Ask about Uplift…")}" data-i18n-attr="placeholder:assistant.placeholder" required>
        <button class="support__send" type="submit" aria-label="${copy("assistant.send", "Send")}" data-i18n-attr="aria-label:assistant.send">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg>
        </button>
      </form>
      <p class="support__note" data-i18n="assistant.note">${copy("assistant.note", "AI can be wrong. For the full check, run the free audit.")}</p>
    </section>
  </div>`;
}

function paragraphs(text) {
  return String(text || "")
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function mount() {
  initAura();
  if (document.querySelector("[data-support]")) return;
  const holder = document.createElement("div");
  holder.innerHTML = createMarkup();
  const root = holder.firstElementChild;
  document.body.append(root);

  const els = {
    root,
    bubble: root.querySelector("[data-support-open]"),
    scrim: root.querySelector("[data-support-scrim]"),
    panel: root.querySelector("[data-support-panel]") || root.querySelector(".support__panel"),
    close: root.querySelector("[data-support-close]"),
    thread: root.querySelector("[data-support-thread]"),
    empty: root.querySelector("[data-support-empty]"),
    typing: root.querySelector("[data-support-typing]"),
    form: root.querySelector("[data-support-form]"),
    input: root.querySelector("[data-support-input]") || root.querySelector(".support__input"),
    send: root.querySelector("[data-support-send]") || root.querySelector(".support__send"),
    human: root.querySelector("[data-support-human]"),
    humanOpen: root.querySelector("[data-support-human-open]"),
    humanForm: root.querySelector("[data-support-human-form]"),
    humanMsg: root.querySelector("[data-support-human-msg]"),
    humanDone: root.querySelector("[data-support-human-done]"),
  };
  if (!els.bubble || !els.panel || !els.thread) return;

  const state = {
    messages: readStored(),
    busy: false,
    controller: null,
    open: false,
    humanOpen: false,
    lastFocus: null,
  };

  function lang() {
    return getLang() === "de" ? "de" : "en";
  }

  function store() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state.messages.slice(-MAX_STORED)));
    } catch {
      /* private mode: the chat still works in this tab */
    }
  }

  function assistantCount() {
    return state.messages.filter((message) => message.role === "assistant").length;
  }

  function paintHuman() {
    if (!els.human) return;
    els.human.hidden = assistantCount() < 3;
    if (els.human.hidden && els.humanForm && !els.humanForm.hidden) els.humanForm.hidden = true;
  }

  function nextButton(item) {
    const link = document.createElement("a");
    link.className = "support__next";
    const href = localHref(item?.href);
    link.href = href;
    link.dataset.supportNext = item?.kind || "check";
    const label = document.createElement("span");
    const fallbackLabel = item?.label || nextFor(lang()).label;
    label.textContent = fallbackLabel;
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("fill", "none");
    icon.setAttribute("stroke", "currentColor");
    icon.setAttribute("stroke-width", "1.8");
    icon.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M5 12h14M13 6l6 6-6 6");
    icon.append(path);
    link.append(label, icon);
    link.addEventListener("click", (event) => {
      const url = new URL(link.href, window.location.href);
      if (url.origin === window.location.origin && url.pathname === window.location.pathname && url.hash) {
        const target = document.querySelector(url.hash);
        if (target) {
          event.preventDefault();
          close();
          target.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
        }
      }
    });
    return link;
  }

  function messageNode(message) {
    const article = document.createElement("article");
    article.className = `support__msg${message.role === "user" ? " support__msg--user" : ""}`;
    if (message.role === "assistant") {
      const avatar = document.createElement("span");
      avatar.className = "support__avatar";
      avatar.setAttribute("aria-hidden", "true");
      avatar.textContent = "U";
      article.append(avatar);
    }
    const body = document.createElement("div");
    body.className = "support__msg-body";
    for (const part of paragraphs(message.content)) {
      const p = document.createElement("p");
      p.textContent = part;
      body.append(p);
    }
    if (message.role === "assistant" && message.next) body.append(nextButton(message.next));
    article.append(body);
    return article;
  }

  function paintThread() {
    els.thread.querySelectorAll(".support__msg").forEach((node) => node.remove());
    for (const message of state.messages) els.thread.append(messageNode(message));
    if (els.empty) els.empty.hidden = state.messages.length > 0;
    paintHuman();
  }

  function scrollToEnd() {
    window.requestAnimationFrame(() => {
      els.thread.lastElementChild?.scrollIntoView({ block: "nearest" });
    });
  }

  function add(message, save = true) {
    state.messages.push(message);
    state.messages = state.messages.slice(-MAX_STORED);
    if (save) store();
    els.thread.append(messageNode(message));
    if (els.empty) els.empty.hidden = true;
    paintHuman();
    scrollToEnd();
  }

  function setBusy(busy) {
    state.busy = busy;
    if (els.send) els.send.disabled = busy;
    if (els.input) els.input.setAttribute("aria-busy", busy ? "true" : "false");
    if (els.typing) els.typing.hidden = !busy;
    if (busy) scrollToEnd();
  }

  function failureMessage(message) {
    const fallback = nextFor(lang());
    const text =
      message ||
      (lang() === "de"
        ? "Der Assistent ist gerade nicht erreichbar. Sie können trotzdem das kostenlose Audit starten oder Ihre E-Mail auf die Warteliste setzen."
        : "The assistant is not available right now. You can still run the free audit or leave your email on the waitlist.");
    add({ role: "assistant", content: text, source: "fallback", next: fallback });
  }

  async function ask(question) {
    const clean = String(question || "").trim();
    if (!clean) return;
    if (clean.length > 600) {
      if (els.input) els.input.value = clean.slice(0, 600);
      return;
    }
    const history = state.messages
      .filter((message) => message.content)
      .slice(-MAX_SENT_HISTORY)
      .map((message) => ({ role: message.role, content: message.content }));

    // A newer question stops the older request; its answer cannot paint here.
    state.controller?.abort("superseded");
    state.controller = null;

    add({ role: "user", content: clean });
    if (els.input) els.input.value = "";
    setBusy(true);
    const controller = new AbortController();
    state.controller = controller;
    const timeout = window.setTimeout(() => controller.abort("timeout"), 18000);

    try {
      await paintFirst();
      if (state.controller !== controller) return;
      const response = await fetch(ASSISTANT_ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: clean, history, lang: lang(), mode: "support" }),
        signal: controller.signal,
      });
      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (state.controller !== controller) return;
      if (!response.ok || !payload?.ok || typeof payload.answer !== "string") {
        failureMessage(payload?.error?.message);
        return;
      }
      const answer = payload.answer.slice(0, 900);
      add({
        role: "assistant",
        content: answer,
        source: payload.source === "fallback" ? "fallback" : undefined,
        next: payload.next || nextFor(lang()),
      });
    } catch (error) {
      if (state.controller !== controller) return;
      if (error?.name === "AbortError" && controller.signal.reason !== "timeout") return;
      failureMessage("");
    } finally {
      window.clearTimeout(timeout);
      if (state.controller === controller) {
        state.controller = null;
        setBusy(false);
        if (state.open) els.input?.focus({ preventScroll: true });
      }
    }
  }

  function setOpen(open) {
    if (open === state.open) return;
    state.open = open;
    root.dataset.open = open ? "true" : "false";
    els.bubble.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      state.lastFocus = document.activeElement;
      els.panel.hidden = false;
      if (els.scrim) els.scrim.hidden = false;
      window.requestAnimationFrame(() => {
        els.panel.classList.add("is-open");
        els.close?.focus({ preventScroll: true });
      });
      return;
    }
    state.controller?.abort("closed");
    els.panel.classList.remove("is-open");
    if (els.scrim) els.scrim.hidden = true;
    window.setTimeout(() => {
      if (!state.open) els.panel.hidden = true;
    }, 180);
    const returnTo = state.lastFocus && document.contains(state.lastFocus) ? state.lastFocus : els.bubble;
    returnTo.focus?.({ preventScroll: true });
  }

  function close() {
    setOpen(false);
  }

  els.bubble.addEventListener("click", () => {
    void paintFirst(() => setOpen(true));
  });
  els.close?.addEventListener("click", close);
  els.scrim?.addEventListener("click", close);

  els.panel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...els.panel.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter(
      (node) => !node.hidden && node.offsetParent !== null,
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  root.querySelectorAll("[data-support-chip]").forEach((button) => {
    button.addEventListener("click", () => {
      const chip = CHIPS.find((item) => item.id === button.getAttribute("data-support-chip"));
      if (!chip) return;
      if (!chip.question) {
        els.input?.focus();
        return;
      }
      ask(chip.question[lang()] || chip.question.en);
    });
  });

  els.form?.addEventListener("submit", (event) => {
    event.preventDefault();
    const question = els.input?.value.trim() || "";
    if (!question) {
      els.input?.focus();
      return;
    }
    ask(question);
  });

  els.humanOpen?.addEventListener("click", () => {
    state.humanOpen = true;
    if (els.humanForm) {
      els.humanForm.hidden = false;
      els.humanOpen.hidden = true;
      els.humanForm.querySelector("input")?.focus();
    }
  });

  els.humanForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const input = els.humanForm.querySelector('input[type="email"]');
    const button = els.humanForm.querySelector('button[type="submit"]');
    const email = input?.value.trim() || "";
    if (!input || !button) return;
    if (!isEmail(email)) {
      if (els.humanMsg) els.humanMsg.textContent = copy("assistant.humanBad", "Check the email address.");
      input.focus();
      return;
    }
    const lastQuestion = [...state.messages].reverse().find((message) => message.role === "user")?.content || "Support chat";
    const note = `Support chat: ${lastQuestion}`.slice(0, 500);
    button.disabled = true;
    if (els.humanMsg) els.humanMsg.textContent = copy("assistant.humanSaving", "Saving…");
    await paintFirst();
    try {
      const response = await fetch(WAITLIST_ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, source: "assistant", note }),
      });
      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (response.ok && payload?.ok) {
        if (els.humanForm) els.humanForm.hidden = true;
        if (els.humanDone) els.humanDone.hidden = false;
        if (els.humanMsg) els.humanMsg.textContent = "";
        return;
      }
      if (els.humanMsg) els.humanMsg.textContent = payload?.error?.message || copy("assistant.humanFail", "Could not save that. Try again.");
    } catch {
      if (els.humanMsg) els.humanMsg.textContent = copy("assistant.humanFail", "Could not save that. Try again.");
    } finally {
      button.disabled = false;
    }
  });

  paintThread();
  applyTranslations(root);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) root.dataset.reduce = "true";
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mount, { once: true });
} else {
  mount();
}
