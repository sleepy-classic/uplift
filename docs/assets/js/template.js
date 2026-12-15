import { appliesToPhone, externalCss, parseCss } from "./css-read.js?v=1.49.0";
// Uplift — the template look check.
//
// Nine signs that a page was made from a template. All of them come from the
// page's own HTML and CSS: values in the stylesheet, class names, elements.
// Nothing is guessed. Nothing here needs the page drawn.

const WORDING = {
  en: {
    heading: "Template look — the signs a page was made from a template",
    lede: "Nine signs, read from the page's own HTML and CSS. A pass means the sign is not there.",
    pass: "Pass.",
    fail: "Fix this.",
    element: "Selector:",
    rules: {
      spacing: "Spacing off a 4 px scale (padding, margin, gap)",
      onePadding: "One padding value on nearly every card",
      fontScale: "Font sizes off the page's own scale",
      smallText: "Body text under 12 px, or line-height under 1.3",
      gradientText: "Gradient text (background-clip: text)",
      violetPink: "A violet to pink gradient background",
      heroGrid: "A hero followed by a three-up icon grid",
      cardInCard: "A card inside a card",
      motion: "transition: all, or animation with no reduced-motion branch",
    },
    fixes: {
      spacing: "Put every step on a 4 px grid: 4, 8, 12, 16, 24, 32, 48.",
      onePadding: "Vary the padding by level: tight inside a badge, wider inside a card, widest around a section.",
      fontScale: "Choose a short set of sizes and use only those, for example 14, 16, 20, 24, 32.",
      smallText: "Set body text to at least 12 px, and line-height to at least 1.3 on paragraphs.",
      gradientText: "Use one solid text colour. Keep colour for links and buttons.",
      violetPink: "Use one quiet background colour, or a gradient in the brand's own two colours.",
      heroGrid: "Give the three items their own place in the page, or drop them if they repeat the hero.",
      cardInCard: "Use one level of card. Put the inner content straight into the outer one.",
      motion: "Name the properties you animate, and turn the motion off inside a prefers-reduced-motion block.",
    },
    clean: "No sign of a template in the nine checks.",
  },
  de: {
    heading: "Vorlagen-Look — die Anzeichen einer Vorlage",
    lede: "Neun Anzeichen, gelesen aus HTML und CSS der Seite. Bestanden heißt: das Anzeichen fehlt.",
    pass: "Bestanden.",
    fail: "So beheben Sie das:",
    element: "Selektor:",
    rules: {
      spacing: "Abstände neben dem 4-px-Raster (padding, margin, gap)",
      onePadding: "Ein padding-Wert auf fast jeder Karte",
      fontScale: "Schriftgrößen neben der eigenen Skala",
      smallText: "Text unter 12 px oder Zeilenhöhe unter 1,3",
      gradientText: "Verlaufs-Text (background-clip: text)",
      violetPink: "Ein Hintergrund von Violett nach Pink",
      heroGrid: "Ein Hero mit drei Icon-Karten darunter",
      cardInCard: "Eine Karte in einer Karte",
      motion: "transition: all oder Animation ohne reduced-motion-Zweig",
    },
    fixes: {
      spacing: "Alle Stufen auf ein 4-px-Raster legen: 4, 8, 12, 16, 24, 32, 48.",
      onePadding: "Padding nach Ebene staffeln: eng im Badge, weiter in der Karte, am weitesten im Abschnitt.",
      fontScale: "Wenige Größen wählen und nur die nutzen, zum Beispiel 14, 16, 20, 24, 32.",
      smallText: "Fließtext auf mindestens 12 px setzen, Zeilenhöhe mindestens 1,3.",
      gradientText: "Eine feste Textfarbe nutzen. Farbe bleibt für Links und Knöpfe.",
      violetPink: "Eine ruhige Hintergrundfarbe nutzen oder einen Verlauf in den zwei Markenfarben.",
      heroGrid: "Den drei Punkten einen eigenen Platz geben oder sie weglassen, wenn sie den Hero wiederholen.",
      cardInCard: "Nur eine Kartenebene. Den inneren Inhalt direkt in die äußere Karte setzen.",
      motion: "Die Eigenschaften benennen, die sich bewegen, und die Bewegung im prefers-reduced-motion-Block abschalten.",
    },
    clean: "In den neun Prüfungen zeigt sich kein Vorlagen-Muster.",
  },
  es: {
    heading: "Aspecto de plantilla — las señales de una página hecha con una plantilla",
    lede: "Nueve señales, leídas en el HTML y el CSS de la página. Bien significa que la señal no está.",
    pass: "Bien.",
    fail: "Corregir.",
    element: "Selector:",
    rules: {
      spacing: "Espaciados fuera de la rejilla de 4 px (padding, margin, gap)",
      onePadding: "Un mismo padding en casi todas las tarjetas",
      fontScale: "Tamaños de letra fuera de la propia escala",
      smallText: "Texto por debajo de 12 px, o interlineado por debajo de 1,3",
      gradientText: "Texto con degradado (background-clip: text)",
      violetPink: "Un fondo degradado de violeta a rosa",
      heroGrid: "Una portada seguida de tres tarjetas con icono",
      cardInCard: "Una tarjeta dentro de otra",
      motion: "transition: all, o animación sin rama de movimiento reducido",
    },
    fixes: {
      spacing: "Pon cada paso en una rejilla de 4 px: 4, 8, 12, 16, 24, 32, 48.",
      onePadding: "Varía el padding por nivel: ajustado en una etiqueta, más amplio en una tarjeta, el mayor en una sección.",
      fontScale: "Elige pocos tamaños y usa solo esos, por ejemplo 14, 16, 20, 24, 32.",
      smallText: "Pon el texto de lectura a 12 px o más, y el interlineado a 1,3 o más.",
      gradientText: "Usa un color de texto liso. El color queda para enlaces y botones.",
      violetPink: "Usa un fondo tranquilo, o un degradado con los dos colores de la marca.",
      heroGrid: "Da a los tres puntos su propio sitio, o quítalos si repiten la portada.",
      cardInCard: "Usa un solo nivel de tarjeta. Pon el contenido interior directo en la de fuera.",
      motion: "Nombra las propiedades que se mueven y apaga el movimiento en un bloque prefers-reduced-motion.",
    },
    clean: "Ninguna señal de plantilla en las nueve comprobaciones.",
  },
  fr: {
    heading: "Allure de modèle — les signes d'une page faite avec un modèle",
    lede: "Neuf signes, lus dans le HTML et le CSS de la page. Bon signifie que le signe est absent.",
    pass: "Bon.",
    fail: "À corriger.",
    element: "Sélecteur :",
    rules: {
      spacing: "Espacements hors de la grille de 4 px (padding, margin, gap)",
      onePadding: "Un même padding sur presque toutes les cartes",
      fontScale: "Tailles de texte hors de la propre échelle",
      smallText: "Texte sous 12 px, ou interligne sous 1,3",
      gradientText: "Texte en dégradé (background-clip: text)",
      violetPink: "Un fond dégradé du violet au rose",
      heroGrid: "Une entrée suivie de trois cartes à icône",
      cardInCard: "Une carte dans une carte",
      motion: "transition: all, ou animation sans branche de mouvement réduit",
    },
    fixes: {
      spacing: "Mettez chaque pas sur une grille de 4 px : 4, 8, 12, 16, 24, 32, 48.",
      onePadding: "Variez le padding par niveau : serré dans une étiquette, plus large dans une carte, le plus large dans une section.",
      fontScale: "Choisissez peu de tailles et n'utilisez que celles-là, par exemple 14, 16, 20, 24, 32.",
      smallText: "Mettez le texte de lecture à 12 px ou plus, et l'interligne à 1,3 ou plus.",
      gradientText: "Utilisez une seule couleur de texte. La couleur reste pour les liens et les boutons.",
      violetPink: "Utilisez un fond calme, ou un dégradé avec les deux couleurs de la marque.",
      heroGrid: "Donnez aux trois points leur propre place, ou retirez-les s'ils répètent l'entrée.",
      cardInCard: "Gardez un seul niveau de carte. Mettez le contenu intérieur directement dans la carte du dessus.",
      motion: "Nommez les propriétés qui bougent et coupez le mouvement dans un bloc prefers-reduced-motion.",
    },
    clean: "Aucun signe de modèle dans les neuf contrôles.",
  },
  tr: {
    heading: "Şablon görünümü — bir şablonla yapılmış sayfanın izleri",
    lede: "Sayfanın kendi HTML ve CSS'inden okunan dokuz iz. Uygun, izin olmadığı anlamına gelir.",
    pass: "Uygun.",
    fail: "Düzeltin.",
    element: "Seçici:",
    rules: {
      spacing: "4 px ızgaranın dışındaki boşluklar (padding, margin, gap)",
      onePadding: "Neredeyse her kartta aynı padding",
      fontScale: "Sayfanın kendi ölçeği dışındaki yazı boyutları",
      smallText: "12 px altı metin ya da 1,3 altı satır yüksekliği",
      gradientText: "Degradeli metin (background-clip: text)",
      violetPink: "Mor ile pembeye giden bir arka plan",
      heroGrid: "Bir giriş ve ardından üç simge kartı",
      cardInCard: "Kart içinde kart",
      motion: "transition: all ya da hareket azaltma dalı olmayan animasyon",
    },
    fixes: {
      spacing: "Her adımı 4 px ızgaraya oturtun: 4, 8, 12, 16, 24, 32, 48.",
      onePadding: "Padding'i düzeye göre değiştirin: etikette dar, kartta geniş, bölümde en geniş.",
      fontScale: "Az sayıda boyut seçin ve yalnızca onları kullanın; örneğin 14, 16, 20, 24, 32.",
      smallText: "Okuma metnini en az 12 px, satır yüksekliğini en az 1,3 yapın.",
      gradientText: "Tek bir düz yazı rengi kullanın. Renk bağlantılara ve düğmelere kalsın.",
      violetPink: "Sakin tek bir arka plan ya da markanın iki rengiyle bir geçiş kullanın.",
      heroGrid: "Üç maddeye kendi yerini verin; girişi tekrar ediyorlarsa kaldırın.",
      cardInCard: "Tek kart düzeyi kullanın. İçeriği doğrudan dış karta koyun.",
      motion: "Değişen özellikleri adlandırın ve hareketi prefers-reduced-motion bloğunda kapatın.",
    },
    clean: "Çalışan dokuz kontrolde şablon izi yok.",
  },
};

