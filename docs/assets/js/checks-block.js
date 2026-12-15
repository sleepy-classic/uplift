// Uplift — the two extra blocks on the result page: accessibility and the
// template look. Loaded on its own after the answer is painted.
import { ACCESSIBILITY_NOT_RUN, accessibilityWords, checkAccessibility } from "./a11y.js?v=1.48.7";
import { checkTemplate, templateWords } from "./template.js?v=1.48.7";

/** One card per check, in the finding style. Shared by both extra blocks. */
function renderChecks(box, { heading, lede, results, w, note }) {
  const failed = results.filter((entry) => !entry.passed).length;

  const head = document.createElement("h3");
  head.className = "severity-head";
  const dot = document.createElement("span");
  dot.className = "severity-head__dot";
  dot.setAttribute("aria-hidden", "true");
  const name = document.createElement("span");
  name.textContent = heading;
  const count = document.createElement("span");
  count.className = "severity-head__count";
  count.textContent = String(failed);
  head.append(dot, name, count);

  const intro = document.createElement("p");
  intro.className = "finding__why";
  intro.textContent = lede;

  const cards = document.createElement("div");
  cards.style.display = "grid";
  cards.style.gap = "12px";
  for (const entry of results) {
    const card = document.createElement("article");
    card.className = "finding";
    card.dataset.severity = entry.passed ? "low" : "high";

    const top = document.createElement("div");
    top.className = "finding__top";
    const cardDot = document.createElement("span");
    cardDot.className = "finding__dot";
    cardDot.setAttribute("aria-hidden", "true");
    const title = document.createElement("h4");
    title.className = "finding__title";
    title.textContent = `${entry.title} — ${entry.passed ? w.pass : w.fail}`;
    top.append(cardDot, title);
    card.append(top);

    if (!entry.passed) {
      for (const item of entry.items) {
        const line = document.createElement("p");
        line.className = "finding__why";
        const label = document.createElement("b");
        label.textContent = `${w.element} `;
        const code = document.createElement("code");
        code.textContent = item.selector || item.element || "";
        const rest = document.createTextNode(item.detail ? ` — ${item.detail}` : "");
        line.append(label, code, rest);
        card.append(line);
      }
      if (entry.more) {
        const more = document.createElement("p");
        more.className = "finding__why";
        more.textContent = `+${entry.more}`;
        card.append(more);
      }
      const fix = document.createElement("p");
      fix.className = "finding__fix";
      const bold = document.createElement("b");
      bold.textContent = `${w.fail} `;
      fix.append(bold, document.createTextNode(entry.fix));
      card.append(fix);
    }
    cards.append(card);
  }

  const children = [head, intro, cards];
  if (note) {
    const rest = document.createElement("p");
    rest.className = "finding__why";
    rest.textContent = note;
    children.push(rest);
  }
  box.replaceChildren(...children);
  box.hidden = false;
  box.dataset.state = failed ? "fail" : "pass";
}

/** The accessibility block: five checks that ran, two that need a browser. */
function renderAccessibility(data) {
  const box = els.a11y;
  if (!box || !data?.html) {
    if (box) box.hidden = true;
    return;
  }
  const w = accessibilityWords(getLang());
  const note = ACCESSIBILITY_NOT_RUN.map((id) => `${w.rules[id]} — ${w.notRun[id]}`).join(" ");
  renderChecks(box, {
    heading: w.heading,
    lede: w.lede,
    note,
    w,
    results: checkAccessibility({ html: data.html, url: data.finalUrl || data.url, lang: getLang() }),
  });
}

/** The template look block: nine signs, all from the page's own HTML and CSS. */
function renderTemplate(data) {
  const box = els.template;
  if (!box || !data?.html) {
    if (box) box.hidden = true;
    return;
  }
  const w = templateWords(getLang());
  renderChecks(box, {
    heading: w.heading,
    lede: w.lede,
    w,
    results: checkTemplate({ html: data.html, url: data.finalUrl || data.url, lang: getLang() }),
  });
}


/** Render both blocks. Missing slots are skipped. */
export function render(data, { lang = "en", a11y = null, template = null } = {}) {
  if (!data?.html) return;
  const url = data.finalUrl || data.url;
  if (a11y) {
    const w = accessibilityWords(lang);
    const note = ACCESSIBILITY_NOT_RUN.map((id) => `${w.rules[id]} — ${w.notRun[id]}`).join(" ");
    renderChecks(a11y, { heading: w.heading, lede: w.lede, note, w, results: checkAccessibility({ html: data.html, url, lang }) });
  }
  if (template) {
    const w = templateWords(lang);
    renderChecks(template, { heading: w.heading, lede: w.lede, w, results: checkTemplate({ html: data.html, url, lang }) });
  }
}
