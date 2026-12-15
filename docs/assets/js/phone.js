// Uplift — the phone check on the analysed page.
//
// It reads the page's own HTML and CSS. It does not draw the page, so it can
// judge what the code states and nothing more. Every check that needs the page
// laid out is named as not judged, in plain words, under the list.
//
// The image check needs a real byte size. The block measures each file with a
// HEAD request after the list is on screen, and says "not measured" when the
// server gives no size. It never estimates.

import { statFor } from "./study-stats.js?v=1.48.8";

const WORDING = {
  en: {
    heading: "On a phone",
    lede: "Six checks on the page's own HTML and CSS. Each fail names the element and one plain sentence. A check that needs the page drawn is named as not judged.",
    pass: "Pass.",
    fail: "Fix this.",
    element: "Element:",
    rules: {
      viewport: "A viewport tag for phone screens",
      inputs: "Form fields at 16 px or more",
      tap: "Tap targets of 24 by 24 px",
      images: "Images that fit a phone",
      html: "HTML under 500 KB before images",
      header: "A header under 56 px on a phone",
    },
    fixes: {
      viewport: "Add <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"> to the head.",
      inputs: "Set the field text to 16 px or more, so iPhone does not zoom in and stay zoomed.",
      tap: "Give the link or button at least 24 by 24 px of space to tap.",
      images: "Add srcset with a smaller file for phones, or serve a smaller file.",
      html: "Send less HTML: remove inline data, unused markup and repeated blocks.",
      header: "Make the fixed header 56 px or less on a phone, or let it scroll away.",
    },
    notRun: {
      tap: "Tap target size needs the page drawn: a link with no set size is not judged.",
      header: "Header height needs the page drawn: a header with no set height is not judged.",
      inputs: "Field text size needs the page drawn when no CSS sets it.",
      images: "Image size needs the server to send it; without a size the file is not judged.",
    },
    clean: "Nothing to fix in the checks that ran.",
    measured: "measured",
    notMeasured: "size not measured",
  },
  de: {
    heading: "Auf dem Handy",
    lede: "Sechs Prüfungen am HTML und CSS der Seite. Jeder Fehler nennt das Element und einen klaren Satz. Eine Prüfung, die die gezeichnete Seite braucht, steht als nicht bewertet da.",
    pass: "Bestanden.",
    fail: "So beheben Sie das:",
    element: "Element:",
    rules: {
      viewport: "Ein Viewport-Tag für Handys",
      inputs: "Formularfelder mit 16 px oder mehr",
      tap: "Tippflächen von 24 mal 24 px",
      images: "Bilder, die aufs Handy passen",
      html: "HTML unter 500 KB vor den Bildern",
      header: "Ein Kopfbereich unter 56 px auf dem Handy",
    },
    fixes: {
      viewport: "Fügen Sie <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"> in den Head ein.",
      inputs: "Setzen Sie die Feldgröße auf 16 px oder mehr, damit das iPhone nicht hineinzoomt und zoomt bleibt.",
      tap: "Geben Sie dem Link oder Knopf mindestens 24 mal 24 px Fläche zum Tippen.",
      images: "Fügen Sie srcset mit einer kleineren Datei für Handys hinzu oder liefern Sie eine kleinere Datei.",
      html: "Senden Sie weniger HTML: entfernen Sie eingebettete Daten, ungenutztes Markup und wiederholte Blöcke.",
      header: "Machen Sie den festen Kopfbereich auf dem Handy 56 px hoch oder lassen Sie ihn mitscrollen.",
    },
    notRun: {
      tap: "Die Größe der Tippfläche braucht die gezeichnete Seite: ein Link ohne feste Größe wird nicht bewertet.",
      header: "Die Höhe des Kopfbereichs braucht die gezeichnete Seite: ein Kopfbereich ohne feste Höhe wird nicht bewertet.",
      inputs: "Die Textgröße im Feld braucht die gezeichnete Seite, wenn kein CSS sie setzt.",
      images: "Die Bildgröße muss der Server senden; ohne Größe wird die Datei nicht bewertet.",
    },
    clean: "In den gelaufenen Prüfungen gibt es nichts zu beheben.",
    measured: "gemessen",
    notMeasured: "Größe nicht messbar",
  },
  es: {
    heading: "En un móvil",
    lede: "Seis comprobaciones sobre el HTML y el CSS de la página. Cada fallo nombra el elemento y una frase clara. Una comprobación que necesita la página dibujada se marca como no juzgada.",
    pass: "Correcto.",
    fail: "Corrija esto:",
    element: "Elemento:",
    rules: {
      viewport: "Una etiqueta viewport para móviles",
      inputs: "Campos de formulario de 16 px o más",
      tap: "Zonas táctiles de 24 por 24 px",
      images: "Imágenes que quepan en un móvil",
      html: "HTML por debajo de 500 KB antes de las imágenes",
      header: "Una cabecera de menos de 56 px en el móvil",
    },
    fixes: {
      viewport: "Añada <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"> en el head.",
      inputs: "Ponga el texto del campo en 16 px o más, para que el iPhone no amplíe y se quede ampliado.",
      tap: "Dé al enlace o al botón al menos 24 por 24 px de espacio para tocar.",
      images: "Añada srcset con un archivo más pequeño para móviles, o sirva un archivo más pequeño.",
      html: "Envíe menos HTML: quite datos incrustados, marcado sin usar y bloques repetidos.",
      header: "Haga la cabecera fija de 56 px o menos en el móvil, o deje que se desplace.",
    },
    notRun: {
      tap: "El tamaño de la zona táctil necesita la página dibujada: un enlace sin tamaño fijo no se juzga.",
      header: "La altura de la cabecera necesita la página dibujada: una cabecera sin altura fija no se juzga.",
      inputs: "El tamaño del texto del campo necesita la página dibujada cuando ningún CSS lo fija.",
      images: "El servidor debe enviar el tamaño de la imagen; sin tamaño no se juzga el archivo.",
    },
    clean: "Nada que corregir en las comprobaciones que se hicieron.",
    measured: "medido",
    notMeasured: "tamaño no medido",
  },
  fr: {
    heading: "Sur un téléphone",
    lede: "Six contrôles sur le HTML et le CSS de la page. Chaque échec nomme l'élément et une phrase claire. Un contrôle qui demande la page dessinée est marqué comme non jugé.",
    pass: "Réussi.",
    fail: "Corrigez ceci :",
    element: "Élément :",
    rules: {
      viewport: "Une balise viewport pour téléphone",
      inputs: "Champs de formulaire à 16 px ou plus",
      tap: "Zones tactiles de 24 sur 24 px",
      images: "Des images adaptées au téléphone",
      html: "Moins de 500 Ko de HTML avant les images",
      header: "Un en-tête de moins de 56 px sur téléphone",
    },
    fixes: {
      viewport: "Ajoutez <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"> dans le head.",
      inputs: "Mettez le texte du champ à 16 px ou plus, pour que l'iPhone ne zoome pas et ne reste pas zoomé.",
      tap: "Donnez au lien ou au bouton au moins 24 sur 24 px de surface à toucher.",
      images: "Ajoutez srcset avec un fichier plus léger pour téléphone, ou servez un fichier plus léger.",
      html: "Envoyez moins de HTML : retirez les données intégrées, le balisage inutilisé et les blocs répétés.",
      header: "Mettez l'en-tête fixe à 56 px ou moins sur téléphone, ou laissez-le défiler.",
    },
    notRun: {
      tap: "La taille de la zone tactile demande la page dessinée : un lien sans taille fixe n'est pas jugé.",
      header: "La hauteur de l'en-tête demande la page dessinée : un en-tête sans hauteur fixe n'est pas jugé.",
      inputs: "La taille du texte du champ demande la page dessinée quand aucun CSS ne la fixe.",
      images: "Le serveur doit envoyer la taille de l'image ; sans taille, le fichier n'est pas jugé.",
    },
    clean: "Rien à corriger dans les contrôles effectués.",
    measured: "mesuré",
    notMeasured: "taille non mesurée",
  },
  tr: {
    heading: "Telefonda",
    lede: "Sayfanın kendi HTML ve CSS'i üzerinde altı kontrol. Her hata öğeyi ve tek bir açık cümleyi gösterir. Çizilmiş sayfa isteyen kontrol değerlendirilmedi olarak yazılır.",
    pass: "Geçti.",
    fail: "Şunu düzeltin:",
    element: "Öğe:",
    rules: {
      viewport: "Telefon için viewport etiketi",
      inputs: "16 px veya daha büyük form alanları",
      tap: "24 x 24 px dokunma alanları",
      images: "Telefona sığan görseller",
      html: "Görsellerden önce 500 KB altında HTML",
      header: "Telefonda 56 px'ten kısa üst alan",
    },
    fixes: {
      viewport: "Head içine <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"> ekleyin.",
      inputs: "Alan yazısını 16 px veya daha büyük yapın; böylece iPhone içine yakınlaşıp orada kalmaz.",
      tap: "Bağlantıya veya düğmeye dokunmak için en az 24 x 24 px alan verin.",
      images: "Telefon için daha küçük dosyayla srcset ekleyin ya da daha küçük dosya gönderin.",
      html: "Daha az HTML gönderin: gömülü verileri, kullanılmayan işaretlemeyi ve tekrar eden blokları kaldırın.",
      header: "Sabit üst alanı telefonda 56 px veya daha kısa yapın ya da kaydırılıp gitmesine izin verin.",
    },
    notRun: {
      tap: "Dokunma alanı boyutu çizilmiş sayfa ister: boyutu belirtilmeyen bağlantı değerlendirilmez.",
      header: "Üst alan yüksekliği çizilmiş sayfa ister: yüksekliği belirtilmeyen üst alan değerlendirilmez.",
      inputs: "CSS belirtmediğinde alan yazı boyutu çizilmiş sayfa ister.",
      images: "Görsel boyutunu sunucu göndermeli; boyut yoksa dosya değerlendirilmez.",
    },
    clean: "Çalışan kontrollerde düzeltilecek bir şey yok.",
    measured: "ölçüldü",
    notMeasured: "boyut ölçülemedi",
  },
};