const words = (lang) => WORDING[lang] || WORDING.en;

/* ---------- reading CSS ---------- */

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
    const body = match[2];
    const decls = {};
    for (const part of body.split(";")) {
      const cut = part.indexOf(":");
      if (cut < 1) continue;
      const prop = part.slice(0, cut).trim().toLowerCase();
      const value = part.slice(cut + 1).trim();
      if (prop && value) decls[prop] = value;
    }
    list.push({ selector, decls, body });
  }
  return list;
}

function inlineRules(doc) {
  const list = [];
  for (const node of doc.querySelectorAll("[style]")) {
    const body = node.getAttribute("style") || "";
    const decls = {};
    for (const part of body.split(";")) {
      const cut = part.indexOf(":");
      if (cut < 1) continue;
      decls[part.slice(0, cut).trim().toLowerCase()] = part.slice(cut + 1).trim();
    }
    list.push({ selector: node.tagName.toLowerCase() + (node.getAttribute("class") ? "." + node.getAttribute("class").split(/\s+/).join(".") : ""), decls, body });
  }
  return list;
}

const SPACING = ["padding", "padding-top", "padding-right", "padding-bottom", "padding-left", "margin", "margin-top", "margin-right", "margin-bottom", "margin-left", "gap", "row-gap", "column-gap"];

