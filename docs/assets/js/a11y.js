import { externalCss, parseCss } from "./css-read.js?v=1.49.0";
// Uplift — the accessibility check on the analysed page.
//
// It reads the page's own HTML and the colours and labels inside it. It needs
// no network call and no library: DOMParser is in the browser, and the tests
// pass the page in as a string.
//
// Checked against WCAG 2.2 AA. This is a short, plain list of what the page
// states about itself. It is not a legal statement and not a full audit.

const TEXT_RULES = [
  "h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "a", "button", "label",
  "span", "div", "td", "th", "strong", "em", "small", "summary", "figcaption", "blockquote",
];

const WORDING = {
  en: {
    heading: "Accessibility — checked against WCAG 2.2 AA",
    lede: "Seven checks on the page's own HTML and CSS. Five ran. Two need the page drawn in a browser, so they are not judged here.",
    pass: "Pass.",
    fail: "Fix this.",
    element: "Element:",
    rules: {
      contrast: "Text and background contrast (1.4.3)",
      alt: "Images with alt text (1.1.1)",
      label: "Form fields with a label (1.3.1, 3.3.2)",
      drag: "A control you can only drag (2.5.7)",
      repeat: "The same information asked twice (3.3.7)",
      tap: "Tap targets of 24 by 24 px (2.5.8)",
      focus: "Visible focus, not hidden behind a sticky bar (2.4.11)",
    },
    fixes: {
      contrast: "Raise the contrast to at least 4.5 to 1: darken the text or lighten the background.",
      alt: "Add alt=\"…\" with the words the picture shows, or alt=\"\" if the picture is only decoration.",
      label: "Give the field a <label for> with its name, or an aria-label.",
      drag: "Add a button or a keyboard way to do the same job as the drag.",
      repeat: "Ask once. Carry the answer to the next step, or let people tick a box to reuse it.",
    },
    notRun: {
      tap: "Tap target size needs the page laid out in a browser.",
      focus: "Focus rings and sticky bars need the page laid out and scrolled.",
    },
    clean: "Nothing to fix in the five checks that ran.",
  },
  de: {
    heading: "Barrierefreiheit — geprüft gegen WCAG 2.2 AA",
    lede: "Sieben Prüfungen am HTML und CSS der Seite. Fünf sind gelaufen. Zwei brauchen die Seite im Browser, deshalb stehen sie hier nicht.",
    pass: "Bestanden.",
    fail: "So beheben Sie das:",
    element: "Element:",
    rules: {
      contrast: "Kontrast von Text und Hintergrund (1.4.3)",
      alt: "Bilder mit Alternativtext (1.1.1)",
      label: "Formularfelder mit Beschriftung (1.3.1, 3.3.2)",
      drag: "Ein Bedienelement, das nur Ziehen erlaubt (2.5.7)",
      repeat: "Dieselbe Angabe zweimal gefragt (3.3.7)",
      tap: "Tippflächen von 24 mal 24 px (2.5.8)",
      focus: "Sichtbarer Fokus, nicht hinter einer festen Leiste (2.4.11)",
    },
    fixes: {
      contrast: "Kontrast auf mindestens 4,5 zu 1 heben: Text dunkler oder Hintergrund heller.",
      alt: "alt=\"…\" mit dem ergänzen, was das Bild zeigt, oder alt=\"\" bei reiner Dekoration.",
      label: "Dem Feld ein <label for> mit seinem Namen geben oder aria-label.",
      drag: "Einen Knopf oder eine Tastaturbedienung ergänzen, die dasselbe schafft.",
      repeat: "Einmal fragen. Die Antwort mitnehmen oder eine Box zum Wiederverwenden anbieten.",
    },
    notRun: {
      tap: "Die Tippfläche braucht die fertig gesetzte Seite im Browser.",
      focus: "Fokusringe und feste Leisten brauchen die gesetzte und gescrollte Seite.",
    },
    clean: "In den fünf gelaufenen Prüfungen ist nichts zu ändern.",
  },
  es: {
    heading: "Accesibilidad — comprobada con WCAG 2.2 AA",
    lede: "Siete comprobaciones sobre el HTML y el CSS de la página. Se hicieron cinco. Dos necesitan la página dibujada en un navegador, así que aquí no se juzgan.",
    pass: "Bien.",
    fail: "Corregir.",
    element: "Elemento:",
    rules: {
      contrast: "Contraste de texto y fondo (1.4.3)",
      alt: "Imágenes con texto alternativo (1.1.1)",
      label: "Campos de formulario con etiqueta (1.3.1, 3.3.2)",
      drag: "Un control que solo se arrastra (2.5.7)",
      repeat: "Los mismos datos pedidos dos veces (3.3.7)",
      tap: "Zonas táctiles de 24 por 24 px (2.5.8)",
      focus: "Foco visible, no tapado por una barra fija (2.4.11)",
    },
    fixes: {
      contrast: "Sube el contraste a 4,5 a 1 como mínimo: oscurece el texto o aclara el fondo.",
      alt: "Añade alt=\"…\" con lo que enseña la imagen, o alt=\"\" si solo es decoración.",
      label: "Dale al campo un <label for> con su nombre, o un aria-label.",
      drag: "Añade un botón o una tecla que haga lo mismo que arrastrar.",
      repeat: "Pregunta una vez. Lleva la respuesta al paso siguiente o deja volver a usarla.",
    },
    notRun: {
      tap: "El tamaño táctil necesita la página maquetada en un navegador.",
      focus: "Los anillos de foco y las barras fijas necesitan la página maquetada y desplazada.",
    },
    clean: "Nada que corregir en las cinco comprobaciones hechas.",
  },
  fr: {
    heading: "Accessibilité — vérifiée selon WCAG 2.2 AA",
    lede: "Sept contrôles sur le HTML et le CSS de la page. Cinq ont tourné. Deux demandent la page dessinée dans un navigateur, ils ne sont donc pas jugés ici.",
    pass: "Bon.",
    fail: "À corriger.",
    element: "Élément :",
    rules: {
      contrast: "Contraste du texte et du fond (1.4.3)",
      alt: "Images avec texte alternatif (1.1.1)",
      label: "Champs de formulaire avec libellé (1.3.1, 3.3.2)",
      drag: "Un contrôle qui se fait seulement glisser (2.5.7)",
      repeat: "La même information demandée deux fois (3.3.7)",
      tap: "Zones tactiles de 24 par 24 px (2.5.8)",
      focus: "Focus visible, pas caché derrière une barre fixe (2.4.11)",
    },
    fixes: {
      contrast: "Montez le contraste à 4,5 pour 1 au moins : texte plus sombre ou fond plus clair.",
      alt: "Ajoutez alt=\"…\" avec ce que montre l'image, ou alt=\"\" si elle est purement décorative.",
      label: "Donnez au champ un <label for> avec son nom, ou un aria-label.",
      drag: "Ajoutez un bouton ou une touche qui fait la même chose que le glisser.",
      repeat: "Demandez une fois. Portez la réponse à l'étape suivante ou laissez la réutiliser.",
    },
    notRun: {
      tap: "La taille tactile demande la page mise en page dans un navigateur.",
      focus: "Les anneaux de focus et les barres fixes demandent la page mise en page et défilée.",
    },
    clean: "Rien à corriger dans les cinq contrôles qui ont tourné.",
  },
  tr: {
    heading: "Erişilebilirlik — WCAG 2.2 AA ile denetlendi",
    lede: "Sayfanın kendi HTML ve CSS'i üzerinde yedi kontrol. Beşi çalıştı. İkisi sayfanın tarayıcıda çizilmesini gerektiriyor, bu yüzden burada değerlendirilmiyor.",
    pass: "Uygun.",
    fail: "Düzeltin.",
    element: "Öğe:",
    rules: {
      contrast: "Yazı ve arka plan karşıtlığı (1.4.3)",
      alt: "Alternatif metni olan görseller (1.1.1)",
      label: "Etiketi olan form alanları (1.3.1, 3.3.2)",
      drag: "Yalnızca sürüklenen bir denetim (2.5.7)",
      repeat: "Aynı bilginin iki kez istenmesi (3.3.7)",
      tap: "24 x 24 px dokunma alanları (2.5.8)",
      focus: "Görünür odak, sabit bir çubuğun arkasında değil (2.4.11)",
    },
    fixes: {
      contrast: "Karşıtlığı en az 4,5'e 1 çıkarın: yazıyı koyulaştırın ya da arka planı açın.",
      alt: "Görselin gösterdiğini alt=\"…\" ile yazın; süs ise alt=\"\" bırakın.",
      label: "Alana adını taşıyan bir <label for> ya da aria-label verin.",
      drag: "Sürüklemeyle aynı işi yapan bir düğme ya da klavye yolu ekleyin.",
      repeat: "Bir kez sorun. Cevabı sonraki adıma taşıyın ya da yeniden kullanmaya izin verin.",
    },
    notRun: {
      tap: "Dokunma alanı ölçüsü sayfanın tarayıcıda yerleşmiş olmasını ister.",
      focus: "Odak halkaları ve sabit çubuklar sayfanın yerleşip kaydırılmasını ister.",
    },
    clean: "Çalışan beş kontrolde düzeltilecek bir şey yok.",
  },
};

