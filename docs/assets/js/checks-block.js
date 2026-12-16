// Uplift — the two extra blocks on the result page: accessibility and the
// template look. Loaded on its own after the answer is painted.
import { ACCESSIBILITY_NOT_RUN, accessibilityWords, checkAccessibility } from "./a11y.js?v=1.50.0";
import { checkTemplate, templateWords } from "./template.js?v=1.50.0";
import { checkPhone, judgeImages, measureImage, phoneFindingText, phoneWords } from "./phone.js?v=1.50.0";
import { statsSource } from "./study-stats.js?v=1.50.0";
import { cssNotes } from "./css-read.js?v=1.50.0";
import { renderFoundBox } from "./found.js?v=1.50.0";
import { prepareStatementData } from "./statement-data.js?v=1.50.0";

// Shown in a block's own text when the audit answer cut the page at 400,000
// characters. A cut page hides problems near its end, so the block says so.
const CUT_NOTE = {
  en: "The page is larger than 400,000 characters. Uplift cut it and read only the first 400,000, so some problems near the end of the page may not show here.",
  de: "Die Seite ist länger als 400.000 Zeichen. Uplift hat sie gekürzt und nur die ersten 400.000 gelesen, deshalb fehlen hier vielleicht Probleme am Seitenende.",
  es: "La página tiene más de 400.000 caracteres. Uplift la cortó y leyó solo los primeros 400.000, así que puede que falten problemas del final de la página.",
  fr: "La page dépasse 400 000 caractères. Uplift l'a coupée et n'a lu que les 400 000 premiers, donc certains problèmes en fin de page peuvent manquer ici.",
  tr: "Sayfa 400.000 karakterden uzun. Uplift sayfayı kesti ve yalnızca ilk 400.000 karakteri okudu; bu yüzden sayfanın sonundaki bazı sorunlar burada görünmeyebilir.",
};

/** The cut-page sentence for one block, or an empty string for a whole page. */
function cutNote(data, lang = "en") {
  if (!data || data.htmlTruncated !== true) return "";
  return CUT_NOTE[lang] || CUT_NOTE.en;
}