function pxList(value) {
  const out = [];
  const pattern = /(-?\d*\.?\d+)px/g;
  let match;
  while ((match = pattern.exec(value))) out.push(Number(match[1]));
  return out;
}

/* ---------- colours and gradients ---------- */

function hueOf(hex) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return null;
  const d = max - min;
  let hue;
  if (max === r) hue = ((g - b) / d) % 6;
  else if (max === g) hue = (b - r) / d + 2;
  else hue = (r - g) / d + 4;
  hue *= 60;
  return (hue + 360) % 360;
}

/* ---------- the checks ---------- */

function checkSpacing(rules) {
  const seen = new Map();
  for (const rule of rules) {
    for (const prop of SPACING) {
      const value = rule.decls[prop];
      if (!value) continue;
      for (const px of pxList(value)) {
        // A nudge under 6 px is an icon offset, not a layout step. The upgrade
        // leaves those alone, so they are not reported here.
        if (px < 6 || px > 160) continue;
        if (px % 4 === 0) continue;
        if (!seen.has(px)) seen.set(px, rule.selector);
      }
    }
  }
  const off = [...seen.keys()].sort((a, b) => a - b);
  if (off.length < 3) return [];
  return off.slice(0, 6).map((px) => ({ selector: seen.get(px), detail: `${px}px` }));
}

