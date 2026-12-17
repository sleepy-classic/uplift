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
  const statusOf = (entry) => entry.status || (entry.passed ? "pass" : "fail");
  const failed = results.filter((entry) => statusOf(entry) === "fail").length;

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
    const entryStatus = statusOf(entry);
    const card = document.createElement("article");
    card.className = "finding";
    card.dataset.severity = entryStatus === "fail" ? "high" : entryStatus === "cannot-tell" ? "medium" : "low";
    card.dataset.status = entryStatus;

    const top = document.createElement("div");
    top.className = "finding__top";
    const cardDot = document.createElement("span");
    cardDot.className = "finding__dot";
    cardDot.setAttribute("aria-hidden", "true");
    const title = document.createElement("h4");
    title.className = "finding__title";
    const statusWord = entryStatus === "pass" ? w.pass : entryStatus === "cannot-tell" ? (w.cannot || w.fail) : w.fail;
    title.textContent = `${entry.title} — ${statusWord}`;
    top.append(cardDot, title);
    card.append(top);

    if (entryStatus === "cannot-tell" && entry.detail) {
      const line = document.createElement("p");
      line.className = "finding__why";
      line.textContent = entry.detail;
      card.append(line);
    }
    if (entryStatus === "fail") {
      for (const item of entry.items || []) {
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
      const fixText = entry.fix || entry.detail || "";
      fix.append(bold, document.createTextNode(fixText));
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

const GENERATED_WORDS = {
  en: {
    heading: "Generated page basics — checked",
    lede: "These basics on the new page were checked from its HTML. Checked, not certified.",
    pass: "Checked.", fail: "Fix this.", cannot: "Cannot tell.",
    rules: {
      h1: "One h1 on the page",
      "heading-order": "Heading levels in order, without skips",
      "image-alt": "Every image has an alt attribute",
      "hero-image": "Hero image loads first",
      "alt-preserved": "Original alt text kept exactly",
      "focus-visible": "Visible keyboard focus ring",
      "form-labels": "Clear form labels, or owner fix listed",
      "phone-320": "No sideways scroll at 320 px",
    },
    fixes: {
      h1: "Keep one h1 for the main headline.",
      "heading-order": "Do not skip a heading level.",
      "image-alt": "Add an alt attribute. Use alt=\"\" for decoration.",
      "hero-image": "Mark the hero image eager and high priority, never lazy.",
      "alt-preserved": "Keep the original alt text exactly.",
      "focus-visible": "Add a :focus-visible rule.",
      "form-labels": "The owner should add a label for this field.",
      "phone-320": "Checked at 320 px in Chromium and WebKit in the test matrix.",
    },
    notYet: "No new page has been built yet. These checks run when Uplift makes it.",
    ownerFix: "The owner should fix this field",
  },
  de: {
    heading: "Grundlagen der neuen Seite — geprüft",
    lede: "Diese Grundlagen der neuen Seite wurden am HTML geprüft. Geprüft, nicht zertifiziert.",
    pass: "Geprüft.", fail: "So beheben Sie das:", cannot: "Nicht erkennbar.",
    rules: {
      h1: "Eine h1-Überschrift auf der Seite",
      "heading-order": "Überschriften in Reihenfolge, ohne Sprünge",
      "image-alt": "Jedes Bild hat ein alt-Attribut",
      "hero-image": "Hero-Bild lädt zuerst",
      "alt-preserved": "Ursprünglicher Alternativtext bleibt genau erhalten",
      "focus-visible": "Sichtbarer Fokusrahmen für die Tastatur",
      "form-labels": "Klare Formularbeschriftungen oder Hinweis an den Inhaber",
      "phone-320": "Kein seitliches Scrollen bei 320 px",
    },
    fixes: {
      h1: "Behalten Sie eine h1 für die Hauptüberschrift.",
      "heading-order": "Springen Sie nicht über eine Überschriftsebene.",
      "image-alt": "Ergänzen Sie ein alt-Attribut. alt=\"\" für Dekoration.",
      "hero-image": "Das Hero-Bild mit loading=\"eager\" und hoher Priorität laden, nie lazy.",
      "alt-preserved": "Behalten Sie den ursprünglichen Alternativtext genau.",
      "focus-visible": "Ergänzen Sie eine :focus-visible-Regel.",
      "form-labels": "Der Inhaber sollte eine Beschriftung für dieses Feld ergänzen.",
      "phone-320": "In der Testmatrix bei 320 px in Chromium und WebKit geprüft.",
    },
    notYet: "Es gibt noch keine neue Seite. Diese Prüfungen laufen, wenn Uplift sie baut.",
    ownerFix: "Der Inhaber sollte dieses Feld ergänzen",
  },
  es: {
    heading: "Conceptos básicos de la página nueva — comprobados",
    lede: "Estos puntos de la página nueva se comprobaron en su HTML. Comprobado, no certificado.",
    pass: "Comprobado.", fail: "Corregir.", cannot: "No se puede saber.",
    rules: {
      h1: "Un h1 en la página",
      "heading-order": "Niveles de encabezado en orden, sin saltos",
      "image-alt": "Cada imagen tiene un atributo alt",
      "hero-image": "La imagen principal carga primero",
      "alt-preserved": "El texto alternativo original se conserva exacto",
      "focus-visible": "Anillo de foco visible con el teclado",
      "form-labels": "Etiquetas claras, o un aviso al propietario",
      "phone-320": "Sin scroll lateral a 320 px",
    },
    fixes: {
      h1: "Mantenga un solo h1 para el titular principal.",
      "heading-order": "No salte ningún nivel de encabezado.",
      "image-alt": "Añada un atributo alt. Use alt=\"\" para decoración.",
      "hero-image": "Marcar la imagen principal como eager y prioridad alta, nunca lazy.",
      "alt-preserved": "Conserve el texto alternativo original exacto.",
      "focus-visible": "Añada una regla :focus-visible.",
      "form-labels": "El propietario debe añadir una etiqueta a este campo.",
      "phone-320": "Comprobado a 320 px en Chromium y WebKit en la matriz de pruebas.",
    },
    notYet: "Aún no hay una página nueva. Estas comprobaciones se hacen cuando Uplift la crea.",
    ownerFix: "El propietario debe corregir este campo",
  },
  fr: {
    heading: "Bases de la nouvelle page — vérifiées",
    lede: "Ces bases de la nouvelle page ont été vérifiées dans son HTML. Vérifié, pas certifié.",
    pass: "Vérifié.", fail: "À corriger.", cannot: "Impossible à savoir.",
    rules: {
      h1: "Un seul h1 sur la page",
      "heading-order": "Niveaux de titre dans l'ordre, sans saut",
      "image-alt": "Chaque image a un attribut alt",
      "hero-image": "L’image principale se charge en premier",
      "alt-preserved": "Le texte alternatif d'origine est gardé à l'identique",
      "focus-visible": "Anneau de focus visible au clavier",
      "form-labels": "Libellés clairs, ou consigne pour le propriétaire",
      "phone-320": "Pas de défilement latéral à 320 px",
    },
    fixes: {
      h1: "Gardez un seul h1 pour le titre principal.",
      "heading-order": "Ne sautez pas de niveau de titre.",
      "image-alt": "Ajoutez un attribut alt. Mettez alt=\"\" pour la décoration.",
      "hero-image": "Marquer l’image principale en eager et haute priorité, jamais lazy.",
      "alt-preserved": "Gardez le texte alternatif d'origine à l'identique.",
      "focus-visible": "Ajoutez une règle :focus-visible.",
      "form-labels": "Le propriétaire doit ajouter un libellé à ce champ.",
      "phone-320": "Vérifié à 320 px dans Chromium et WebKit dans la matrice de tests.",
    },
    notYet: "Aucune nouvelle page n'a encore été créée. Ces contrôles tournent quand Uplift la crée.",
    ownerFix: "Le propriétaire doit corriger ce champ",
  },
  tr: {
    heading: "Yeni sayfanın temelleri — kontrol edildi",
    lede: "Yeni sayfanın bu temelleri HTML üzerinden kontrol edildi. Kontrol edildi, sertifikalı değil.",
    pass: "Kontrol edildi.", fail: "Bunu düzeltin.", cannot: "Söylenemez.",
    rules: {
      h1: "Sayfada tek bir h1",
      "heading-order": "Başlık düzeyleri sırayla, atlama yok",
      "image-alt": "Her resimde bir alt özniteliği var",
      "hero-image": "Ana görsel ilk yüklenir",
      "alt-preserved": "Özgün alt metni tam olarak korunuyor",
      "focus-visible": "Klavye için görünür odak halkası",
      "form-labels": "Açık form etiketleri ya da sahibi için uyarı",
      "phone-320": "320 px'te yana kaydırma yok",
    },
    fixes: {
      h1: "Ana başlık için tek bir h1 tutun.",
      "heading-order": "Başlık düzeyini atlamayın.",
      "image-alt": "Bir alt özniteliği ekleyin. Dekorasyon için alt=\"\" kullanın.",
      "hero-image": "Ana görseli eager ve yüksek öncelikli yap, asla lazy değil.",
      "alt-preserved": "Özgün alt metnini tam olarak koruyun.",
      "focus-visible": "Bir :focus-visible kuralı ekleyin.",
      "form-labels": "Sahibi bu alana bir etiket eklemelidir.",
      "phone-320": "Test matrisinde 320 px'te Chromium ve WebKit ile kontrol edilir.",
    },
    notYet: "Henüz yeni bir sayfa yok. Bu kontroller Uplift sayfayı oluştururken çalışır.",
    ownerFix: "Sahibi bu alanı düzeltmeli",
  },
};

const generatedWords = (lang) => GENERATED_WORDS[lang] || GENERATED_WORDS.en;

function generatedChecks(html, sourceHtml, url, w) {
  const doc = new DOMParser().parseFromString(String(html || ""), "text/html");
  const headings = [...doc.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((node) => Number(node.tagName.slice(1)));
  const h1 = headings.filter((level) => level === 1).length;
  let skipped = 0;
  for (let i = 1; i < headings.length; i += 1) if (headings[i] - headings[i - 1] > 1) skipped += 1;
  const images = [...doc.querySelectorAll("img")];
  const missingAlt = images.filter((img) => !img.hasAttribute("alt"));
  const css = [...doc.querySelectorAll("style")].map((node) => node.textContent || "").join("\n");
  const hasFocus = /:focus-visible\b/.test(css) || /:focus-visible\b/.test(String(html || ""));
  let hero = null;
  let explicitHero = false;
  if (images.length) {
    const hint = (img) => {
      if (img.hasAttribute("data-hero") || img.hasAttribute("data-hero-img")) return 100;
      if (/hero|banner|masthead|cover|splash/i.test(`${img.className || ""} ${img.id || ""}`)) return 50;
      for (let node = img.parentElement; node; node = node.parentElement) {
        if (/hero|banner|masthead|cover|splash/i.test(`${node.tagName || ""} ${node.className || ""} ${node.id || ""}`)) return 20;
      }
      return 0;
    };
    const galleryish = (img) => {
      if (img.hasAttribute("data-gallery-img")) return true;
      for (let node = img; node && node.nodeType === 1; node = node.parentElement) {
        if (/gallery|carousel|slider|lightbox|thumbnail/i.test(`${node.className || ""} ${node.id || ""}`)) return true;
      }
      return false;
    };
    const scored = images.map((img, index) => ({ img, index, hint: hint(img) }));
    const explicit = scored.filter((entry) => entry.hint > 0);
    explicitHero = explicit.length > 0;
    if (explicit.length) {
      hero = explicit.sort((a, b) => (b.hint - a.hint) || (a.index - b.index))[0].img;
    } else {
      const textBefore = (img) => {
        try {
          if (!doc.body) return 0;
          const range = doc.createRange();
          range.setStart(doc.body, 0);
          range.setEndBefore(img);
          return range.toString().replace(/\s+/g, " ").trim().length;
        } catch { return 0; }
      };
      const content = scored.filter((entry) => {
        const text = `${entry.img.getAttribute("src") || ""} ${entry.img.getAttribute("alt") || ""} ${entry.img.className || ""} ${entry.img.id || ""}`;
        const logoish = /(^|[\s._/-])(logo|logotype|favicon|sprite|avatar|icon)([\s._/-]|$)/i.test(text) || Boolean(entry.img.closest("header"));
        return !galleryish(entry.img) && (!logoish || /hero|banner/i.test(text));
      });
      const firstScreen = content.filter((entry) => textBefore(entry.img) <= 500);
      const logo = scored.find((entry) => /(^|[\s._/-])(logo|logotype|favicon|sprite|avatar|icon)([\s._/-]|$)/i.test(`${entry.img.getAttribute("src") || ""} ${entry.img.getAttribute("alt") || ""} ${entry.img.className || ""} ${entry.img.id || ""}`) || entry.img.closest("header"));
      if (firstScreen.length) hero = firstScreen[0].img;
      else if (logo) hero = logo.img;
      else if (content.length) hero = content[0].img;
      else hero = scored[0].img;
    }
  }
  let heroStatus = "cannot-tell";
  let heroDetail = "no image";
  const heroBackground = /(?:hero|banner|masthead|cover|splash)[^{}]*\{[^{}]*background(?:-image)?\s*:[^{}]*url\s*\(/i.test(css)
    || [...doc.querySelectorAll("[class*=hero],[class*=banner],[class*=masthead],[class*=cover],[class*=splash],#hero,#banner")]
      .some((node) => /background(?:-image)?\s*:[^;]*url\s*\(/i.test(node.getAttribute("style") || ""));
  if (heroBackground && !explicitHero) {
    heroDetail = "CSS background";
  } else if (hero) {
    const loading = (hero.getAttribute("loading") || "").toLowerCase();
    const priority = (hero.getAttribute("fetchpriority") || "").toLowerCase();
    const decoding = (hero.getAttribute("decoding") || "").toLowerCase();
    const good = loading === "eager" && priority === "high" && decoding !== "async";
    heroStatus = good ? "pass" : "fail";
    heroDetail = good ? "eager, high" : loading === "lazy" ? "lazy" : "eager/high missing";
  }
  const sourceDoc = sourceHtml ? new DOMParser().parseFromString(String(sourceHtml), "text/html") : null;
  let altChanged = null;
  if (sourceDoc) {
    const sourceAlt = new Map();
    const base = url || "about:blank";
    const abs = (value) => { try { return new URL(value, base).href; } catch { return value; } };
    for (const img of sourceDoc.querySelectorAll("img")) {
      if (img.getAttribute("src")) sourceAlt.set(abs(img.getAttribute("src")), { has: img.hasAttribute("alt"), alt: img.getAttribute("alt") ?? "" });
    }
    altChanged = 0;
    for (const img of images) {
      const key = abs(img.getAttribute("src") || "");
      const before = sourceAlt.get(key);
      if (!before) continue;
      if (before.has !== img.hasAttribute("alt") || before.alt !== (img.getAttribute("alt") ?? "")) altChanged += 1;
    }
  }
  const labelled = new Set([...doc.querySelectorAll("label[for]")].map((label) => label.getAttribute("for")));
  const labels = [...doc.querySelectorAll("label")];
  const unlabeled = [];
  for (const field of doc.querySelectorAll("input,select,textarea")) {
    const tag = field.tagName.toLowerCase();
    const type = (field.getAttribute("type") || (tag === "input" ? "text" : tag)).toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(type)) continue;
    if (field.getAttribute("aria-label") || field.getAttribute("aria-labelledby") || field.getAttribute("title")) continue;
    if (field.id && labelled.has(field.id)) continue;
    if (labels.some((label) => label.contains(field))) continue;
    unlabeled.push(field.getAttribute("name") || field.getAttribute("id") || field.getAttribute("placeholder") || type);
  }
  const checks = [
    { id: "h1", title: w.rules.h1, status: h1 === 1 ? "pass" : "fail", detail: h1 === 1 ? "1 h1" : `${h1} h1`, fix: w.fixes.h1 },
    { id: "heading-order", title: w.rules["heading-order"], status: skipped === 0 ? "pass" : "fail", detail: skipped === 0 ? "0 skips" : `${skipped} skips`, fix: w.fixes["heading-order"] },
    { id: "image-alt", title: w.rules["image-alt"], status: missingAlt.length === 0 ? "pass" : "fail", detail: missingAlt.length === 0 ? `${images.length} / ${images.length}` : `${missingAlt.length} / ${images.length}`, fix: w.fixes["image-alt"] },
    { id: "hero-image", title: w.rules["hero-image"], status: heroStatus, detail: heroDetail, fix: w.fixes["hero-image"] },
    { id: "alt-preserved", title: w.rules["alt-preserved"], status: altChanged === null ? "cannot-tell" : altChanged === 0 ? "pass" : "fail", detail: altChanged === null ? "" : altChanged === 0 ? "same" : `${altChanged} changed`, fix: w.fixes["alt-preserved"] },
    { id: "focus-visible", title: w.rules["focus-visible"], status: hasFocus ? "pass" : "fail", detail: hasFocus ? ":focus-visible" : "no rule", fix: w.fixes["focus-visible"] },
    { id: "form-labels", title: w.rules["form-labels"], status: unlabeled.length ? "fail" : "pass", detail: unlabeled.length ? `${w.ownerFix}: ${unlabeled.join(", ")}` : "0", fix: w.fixes["form-labels"] },
    { id: "phone-320", title: w.rules["phone-320"], status: "cannot-tell", detail: "320 px", fix: w.fixes["phone-320"] },
  ];
  return checks.map((entry) => ({ ...entry, passed: entry.status === "pass" }));
}

let generatedWatch = null;
let generatedState = { data: null, lang: "en" };

function generatedHtmlNow() {
  for (const selector of ["[data-upgrade-frame]", "[data-preview-iframe]"]) {
    const frame = document.querySelector(selector);
    if (!frame) continue;
    const html = frame.getAttribute("srcdoc") || frame.srcdoc || "";
    if (html && html.trim()) return html;
  }
  try {
    const saved = JSON.parse(localStorage.getItem("uplift:last-upgrade") || "null");
    if (saved?.html) return saved.html;
  } catch { /* storage may be off */ }
  return "";
}

function renderGenerated(box, data, lang) {
  if (!box) return;
  const w = generatedWords(lang);
  const html = generatedHtmlNow();
  const list = html
    ? generatedChecks(html, data?.html || "", data?.finalUrl || data?.url || "", w)
    : Object.keys(w.rules).map((id) => ({ id, title: w.rules[id], status: "cannot-tell", passed: false, detail: "", fix: w.fixes[id] }));
  renderChecks(box, {
    heading: w.heading,
    lede: w.lede,
    w,
    results: list,
    note: html ? "" : w.notYet,
  });
}

function watchGenerated(data, lang) {
  generatedState = { data, lang };
  const box = document.querySelector("[data-generated]");
  if (!box) return;
  renderGenerated(box, data, lang);
  if (generatedWatch) return;
  const rerun = () => {
    const next = document.querySelector("[data-generated]");
    if (next) renderGenerated(next, generatedState.data, generatedState.lang);
  };
  generatedWatch = new MutationObserver(rerun);
  for (const selector of ["[data-upgrade-frame]", "[data-preview-iframe]"]) {
    const frame = document.querySelector(selector);
    if (frame) generatedWatch.observe(frame, { attributes: true, attributeFilter: ["srcdoc", "src"] });
  }
  document.addEventListener("load", (event) => {
    if (event.target && /^(IFRAME)$/i.test(event.target.tagName || "")) rerun();
  }, true);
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


const breathe = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

/** Render the blocks one paint at a time. Missing slots are skipped. */
export async function render(data, { lang = "en", a11y = null, template = null, phone = null, google = null, onChecks = null } = {}) {
  await breathe();
  localizeStatementLink(lang);
  if (!data?.html) return;
  await breathe();
  watchGenerated(data, lang);
  const url = data.finalUrl || data.url;
  const found = [];
  const extraChecks = [];
  if (a11y) {
    await breathe();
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
    await breathe();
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
    await breathe();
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
  await breathe();
  const googleBox = google || (typeof document !== "undefined" ? document.querySelector("[data-google]") : null);
  if (googleBox) renderFoundBox(googleBox, data.foundByGoogle, lang);
  try {
    const prepared = prepareStatementData(data);
    prepared.extraChecks = extraChecks;
    localStorage.setItem("uplift:statement", JSON.stringify(prepared));
  } catch {
    // Private storage must not stop the result page.
  }
  await breathe();
  if (onChecks) onChecks(found);
}
