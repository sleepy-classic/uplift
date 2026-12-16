// Uplift — the accessibility statement page. It reads the saved check from
// this browser, builds the statement in the reader's language, and lets the
// visitor print or save it. A missing contact detail gets a blank line.
import { initLanguage, getLang } from "./i18n.js?v=1.50.0";
import { initAura, initReveal, initTheme, registerServiceWorker } from "./ui.js?v=1.50.0";
import { buildAccessibilityStatement, statementWords } from "./statement.js?v=1.50.0";
import { prepareStatementData } from "./statement-data.js?v=1.50.0";

const els = {
  article: document.querySelector("[data-statement]"),
  actions: document.querySelector("[data-statement-actions]"),
  print: document.querySelector("[data-print]"),
  back: document.querySelector("[data-back]"),
  note: document.querySelector("[data-contact-note]"),
  empty: document.querySelector("[data-statement-empty]"),
  emptyTitle: document.querySelector("[data-empty-title]"),
  emptyBody: document.querySelector("[data-empty-body]"),
  emptyCta: document.querySelector("[data-empty-cta]"),
};

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

function readStatementData() {
  const saved = readJson("uplift:statement");
  if (saved && (saved.host || saved.url || saved.name || saved.html)) return saved;
  const last = readJson("uplift:last-check");
  if (last && (last.host || last.url)) return prepareStatementData({ ...last, html: "" });
  return null;
}

function text(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = value;
  return node;
}

function renderStatement(statement, data, w) {
  const frag = document.createDocumentFragment();
  frag.append(text("h1", "statement-title", statement.title));

  for (const section of statement.sections) {
    const block = document.createElement("section");
    block.className = "statement-section";
    block.dataset.section = section.id;
    if (section.status) block.dataset.status = section.status;

    const heading = text("h2", "statement-h2", "");
    const number = text("span", "statement-num", section.number);
    number.setAttribute("aria-hidden", "true");
    heading.append(number, document.createTextNode(section.heading));
    block.append(heading);

    for (const paragraph of section.paragraphs || []) {
      if (section.id === "contact" && section.blankContact && paragraph.startsWith(`${w.contactLabel}:`)) {
        const field = document.createElement("div");
        field.className = "statement-field";
        field.append(text("span", "statement-field__label", `${w.contactLabel}:`));
        const blank = document.createElement("span");
        blank.className = "statement-blank";
        blank.setAttribute("contenteditable", "true");
        blank.setAttribute("role", "textbox");
        blank.setAttribute("aria-label", w.contactLabel);
        blank.setAttribute("spellcheck", "false");
        field.append(blank);
        block.append(field);
        continue;
      }
      block.append(text("p", "statement-p", paragraph));
    }

    if (section.items?.length) {
      const list = document.createElement("dl");
      list.className = "statement-use";
      for (const item of section.items) {
        const row = document.createElement("div");
        row.className = "statement-use__row";
        row.dataset.use = item.id;
        row.append(text("dt", "statement-use__label", item.label));
        row.append(text("dd", "statement-use__text", item.text));
        list.append(row);
      }
      block.append(list);
    }

    if (section.gaps?.length) {
      const list = document.createElement("ul");
      list.className = "statement-gaps";
      for (const gap of section.gaps) {
        const item = text("li", "statement-gap", gap.text);
        item.dataset.gap = gap.id || "";
        item.dataset.status = gap.status || "fail";
        list.append(item);
      }
      block.append(list);
    }
    frag.append(block);
  }

  const facts = document.createElement("footer");
  facts.className = "statement-facts";
  for (const fact of statement.facts || []) facts.append(text("p", "", fact));
  frag.append(facts);

  els.article.replaceChildren(frag);
  els.article.hidden = false;
  els.article.dataset.host = data.host || "";
}

function paint() {
  const lang = getLang();
  const w = statementWords(lang);
  const data = readStatementData();
  if (!data) {
    if (els.article) {
      els.article.hidden = true;
      els.article.replaceChildren();
    }
    if (els.actions) els.actions.hidden = true;
    if (els.note) {
      els.note.hidden = true;
      els.note.replaceChildren();
    }
    if (els.empty) els.empty.hidden = false;
    if (els.emptyTitle) els.emptyTitle.textContent = w.emptyTitle;
    if (els.emptyBody) els.emptyBody.textContent = w.emptyBody;
    if (els.emptyCta) els.emptyCta.textContent = w.emptyCta;
    document.title = `${w.emptyTitle} — Uplift`;
    return;
  }

  const statement = buildAccessibilityStatement(data, { lang, now: data.checkedAt || new Date() });
  if (els.empty) els.empty.hidden = true;
  if (els.actions) els.actions.hidden = false;
  if (els.print) els.print.textContent = w.printButton;
  if (els.back) {
    els.back.textContent = w.backLink;
    els.back.href = data.url ? `/result?u=${encodeURIComponent(data.url)}` : "/result";
  }
  if (els.note) {
    if (statement.blankContact && els.article) {
      els.note.replaceChildren();
      const label = text("strong", "", w.onScreenLabel);
      els.note.append(label, document.createTextNode(` ${w.screenNoContact}`));
      els.note.hidden = false;
    } else {
      els.note.hidden = true;
      els.note.replaceChildren();
    }
  }
  document.title = statement.documentTitle;
  renderStatement(statement, data, w);
}

els.print?.addEventListener("click", () => {
  window.print();
});

initLanguage();
initTheme();
initAura();
registerServiceWorker();
paint();
initReveal();
document.addEventListener("uplift:lang", () => {
  paint();
  initReveal();
});