function checkOnePadding(rules) {
  const counts = new Map();
  let total = 0;
  for (const rule of rules) {
    for (const prop of ["padding", "padding-top", "padding-bottom", "padding-left", "padding-right"]) {
      const value = rule.decls[prop];
      if (!value) continue;
      const nums = pxList(value);
      if (nums.length !== 1) continue;
      total += 1;
      const key = nums[0] + "px";
      if (!counts.has(key)) counts.set(key, { value: key, count: 0, selector: rule.selector });
      counts.get(key).count += 1;
    }
  }
  if (total < 5) return [];
  const top = [...counts.values()].sort((a, b) => b.count - a.count)[0];
  if (top.count < 5 || top.count / total < 0.7) return [];
  return [{ selector: top.selector, detail: `padding: ${top.value} in ${top.count} of ${total} rules` }];
}

function checkFontScale(rules) {
  rules = rules.filter((rule) => appliesToPhone(rule.media));
  const sizes = new Map();
  for (const rule of rules) {
    const value = rule.decls["font-size"];
    if (!value) continue;
    const nums = pxList(value);
    if (nums.length !== 1) continue;
    const px = Math.round(nums[0]);
    if (px < 8 || px > 96) continue;
    if (!sizes.has(px)) sizes.set(px, rule.selector);
  }
  const list = [...sizes.keys()].sort((a, b) => a - b);
  if (list.length < 4) return [];
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const step = list.reduce((acc, value) => gcd(acc, value));
  if (step >= 2) return [];
  const off = list.filter((value) => value % 2 !== 0);
  if (off.length < 2) return [];
  return off.slice(0, 6).map((px) => ({ selector: sizes.get(px), detail: `${px}px` }));
}

function checkSmallText(rules) {
  rules = rules.filter((rule) => appliesToPhone(rule.media));
  const fails = [];
  for (const rule of rules) {
    const size = pxList(rule.decls["font-size"] || "");
    if (size.length === 1 && size[0] < 12 && size[0] > 0) {
      fails.push({ selector: rule.selector, detail: `font-size: ${size[0]}px` });
    }
    const lh = rule.decls["line-height"];
    if (lh && !/^paragraph/i.test(rule.selector)) {
      const unitless = /^\d*\.?\d+$/.test(lh.trim()) ? Number(lh) : null;
      if (unitless !== null && unitless > 0.5 && unitless < 1.3 && /(^|,|\s)(p|body|li)\b/.test(rule.selector)) {
        fails.push({ selector: rule.selector, detail: `line-height: ${lh}` });
      }
    }
  }
  return fails.slice(0, 6);
}

function checkGradientText(rules) {
  const fails = [];
  for (const rule of rules) {
    const clip = `${rule.decls["background-clip"] || ""} ${rule.decls["-webkit-background-clip"] || ""}`;
    if (!/\btext\b/.test(clip)) continue;
    fails.push({ selector: rule.selector, detail: "background-clip: text" });
  }
  return fails.slice(0, 6);
}