/** One card per check, in the finding style. Shared by the extra blocks. */
export function renderChecks(box, { heading, lede, results, w, note, source }) {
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
    // One real number from a published study, or nothing at all.
    if (entry.stat) {
      const stat = document.createElement("p");
      stat.className = "finding__why";
      stat.dataset.stat = entry.id;
      stat.textContent = entry.stat;
      card.append(stat);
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
  if (source) {
    const line = document.createElement("p");
    line.className = "finding__why small";
    line.dataset.statsSource = "";
    line.textContent = source;
    children.push(line);
  }
  box.replaceChildren(...children);
  box.hidden = false;
  box.dataset.state = failed ? "fail" : "pass";
}

const STATEMENT_LINK = {
  en: "Accessibility statement",
  de: "Barrierefreiheitserklärung",
  es: "Declaración de accesibilidad",
  fr: "Déclaration d'accessibilité",
  tr: "Erişilebilirlik beyanı",
};

/** Name the statement link in the visitor's language. */
function localizeStatementLink(lang = "en") {
  if (typeof document === "undefined") return;
  const link = document.querySelector("[data-statement-link]");
  if (link) link.textContent = STATEMENT_LINK[lang] || STATEMENT_LINK.en;
}

/** The accessibility block: five checks that ran, two that need a browser. */
function renderAccessibility(data) {
  const box = els.a11y;
  if (!box || !data?.html) {
    if (box) box.hidden = true;
    return [];
  }
  const w = accessibilityWords(getLang());
  const note = ACCESSIBILITY_NOT_RUN.map((id) => `${w.rules[id]} — ${w.notRun[id]}`).join(" ");
  const results = checkAccessibility({ html: data.html, url: data.finalUrl || data.url, lang: getLang() });
  renderChecks(box, { heading: w.heading, lede: w.lede, note, w, results, source: statsSource(getLang()) });
  return results;
}

/** The phone block: six checks on the page's own HTML and CSS. */
async function renderPhone(data, box, lang = "en") {
  if (!box || !data?.html) {
    if (box) box.hidden = true;
    return [];
  }
  const w = phoneWords(lang);
  const url = data.finalUrl || data.url || "";
  const { results, unjudged, images, cssNote } = checkPhone({ html: data.html, url, lang, styles: data.styles || null });

  // A cut page cannot be measured by its own length. The audit measured the
  // full page, so the HTML size check uses its real byte count.
  const htmlResult = results.find((entry) => entry.id === "html");
  const realBytes = Number(data.metrics?.htmlBytes);
  if (htmlResult && data.htmlTruncated && Number.isFinite(realBytes)) {
    const over = realBytes > 500 * 1024;
    htmlResult.passed = !over;
    htmlResult.items = over ? [{ selector: "<html>", detail: `${Math.round(realBytes / 1024)} KB of HTML before images.` }] : [];
    htmlResult.more = 0;
  }

  // The image check needs a real size. Measure, never estimate.
  const imagesResult = results.find((entry) => entry.id === "images");
  if (imagesResult && images.length) {
    const sizes = await Promise.all(images.map((image) => measureImage(image.src, url)));
    const judged = judgeImages(images, sizes, w);
    imagesResult.passed = judged.passed;
    imagesResult.items = judged.items;
    if (judged.unknown) unjudged.images = true;
  }

  const notRun = [];
  for (const id of ["tap", "header", "inputs", "images"]) {
    if (unjudged[id] && w.notRun[id]) notRun.push(`${w.rules[id]} — ${w.notRun[id]}`);
  }
  renderChecks(box, {
    heading: w.heading,
    lede: w.lede,
    note: [notRun.join(" "), cssNote, cutNote(data, lang)].filter(Boolean).join(" "),
    w,
    results,
    source: statsSource(lang),
  });
  return { results, unjudged };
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


/** Render the blocks. Missing slots are skipped. */
export async function render(data, { lang = "en", a11y = null, template = null, phone = null, google = null, onChecks = null } = {}) {
  localizeStatementLink(lang);
  if (!data?.html) return;
  const url = data.finalUrl || data.url;
  const found = [];
  const extraChecks = [];
  if (a11y) {
    const w = accessibilityWords(lang);
    const note = ACCESSIBILITY_NOT_RUN.map((id) => `${w.rules[id]} — ${w.notRun[id]}`).join(" ");
    const css = cssNotes(data.styles);
    const cut = cutNote(data, lang);
    const results = checkAccessibility({ html: data.html, url, lang, styles: data.styles || null });
    renderChecks(a11y, { heading: w.heading, lede: w.lede, note: [note, css, cut].filter(Boolean).join(" "), w, results, source: statsSource(lang) });
    for (const entry of results) {
      if (!entry.passed) {
        found.push({ id: entry.id, text: entry.title.replace(/\s*\([^)]*\)\s*$/, "") });
        extraChecks.push({ source: "a11y", id: entry.id, status: "fail" });
      }
    }
    for (const id of ACCESSIBILITY_NOT_RUN) {
      extraChecks.push({ source: "a11y", id, status: "cannot-tell" });
    }
  }
  if (template) {
    const w = templateWords(lang);
    const tCss = cssNotes(data.styles);
    renderChecks(template, {
      heading: w.heading,
      lede: w.lede,
      w,
      note: [tCss, cutNote(data, lang)].filter(Boolean).join(" "),
      results: checkTemplate({ html: data.html, url, lang, styles: data.styles || null }),
    });
  }
  if (phone) {
    const { results, unjudged } = await renderPhone(data, phone, lang);
    for (const entry of results) {
      if (unjudged?.[entry.id]) {
        extraChecks.push({ source: "phone", id: entry.id, status: "cannot-tell" });
      } else if (!entry.passed) {
        found.push({ id: entry.id, text: phoneFindingText(entry, lang) });
        extraChecks.push({ source: "phone", id: entry.id, status: "fail" });
      }
    }
    for (const id of ["tap", "header", "inputs", "images"]) {
      if (unjudged?.[id] && !extraChecks.some((entry) => entry.source === "phone" && entry.id === id)) {
        extraChecks.push({ source: "phone", id, status: "cannot-tell" });
      }
    }
  }
  const googleBox = google || (typeof document !== "undefined" ? document.querySelector("[data-google]") : null);
  if (googleBox) renderFoundBox(googleBox, data.foundByGoogle, lang);
  try {
    const prepared = prepareStatementData(data);
    prepared.extraChecks = extraChecks;
    localStorage.setItem("uplift:statement", JSON.stringify(prepared));
  } catch {
    // Private storage must not stop the result page.
  }
  if (onChecks) onChecks(found);
}