const words = (lang) => WORDING[lang] || WORDING.en;

/* ---------- reading the page ---------- */

function styleText(doc) {
  return [...doc.querySelectorAll("style")].map((node) => node.textContent || "").join("\n");
}

function cssRules(css) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const list = [];
  const pattern = /([^{}]+)\{([^{}]*)\}/g;
  let match;
  while ((match = pattern.exec(clean))) {
    const selector = match[1].trim();
    if (!selector || selector.startsWith("@")) continue;
    const decls = {};
    for (const part of match[2].split(";")) {
      const cut = part.indexOf(":");
      if (cut < 1) continue;
      const prop = part.slice(0, cut).trim().toLowerCase();
      const value = part.slice(cut + 1).trim();
      if (prop && value) decls[prop] = value;
    }
    list.push({ selector, decls });
  }
  return list;
}

function inlineDecls(el) {
  const decls = {};
  for (const part of (el.getAttribute("style") || "").split(";")) {
    const cut = part.indexOf(":");
    if (cut < 1) continue;
    decls[part.slice(0, cut).trim().toLowerCase()] = part.slice(cut + 1).trim();
  }
  return decls;
}

/** A simple selector: a tag, a class or an id. Anything else is skipped. */
function matches(el, selector) {
  const one = selector.trim();
  if (!one || /[\s>+~:[*]/.test(one)) return false;
  const tag = el.tagName.toLowerCase();
  const id = el.getAttribute("id");
  const classes = (el.getAttribute("class") || "").split(/\s+/).filter(Boolean);
  const parts = one.match(/^([a-z0-9-]*)((?:[.#][\w-]+)*)$/i);
  if (!parts) return false;
  const [, name, rest] = parts;
  if (name && name.toLowerCase() !== tag) return false;
  for (const bit of rest.match(/[.#][\w-]+/g) || []) {
    if (bit[0] === "#" && bit.slice(1) !== id) return false;
    if (bit[0] === "." && !classes.includes(bit.slice(1))) return false;
  }
  return Boolean(name || rest);
}

/** The declared value of one property for one element, last rule wins. */
function declared(el, rules, prop) {
  let value = "";
  for (const rule of rules) {
    if (!rule.decls[prop]) continue;
    const hit = rule.selector.split(",").some((one) => matches(el, one));
    if (hit) value = rule.decls[prop];
  }
  const own = inlineDecls(el)[prop];
  return own || value;
}

function px(value) {
  const match = String(value || "").match(/^(-?[\d.]+)\s*(px|rem)?$/i);
  if (!match) return null;
  const number = Number(match[1]);
  if (!Number.isFinite(number)) return null;
  return match[2] && match[2].toLowerCase() === "rem" ? number * 16 : number;
}

function name(el) {
  const tag = el.tagName.toLowerCase();
  const id = el.getAttribute("id");
  const cls = (el.getAttribute("class") || "").split(/\s+/).filter(Boolean)[0];
  const text = (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 28);
  const label = id ? `${tag}#${id}` : cls ? `${tag}.${cls}` : tag;
  return text ? `<${label}> ${text}` : `<${label}>`;
}

function bytes(text) {
  return new TextEncoder().encode(String(text || "")).length;
}

/* ---------- the six checks ---------- */

function checkViewport(doc) {
  const meta = doc.querySelector('meta[name="viewport" i]');
  if (meta) return [];
  return [{ selector: "<head>", detail: "No viewport tag. A phone shows the page at desktop width." }];
}

function checkInputs(doc, rules, state) {
  const fails = [];
  for (const el of doc.querySelectorAll("input, select, textarea")) {
    const type = (el.getAttribute("type") || "").toLowerCase();
    if (["hidden", "submit", "button", "reset", "image", "checkbox", "radio", "file"].includes(type)) continue;
    const size = px(declared(el, rules, "font-size"));
    if (size === null) {
      state.unjudged.inputs = true;
      continue;
    }
    if (size < 16) fails.push({ selector: name(el), detail: `Text is ${size} px. iPhone zooms in and stays zoomed.` });
  }
  return fails;
}

function checkTap(doc, rules, state) {
  const fails = [];
  for (const el of doc.querySelectorAll("a[href], button")) {
    const height = px(declared(el, rules, "height")) ?? px(declared(el, rules, "min-height"));
    const width = px(declared(el, rules, "width")) ?? px(declared(el, rules, "min-width"));
    if (height === null && width === null) {
      state.unjudged.tap = true;
      continue;
    }
    const small = (height !== null && height < 24) || (width !== null && width < 24);
    if (small) {
      const parts = [];
      if (width !== null) parts.push(`${width} px wide`);
      if (height !== null) parts.push(`${height} px tall`);
      fails.push({ selector: name(el), detail: `Set to ${parts.join(" and ")}. A finger needs 24 by 24 px.` });
    }
  }
  return fails;
}

function checkImages(doc, state) {
  const list = [];
  for (const el of doc.querySelectorAll("img[src]")) {
    if (el.hasAttribute("srcset") || el.closest("picture")) continue;
    const src = el.getAttribute("src") || "";
    if (!src || src.startsWith("data:")) continue;
    list.push({ selector: name(el), detail: "", src });
  }
  state.images = list.slice(0, 3);
  return [];
}

/**
 * Decide the image check from real byte sizes.
 * A file over 200 KB with no srcset is a fail. A size we could not read is
 * not judged, and the block says so.
 */
export function judgeImages(images, sizes, w = words("en")) {
  const big = [];
  let unknown = 0;
  (images || []).forEach((image, at) => {
    const size = sizes?.[at];
    if (!size) {
      unknown += 1;
      return;
    }
    if (size > 200 * 1024) {
      big.push({ selector: image.selector, detail: `${Math.round(size / 1024)} KB, ${w.measured}.` });
    }
  });
  return { passed: big.length === 0, items: big, unknown };
}

function checkHtml(html) {
  const size = bytes(html);
  if (size <= 500 * 1024) return [];
  return [{ selector: "<html>", detail: `${Math.round(size / 1024)} KB of HTML before images.` }];
}

function checkHeader(doc, rules, state) {
  const fails = [];
  const tall = (el) => {
    const height = px(declared(el, rules, "height")) ?? px(declared(el, rules, "min-height"));
    return height !== null && height > 56 ? height : null;
  };
  for (const el of doc.querySelectorAll("header, nav, [class*='header'], [class*='nav'], [class*='top']")) {
    const position = (declared(el, rules, "position") || "").toLowerCase();
    if (position !== "fixed" && position !== "sticky") continue;
    const height = tall(el);
    if (height === null) {
      state.unjudged.header = true;
      continue;
    }
    fails.push({ selector: name(el), detail: `Fixed at ${height} px tall. On a phone that is most of the screen.` });
  }
  return fails;
}

const CHECKS = [
  { id: "viewport", run: ({ doc }) => checkViewport(doc) },
  { id: "inputs", run: ({ doc, rules, state }) => checkInputs(doc, rules, state) },
  { id: "tap", run: ({ doc, rules, state }) => checkTap(doc, rules, state) },
  { id: "images", run: ({ doc, state }) => checkImages(doc, state) },
  { id: "html", run: ({ html }) => checkHtml(html) },
  { id: "header", run: ({ doc, rules, state }) => checkHeader(doc, rules, state) },
];

/**
 * Check one page for a phone.
 * @param {{ html: string, url?: string, lang?: string }} input
 * @returns {{ results: object[], unjudged: object, images: object[] }}
 */
export function checkPhone({ html, url = "", lang = "en" } = {}) {
  const w = words(lang);
  const doc = new DOMParser().parseFromString(String(html || ""), "text/html");
  if (url) {
    const base = doc.createElement("base");
    base.setAttribute("href", url);
    doc.head?.append(base);
  }
  const rules = cssRules(styleText(doc));
  const state = { unjudged: {}, images: [] };
  const results = CHECKS.map((check) => {
    let items = [];
    try {
      items = check.run({ doc, html: String(html || ""), rules, state }) || [];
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
      stat: statFor(check.id, lang),
    };
  });
  return { results, unjudged: state.unjudged, images: state.images };
}

/** The plain sentence for one check, used when it is the biggest problem. */
export function phoneFindingText(result, lang = "en") {
  if (!result || result.passed) return "";
  const w = words(lang);
  const first = result.items[0];
  const detail = first?.detail ? ` ${first.detail}` : "";
  return `${result.title}.${detail}`.trim();
}

/** Measure the byte size of one image with a HEAD request. */
export async function measureImage(src, base = "") {
  try {
    const url = new URL(src, base || undefined).href;
    const response = await fetch(url, { method: "HEAD", mode: "cors" });
    const length = Number(response.headers.get("content-length"));
    if (Number.isFinite(length) && length > 0) return length;
    // Some servers send no length on HEAD. Read the file instead.
    const body = await fetch(url, { mode: "cors" });
    if (!body.ok) return null;
    const bytes = await body.arrayBuffer();
    return bytes.byteLength || null;
  } catch {
    return null;
  }
}

export function phoneWords(lang = "en") {
  return words(lang);
}

export const PHONE_NOT_RUN = ["tap", "header"];