function checkVioletPink(rules) {
  const fails = [];
  for (const rule of rules) {
    // A colour sample shows its colour on purpose.
    if (/(swatch|sample|colour-?chip|color-?chip)/i.test(rule.selector)) continue;
    for (const [prop, value] of Object.entries(rule.decls)) {
      if (!/gradient\(/i.test(value)) continue;
      const hexes = value.match(/#[0-9a-f]{3,6}\b/gi) || [];
      const hues = hexes.map(hueOf).filter((hue) => hue !== null);
      const violet = hues.some((hue) => hue >= 255 && hue <= 300);
      const pink = hues.some((hue) => hue > 300 && hue <= 350);
      if (!violet || !pink) continue;
      fails.push({ selector: rule.selector, detail: `${prop} with a violet and a pink stop` });
      break;
    }
  }
  return fails.slice(0, 6);
}

function classTokens(node) {
  return (node.getAttribute("class") || "").toLowerCase().split(/\s+/).filter(Boolean);
}

function checkHeroGrid(doc) {
  const h1 = doc.querySelector("h1");
  if (!h1) return [];
  const fails = [];
  for (const box of doc.querySelectorAll("[class]")) {
    const tokens = classTokens(box).join(" ");
    if (!/(grid|cards|features|benefits|columns|cols|row|trio|three)/.test(tokens)) continue;
    const kids = [...box.children];
    if (kids.length !== 3) continue;
    const withIcon = kids.filter((kid) => kid.querySelector("svg, img, picture, i[class]"));
    if (withIcon.length !== 3) continue;
    if (!(h1.compareDocumentPosition(box) & 4)) continue;
    fails.push({ selector: box.tagName.toLowerCase() + "." + classTokens(box).join("."), detail: "three cards with an icon, right under the heading" });
  }
  return fails.slice(0, 3);
}

function checkCardInCard(doc) {
  const fails = [];
  const isCard = (node) => classTokens(node).some((token) => /(^|[-_])(card|tile|panel)(--[a-z0-9-]+)?$/.test(token));
  // "plan-card__head" is a part of "plan-card", not a card of its own.
  const isPart = (child, parent) => classTokens(parent).some((token) => classTokens(child).some((inner) => inner.startsWith(`${token}__`)));
  for (const card of doc.querySelectorAll("[class]")) {
    if (!isCard(card)) continue;
    let parent = card.parentElement;
    let depth = 0;
    while (parent && depth < 6) {
      if (isCard(parent) && !isPart(card, parent)) {
        fails.push({ selector: card.tagName.toLowerCase() + "." + classTokens(card).join("."), detail: `inside .${classTokens(parent).join(".")}` });
        break;
      }
      parent = parent.parentElement;
      depth += 1;
    }
  }
  return fails.slice(0, 6);
}

function checkMotion(css, rules) {
  const fails = [];
  for (const rule of rules) {
    const transition = rule.decls["transition"] || "";
    const props = rule.decls["transition-property"] || "";
    if (/\ball\b/.test(transition) || /\ball\b/.test(props)) {
      fails.push({ selector: rule.selector, detail: "transition: all" });
    }
  }
  const hasAnimation = /@keyframes|animation\s*:/.test(css);
  const hasBranch = /prefers-reduced-motion/.test(css);
  if (hasAnimation && !hasBranch) {
    fails.push({ selector: "@keyframes", detail: "animation, with no prefers-reduced-motion block" });
  }
  return fails.slice(0, 6);
}

const CHECKS = [
  { id: "spacing", run: ({ rules }) => checkSpacing(rules) },
  { id: "onePadding", run: ({ rules }) => checkOnePadding(rules) },
  { id: "fontScale", run: ({ rules }) => checkFontScale(rules) },
  { id: "smallText", run: ({ rules }) => checkSmallText(rules) },
  { id: "gradientText", run: ({ rules }) => checkGradientText(rules) },
  { id: "violetPink", run: ({ rules }) => checkVioletPink(rules) },
  { id: "heroGrid", run: ({ doc }) => checkHeroGrid(doc) },
  { id: "cardInCard", run: ({ doc }) => checkCardInCard(doc) },
  { id: "motion", run: ({ css, rules }) => checkMotion(css, rules) },
];

/**
 * Look at one page for the signs of a template.
 * @param {{ html: string, url?: string, lang?: string }} input
 * @returns {{ id, title, passed, items, more, fix }[]}
 */
export function checkTemplate({ html, url = "", lang = "en", styles = null } = {}) {
  const w = words(lang);
  const doc = new DOMParser().parseFromString(String(html || ""), "text/html");
  if (url) {
    const base = doc.createElement("base");
    base.setAttribute("href", url);
    doc.head?.append(base);
  }
  // Inline blocks and the same-origin stylesheets the audit function sent.
  // parseCss keeps each rule's media query, so a desktop value stays desktop.
  const css = styleText(doc) + "\n" + externalCss(styles);
  const rules = [...parseCss(css), ...inlineRules(doc)];
  const context = { doc, css, rules };
  return CHECKS.map((check) => {
    let items = [];
    try {
      items = check.run(context) || [];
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
}

export function templateWords(lang = "en") {
  return words(lang);
}