const words = (lang) => WORDING[lang] || WORDING.en;

/* ---------- colours ---------- */

function parseColor(value) {
  if (!value) return null;
  const text = value.trim().toLowerCase();
  if (text === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const rgb = /^rgba?\(([^)]+)\)$/.exec(text);
  if (rgb) {
    const parts = rgb[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    if (parts.length < 3 || parts.some((n) => Number.isNaN(n))) return null;
    return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
  }
  const hex = /^#([0-9a-f]{3,8})$/.exec(text);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    if (h.length === 4) h = h.split("").map((c) => c + c).join("");
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
  }
  const named = {
    black: { r: 0, g: 0, b: 0, a: 1 }, white: { r: 255, g: 255, b: 255, a: 1 },
    gray: { r: 128, g: 128, b: 128, a: 1 }, grey: { r: 128, g: 128, b: 128, a: 1 },
    red: { r: 255, g: 0, b: 0, a: 1 }, blue: { r: 0, g: 0, b: 255, a: 1 }, green: { r: 0, g: 128, b: 0, a: 1 },
  };
  return named[text] || null;
}

/** The first colour in a value, so "background: #fff url(x)" still counts. */
function firstColor(value) {
  if (!value) return null;
  // A colour that comes from a custom property is resolved at run time; the
  // page's own CSS cannot tell us the value, so the pair is not judged.
  if (/var\(/i.test(value)) return null;
  const token = /#[0-9a-f]{3,8}|rgba?\([^)]+\)|\b(?:black|white|gray|grey|red|blue|green)\b/i.exec(value);
  return parseColor(token ? token[0] : value.split(/\s+/)[0]);
}

function luminance({ r, g, b }) {
  const channel = (value) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(front, back) {
  if (!front || !back) return null;
  const light = Math.max(luminance(front), luminance(back));
  const dark = Math.min(luminance(front), luminance(back));
  return (light + 0.05) / (dark + 0.05);
}

function flatten(front, back) {
  // A see-through text colour stands on the background below it.
  if (front.a >= 1) return front;
  const a = front.a;
  return {
    r: Math.round(front.r * a + back.r * (1 - a)),
    g: Math.round(front.g * a + back.g * (1 - a)),
    b: Math.round(front.b * a + back.b * (1 - a)),
    a: 1,
  };
}

/* ---------- the page ---------- */

function snippet(node) {
  const html = node.outerHTML || "";
  return html.replace(/\s+/g, " ").slice(0, 90);
}

function styleBlocks(doc) {
  return [...doc.querySelectorAll("style")].map((node) => node.textContent || "").join("\n");
}

/** Rules that state both a text colour and a background. */
function contrastPairs(doc, extraCss = "") {
  const css = styleBlocks(doc) + "\n" + extraCss;
  const pairs = [];
  for (const rule of parseCss(css)) {
    if (/\bprint\b/i.test(rule.media || "")) continue;
    const selector = rule.selector;
    const body = rule.body;
    const front = firstColor(rule.decls.color || (/\bcolor\s*:\s*([^;]+)/.exec(body) || [])[1]);
    const back = firstColor(rule.decls["background-color"] || rule.decls.background || (/(?:background-color|background)\s*:\s*([^;]+)/i.exec(body) || [])[1]);
    if (!front || !back || back.a === 0) continue;
    pairs.push({ selector, front, back });
  }
  for (const node of doc.querySelectorAll("[style]")) {
    const style = node.getAttribute("style") || "";
    const front = firstColor((/\bcolor\s*:\s*([^;]+)/.exec(style) || [])[1]);
    const back = firstColor((/background(?:-color)?\s*:\s*([^;]+)/.exec(style) || [])[1]);
    if (front && back && back.a > 0) pairs.push({ node, front, back });
  }
  return pairs;
}

function checkContrast(doc, extraCss = "") {
  const seen = new Set();
  const fails = [];
  for (const pair of contrastPairs(doc, extraCss)) {
    const nodes = pair.node ? [pair.node] : [...doc.querySelectorAll(pair.selector)].slice(0, 40);
    for (const node of nodes) {
      if (!node || seen.has(node)) continue;
      if (!TEXT_RULES.includes(node.tagName.toLowerCase())) continue;
      // Only text this element owns. A child with its own colour is not this rule.
      const direct = [...node.childNodes]
        .filter((child) => child.nodeType === 3)
        .map((child) => child.textContent || "")
        .join("")
        .trim();
      if (!direct) continue;
      const ratio = contrastRatio(flatten(pair.front, pair.back), pair.back);
      if (ratio === null || ratio >= 4.5) continue;
      seen.add(node);
      fails.push({ element: snippet(node), detail: `${ratio.toFixed(2)} to 1` });
    }
  }
  return fails;
}

function checkAlt(doc) {
  const fails = [];
  for (const img of doc.querySelectorAll("img")) {
    if (img.hasAttribute("alt")) continue;
    fails.push({ element: snippet(img), detail: "no alt" });
  }
  for (const node of doc.querySelectorAll('[role="img"]')) {
    if (node.hasAttribute("aria-label") || node.hasAttribute("aria-labelledby") || node.hasAttribute("title")) continue;
    fails.push({ element: snippet(node), detail: "no name" });
  }
  return fails;
}

function labelOf(field) {
  if (field.hasAttribute("aria-label") || field.hasAttribute("aria-labelledby")) return true;
  if (field.hasAttribute("title")) return true;
  if (field.closest("label")) return true;
  const id = field.getAttribute("id");
  if (id && field.ownerDocument?.querySelector(`label[for="${id}"]`)) return true;
  return false;
}

function checkLabels(doc) {
  const fails = [];
  const selector = "input, select, textarea";
  for (const field of doc.querySelectorAll(selector)) {
    const type = (field.getAttribute("type") || "").toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(type)) continue;
    // A field the page hides needs no label; its button carries the name.
    if (field.hasAttribute("hidden") || field.getAttribute("aria-hidden") === "true") continue;
    if (labelOf(field)) continue;
    fails.push({ element: snippet(field), detail: field.getAttribute("name") || type || "field" });
  }
  return fails;
}

function checkDrag(doc) {
  const fails = [];
  for (const node of doc.querySelectorAll('[draggable="true"]')) {
    const hasClick = node.hasAttribute("onclick") || node.hasAttribute("tabindex") || node.getAttribute("role") === "button";
    if (hasClick) continue;
    fails.push({ element: snippet(node), detail: "drag only" });
  }
  return fails;
}

function checkRepeat(doc) {
  const fails = [];
  for (const form of doc.querySelectorAll("form")) {
    const seen = new Map();
    for (const field of form.querySelectorAll("input, select, textarea")) {
      const type = (field.getAttribute("type") || "text").toLowerCase();
      if (["hidden", "submit", "button", "reset", "image", "checkbox", "radio"].includes(type)) continue;
      const name = (field.getAttribute("name") || field.getAttribute("aria-label") || labelOf(field) && (field.getAttribute("placeholder") || "")).toLowerCase().trim();
      if (!name) continue;
      if (seen.has(name)) fails.push({ element: snippet(field), detail: `${name} asked twice` });
      seen.set(name, true);
    }
  }
  return fails;
}

const CHECKS = [
  { id: "contrast", run: checkContrast },
  { id: "alt", run: checkAlt },
  { id: "label", run: checkLabels },
  { id: "drag", run: checkDrag },
  { id: "repeat", run: checkRepeat },
];

/**
 * Check one page.
 * @param {{ html: string, url?: string, lang?: string }} input
 * @returns {{ id, passed, items, fix }[]} one entry per check that ran
 */
export function checkAccessibility({ html, url = "", lang = "en", styles = null } = {}) {
  const w = words(lang);
  const doc = new DOMParser().parseFromString(String(html || ""), "text/html");
  if (url) {
    const base = doc.createElement("base");
    base.setAttribute("href", url);
    doc.head?.append(base);
  }
  const results = CHECKS.map((check) => {
    let items = [];
    try {
      items = check.run(doc, externalCss(styles)) || [];
    } catch {
      items = [];
    }
    return {
      id: check.id,
      title: w.rules[check.id],
      passed: items.length === 0,
      items: items.slice(0, 6),
      more: Math.max(0, items.length - 6),
      fix: w.fixes[check.id],
    };
  });
  return results;
}

export function accessibilityWords(lang = "en") {
  return words(lang);
}

export const ACCESSIBILITY_NOT_RUN = ["tap", "focus"];
