// Uplift — the rule-based upgrade builder.
// Takes the HTML of one page and returns a complete, self-contained new page:
// inline CSS, no scripts, no external files, no new images. The words, links,
// form fields and images come from the original page. The design is Uplift's.
//
// Runs in Deno (edge function) and Node (tests). No dependencies.

import { analyzeHtml, decodeEntities, parseAttributes, stripTags } from "./audit.js";

const MAX_TEXT_CHARS = 12_000;
const MAX_PARAGRAPHS = 18;
const MAX_SECTIONS = 8;
const MAX_LINKS = 12;
const MAX_IMAGES = 8;
const MAX_FIELDS = 6;
const BEFORE_PREVIEW_MAX = 300_000;

const STRINGS = {
  en: {
    links: "Links",
    photos: "Photos",
    contact: "Contact",
    send: "Send",
    original: "Original page",
    rebuilt: "Rebuilt with Uplift",
    image: "Image",
    photo: "Photo",
    field: "Field",
    yourPage: "Your page",
    website: "website",
    tail: "Clear text, larger buttons and a page that fits a phone.",
  },
  de: {
    links: "Links",
    photos: "Bilder",
    contact: "Kontakt",
    send: "Senden",
    original: "Originalseite",
    rebuilt: "Mit Uplift neu gebaut",
    image: "Bild",
    photo: "Foto",
    field: "Feld",
    yourPage: "Ihre Seite",
    website: "Webseite",
    tail: "Klarer Text, größere Schaltflächen und eine Seite, die aufs Telefon passt.",
  },
};

function strings(lang) {
  return STRINGS[String(lang || "en").slice(0, 2).toLowerCase()] || STRINGS.en;
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanText(value) {
  return decodeEntities(String(value ?? ""))
    .replace(/[\u00a0\s]+/g, " ")
    .trim();
}

function hostOf(value) {
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return String(value || "").replace(/^https?:\/\//i, "").split("/")[0] || "";
  }
}

function readMeta(head, key) {
  const tags = String(head).match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const attrs = parseAttributes(tag);
    const name = (attrs.name || attrs.property || "").toLowerCase();
    if (name === key) return attrs.content || "";
  }
  return "";
}

function absoluteUrl(href, base) {
  const raw = String(href || "").trim();
  if (!raw) return "";
  const lower = raw.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("#")) return "";
  try {
    const url = new URL(raw, base || undefined);
    if (["http:", "https:", "mailto:", "tel:"].includes(url.protocol)) return url.toString();
  } catch {
    /* a relative link with no base cannot be kept */
  }
  return "";
}

function humanize(value) {
  return cleanText(String(value || "").replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[-_]+/g, " "));
}

/**
 * Read the useful content out of one page.
 * @returns {{lang: string, title: string, description: string, siteName: string, host: string,
 *   h1: string, intro: string, paragraphs: string[], sections: {heading: string, paragraphs: string[]}[],
 *   links: {href: string, text: string}[], images: {src: string, alt: string, name: string}[],
 *   fields: {label: string, type: string, name: string, placeholder: string, required: boolean, options: {value: string, text: string}[]}[],
 *   form: {action: string, method: string}, scriptTags: number}}
 */
export function extractPage(html, url = "", finalUrl = "") {
  const source = String(html ?? "");
  const base = finalUrl || url || "";
  const head = source.match(/<head[^>]*>([\s\S]*?)<\/head>/i)?.[1] || source;
  const htmlTag = source.match(/<html\b[^>]*>/i);
  const langRaw = htmlTag ? parseAttributes(htmlTag[0]).lang || "" : "";
  const lang = /^[a-z]{2}(-[a-z]{2,8})?$/i.test(langRaw.trim())
    ? langRaw.trim().toLowerCase()
    : /^[a-z]{2}\b/i.test(langRaw.trim())
      ? langRaw.trim().slice(0, 2).toLowerCase()
      : "en";

  const title = cleanText((source.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "");
  const description = cleanText(readMeta(head, "description") || readMeta(head, "og:description"));
  const siteName = cleanText(readMeta(head, "og:site_name"));
  const host = hostOf(base);
  const scriptTags = (source.match(/<script\b/gi) || []).length;

  const body = (source.match(/<body[^>]*>([\s\S]*)<\/body>/i) || [])[1] || source;
  const cleaned = body
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|template|svg|iframe|object|embed|canvas)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(script|style|link|meta|base|source|track)\b[^>]*>/gi, " ");

  // Links first: their labels help us drop navigation from the body copy.
  const links = [];
  const seenHref = new Set();
  for (const match of cleaned.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)) {
    const open = match[0].match(/^<a\b[^>]*>/i);
    const attrs = open ? parseAttributes(open[0]) : {};
    const href = absoluteUrl(attrs.href, base);
    const label = cleanText(stripTags(match[1]));
    if (!href || !label || label.length > 80) continue;
    if (seenHref.has(href)) continue;
    seenHref.add(href);
    links.push({ href, text: label });
    if (links.length >= MAX_LINKS) break;
  }

  const images = [];
  const seenSrc = new Set();
  for (const match of cleaned.matchAll(/<img\b[^>]*>/gi)) {
    const attrs = parseAttributes(match[0]);
    if (String(attrs.width) === "1" || String(attrs.height) === "1") continue;
    if (!attrs.src || attrs.src.toLowerCase().startsWith("data:")) continue;
    const src = absoluteUrl(attrs.src, base);
    if (!src || seenSrc.has(src)) continue;
    seenSrc.add(src);
    const name = humanize(src.split("/").pop() || "");
    const provided = "alt" in attrs;
    images.push({ src, alt: provided ? cleanText(attrs.alt) : "", name, hasAlt: provided });
    if (images.length >= MAX_IMAGES) break;
  }

  const labelsById = new Map();
  for (const match of cleaned.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/gi)) {
    const open = match[0].match(/^<label\b[^>]*>/i);
    const attrs = open ? parseAttributes(open[0]) : {};
    const text = cleanText(stripTags(match[1]));
    if (attrs.for && text) labelsById.set(attrs.for, text);
  }

  const typeLabels = {
    email: "Email",
    tel: "Phone",
    search: "Search",
    number: "Number",
    date: "Date",
    password: "Password",
    textarea: "Message",
  };
  const fields = [];
  const fieldTags = [
    ...cleaned.matchAll(/<input\b[^>]*>/gi),
    ...cleaned.matchAll(/<textarea\b[^>]*>([\s\S]*?)<\/textarea>/gi),
    ...cleaned.matchAll(/<select\b[^>]*>([\s\S]*?)<\/select>/gi),
  ];
  for (const match of fieldTags) {
    const attrs = parseAttributes(match[0]);
    const tag = (match[0].match(/^<\s*([a-z]+)/i) || [])[1]?.toLowerCase() || "input";
    const type = tag === "input" ? (attrs.type || "text").toLowerCase() : tag;
    if (["hidden", "submit", "button", "reset", "image", "file"].includes(type)) continue;
    const label =
      labelsById.get(attrs.id) ||
      cleanText(attrs["aria-label"]) ||
      cleanText(attrs.placeholder) ||
      humanize(attrs.name) ||
      typeLabels[type] ||
      strings(lang).field;
    const options = [];
    if (tag === "select") {
      for (const option of match[1].matchAll(/<option\b[^>]*>([\s\S]*?)<\/option>/gi)) {
        const optionAttrs = parseAttributes(option[0].match(/^<option\b[^>]*>/i)?.[0] || "");
        options.push({ value: cleanText(optionAttrs.value || cleanText(stripTags(option[1]))), text: cleanText(stripTags(option[1])) });
      }
    }
    fields.push({
      label,
      type: tag === "select" ? "select" : tag === "textarea" ? "textarea" : type,
      name: cleanText(attrs.name) || "",
      placeholder: cleanText(attrs.placeholder) || "",
      required: "required" in attrs,
      options: options.slice(0, 12),
    });
    if (fields.length >= MAX_FIELDS) break;
  }

  const formTag = cleaned.match(/<form\b[^>]*>/i);
  const formAttrs = formTag ? parseAttributes(formTag[0]) : {};
  const form = {
    action: absoluteUrl(formAttrs.action, base),
    method: (formAttrs.method || "get").toLowerCase() === "post" ? "post" : "get",
  };

  // Body blocks, in order.
  const linkLabels = new Set(links.map((link) => link.text.toLowerCase()));
  const blocks = [];
  const seenText = new Set();
  for (const match of cleaned.matchAll(/<(h[1-6]|p|li|blockquote|figcaption|dt|dd)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const level = /^h\d$/i.test(match[1]) ? Number(match[1][1]) : 0;
    const text = cleanText(stripTags(match[2]));
    if (text.length < 3) continue;
    const key = text.toLowerCase();
    if (seenText.has(key) || linkLabels.has(key)) continue;
    const last = blocks[blocks.length - 1];
    if (last && last.text.toLowerCase().includes(key) && text.length < last.text.length) continue;
    seenText.add(key);
    blocks.push({ level, text });
  }

  // Pages made of divs: recover sentences from the leftover text.
  if (blocks.filter((block) => block.level === 0).length < 2) {
    const flat = cleanText(
      cleaned
        .replace(/<\/(p|div|section|article|li|h[1-6]|blockquote|td|tr|dd|dt)>/gi, "\n")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, " "),
    );
    const sentences = flat.split(/(?<=[.!?])\s+/).filter((sentence) => sentence.length > 40);
    const chunks = [];
    for (let index = 0; index < sentences.length; index += 2) {
      chunks.push(sentences.slice(index, index + 2).join(" "));
    }
    for (const chunk of chunks.slice(0, 8)) {
      const key = chunk.toLowerCase();
      if (!seenText.has(key) && ![...seenText].some((seen) => seen.includes(key))) {
        seenText.add(key);
        blocks.push({ level: 0, text: chunk });
      }
    }
  }

  const firstHeading = blocks.find((block) => block.level > 0);
  const h1 = cleanText(firstHeading?.text || title || siteName || host || "");
  const paragraphs = [];
  const sections = [];
  let current = null;
  let headingUsed = false;
  let budget = MAX_TEXT_CHARS;

  for (const block of blocks) {
    if (block.level > 0) {
      if (!headingUsed) {
        headingUsed = true;
        continue;
      }
      if (sections.length >= MAX_SECTIONS) break;
      current = { heading: block.text, paragraphs: [] };
      sections.push(current);
      continue;
    }
    if (block.text.length > 900) block.text = `${block.text.slice(0, 897).trim()}…`;
    if (budget - block.text.length < 0) break;
    budget -= block.text.length;
    if (current) {
      if (current.paragraphs.length < 6) current.paragraphs.push(block.text);
    } else if (paragraphs.length < MAX_PARAGRAPHS) {
      paragraphs.push(block.text);
    }
  }

  return {
    lang,
    title,
    description,
    siteName: siteName || title || host,
    host,
    h1,
    paragraphs,
    sections: sections.filter((section) => section.paragraphs.length > 0 || section.heading),
    links,
    images,
    fields,
    form,
    scriptTags,
    url: base,
  };
}

function fitTitle(candidate, page) {
  let title = cleanText(candidate);
  if (!title) title = cleanText(page.h1 || page.siteName || page.host);
  if (!title) title = strings(page.lang).yourPage;
  if (title.length < 15 && page.siteName && !title.toLowerCase().includes(page.siteName.toLowerCase())) {
    title = `${title} — ${page.siteName}`;
  }
  if (title.length < 15 && page.host && !title.toLowerCase().includes(page.host.toLowerCase())) {
    title = `${title} — ${page.host}`;
  }
  if (title.length < 15) title = `${title} — ${strings(page.lang).website}`;
  if (title.length > 60) {
    const cut = title.slice(0, 60);
    const space = cut.lastIndexOf(" ");
    title = (space > 30 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—]+$/, "");
  }
  return title;
}

function fitDescription(candidate, page) {
  const s = strings(page.lang);
  let description = cleanText(candidate);
  if (!description) description = cleanText(page.description || page.paragraphs[0] || page.h1);
  if (description.length < 50) description = cleanText(`${description} ${s.tail}`);
  if (description.length < 50) description = cleanText(`${description} ${page.host}`);
  if (description.length > 160) {
    const cut = description.slice(0, 157);
    const space = cut.lastIndexOf(" ");
    description = `${(space > 90 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—]+$/, "")}…`;
  }
  return description;
}

function altFor(image, page, index) {
  if (image.alt) return image.alt;
  const s = strings(page.lang);
  const name = cleanText(image.name);
  if (name && !/^(img|image|dsc|dscn|photo|bild|untitled)[\s-]*\d*$/i.test(name)) {
    return `${s.image}: ${name}`;
  }
  return `${s.photo} ${index + 1} — ${page.siteName || page.host}`;
}

const PAGE_CSS = `
:root{color-scheme:dark;--bg:#08090b;--soft:#0d0f12;--ink:#f2f0ea;--muted:#b3b9bf;--line:rgba(255,255,255,.12);--warm:#e6d6b8;--card:rgba(255,255,255,.055)}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%;overflow-x:clip;scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,"Helvetica Neue",Arial,sans-serif;font-size:17px;line-height:1.6;-webkit-font-smoothing:antialiased;overflow-x:clip}
body::before{content:"";position:fixed;inset:0 0 auto 0;height:60vh;pointer-events:none;background:radial-gradient(58% 55% at 50% 0%,rgba(230,214,184,.1),rgba(230,214,184,0) 70%)}
a{color:inherit;text-underline-offset:3px;text-decoration-color:rgba(230,214,184,.5)}
img{max-width:100%;height:auto;display:block}
.wrap{width:100%;max-width:760px;margin:0 auto;padding:0 20px}
header{padding:calc(18px + env(safe-area-inset-top)) 0 18px}
.bar{display:flex;align-items:center;gap:10px;min-height:44px;font-family:ui-serif,"New York",Georgia,serif;font-size:20px;letter-spacing:-.01em}
.mark{width:9px;height:9px;border-radius:50%;background:var(--warm);flex:none;box-shadow:0 0 0 4px rgba(230,214,184,.12)}
main{padding-bottom:8px}
.hero{padding:20px 0 28px;border-top:1px solid var(--line)}
.eyebrow{margin:0 0 14px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
h1{font-family:ui-serif,"New York","Iowan Old Style",Georgia,serif;font-weight:400;font-size:clamp(2.1rem,10.5vw,3.6rem);line-height:1.02;letter-spacing:-.03em;margin:0 0 16px;overflow-wrap:break-word}
h1,h2,h3{text-wrap:balance}
.lede{margin:0;color:var(--muted);font-size:1.0625rem;max-width:38ch}
.copy{padding:6px 0 10px}
.copy p{margin:0 0 18px;color:#dfe3e7}
section.block{padding:30px 0;border-top:1px solid var(--line)}
h2{font-size:1.35rem;line-height:1.2;letter-spacing:-.02em;margin:0 0 14px;font-weight:600}
.block p{margin:0 0 16px;color:#dfe3e7}
.block p:last-child{margin-bottom:0}
ul.plain{list-style:none;margin:0;padding:0}
ul.plain li{padding:0 0 14px;color:#dfe3e7}
.gallery{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}
.gallery figure{margin:0;border:1px solid var(--line);border-radius:16px;overflow:hidden;background:var(--card)}
.gallery img{width:100%;aspect-ratio:4/3;object-fit:cover}
.gallery figcaption{padding:10px 12px;font-size:.8125rem;color:var(--muted)}
.links{display:grid;gap:2px}
.links a{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;padding:10px 14px;border:1px solid var(--line);border-radius:12px;background:var(--card);text-decoration:none;font-weight:500}
.links a span{color:var(--warm);font-size:1.1rem;line-height:1}
form{display:grid;gap:16px;padding:18px;border:1px solid var(--line);border-radius:18px;background:linear-gradient(180deg,rgba(255,255,255,.07),var(--card))}
.field{display:grid;gap:7px}
label{font-size:.875rem;color:var(--muted)}
input,select,textarea{width:100%;min-height:48px;padding:12px 14px;border:1px solid rgba(255,255,255,.2);border-radius:12px;background:rgba(255,255,255,.05);color:var(--ink);font:inherit;font-size:16px}
textarea{min-height:110px;resize:vertical}
input::placeholder,textarea::placeholder{color:#8b939a}
button{min-height:50px;padding:14px 22px;border:0;border-radius:999px;background:var(--warm);color:#1a1712;font:inherit;font-weight:600;cursor:pointer}
:focus-visible{outline:2px solid var(--warm);outline-offset:3px;border-radius:6px}
footer{margin-top:20px;border-top:1px solid var(--line);padding:26px 0 calc(30px + env(safe-area-inset-bottom));font-size:.875rem;color:var(--muted)}
footer p{margin:0 0 8px}
footer a{display:inline-flex;align-items:center;min-height:44px}
.fine{font-size:.75rem;letter-spacing:.04em;color:#8b939a}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
@media (min-width:720px){body{font-size:18px}.wrap{padding:0 32px}.hero{padding:36px 0 44px}.gallery{grid-template-columns:repeat(3,minmax(0,1fr))}}
`;

/**
 * Turn an extracted page into a plan the renderer understands.
 */
export function buildRulesPlan(page) {
  const paragraphs = page.paragraphs.slice();
  const intro = paragraphs.shift() || page.description || "";
  return {
    h1: page.h1 || page.title || page.siteName || page.host || strings(page.lang).yourPage,
    intro,
    paragraphs,
    sections: page.sections.map((section) => ({ heading: section.heading, paragraphs: section.paragraphs.slice() })),
    cta: "",
  };
}

export function isValidPlan(plan) {
  if (!plan || typeof plan !== "object") return false;
  const h1 = cleanText(plan.h1);
  if (h1.length < 3 || h1.length > 140) return false;
  const intro = typeof plan.intro === "string" ? cleanText(plan.intro) : "";
  const sections = Array.isArray(plan.sections) ? plan.sections : [];
  if (!intro && sections.length === 0) return false;
  for (const section of sections) {
    if (!section || typeof section.heading !== "string") return false;
    if (section.heading.length > 120) return false;
    if (!Array.isArray(section.paragraphs)) return false;
    if (section.paragraphs.length > 6) return false;
    for (const paragraph of section.paragraphs) {
      if (typeof paragraph !== "string" || paragraph.length > 1200) return false;
    }
  }
  return sections.length <= 8;
}

function planFromModel(modelPlan, page) {
  const rules = buildRulesPlan(page);
  if (!isValidPlan(modelPlan)) return rules;
  const sections = (modelPlan.sections || [])
    .map((section) => ({
      heading: cleanText(section.heading),
      paragraphs: (section.paragraphs || []).map(cleanText).filter((text) => text.length > 1),
    }))
    .filter((section) => section.heading && (section.paragraphs.length > 0 || section.heading));
  const intro = cleanText(modelPlan.intro);
  if (!intro && sections.length === 0) return rules;
  return {
    h1: cleanText(modelPlan.h1),
    intro: intro || rules.intro,
    paragraphs: [],
    sections: sections.slice(0, MAX_SECTIONS),
    cta: cleanText(modelPlan.cta || ""),
  };
}

/**
 * Render the new page.
 * @param {object} plan
 * @param {object} page
 * @param {{engine?: string}} options
 */
export function renderUpgrade(plan, page, options = {}) {
  const s = strings(page.lang);
  const headline = cleanText(plan.h1) || s.yourPage;
  const title = fitTitle(page.title || headline, page);
  const description = fitDescription(page.description || plan.intro, page);
  const images = page.images.map((image, index) => ({ ...image, alt: altFor(image, page, index) }));
  const links = page.links.slice();
  const fields = page.fields.slice();
  const brand = page.siteName || page.host || "Website";

  const body = [];

  body.push(`<header><div class="wrap"><p class="bar"><span class="mark" aria-hidden="true"></span>${escapeHtml(brand)}</p></div></header>`);

  body.push(`<main class="wrap">`);
  body.push(`<section class="hero"><p class="eyebrow">${escapeHtml(page.host)}</p><h1>${escapeHtml(headline)}</h1>`);
  if (plan.intro) body.push(`<p class="lede">${escapeHtml(plan.intro)}</p>`);
  body.push(`</section>`);

  if (plan.paragraphs && plan.paragraphs.length) {
    body.push(`<div class="copy">${plan.paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join("")}</div>`);
  }

  for (const section of plan.sections || []) {
    body.push(`<section class="block"><h2>${escapeHtml(section.heading)}</h2>`);
    if (section.paragraphs.length) {
      body.push(section.paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join(""));
    }
    body.push(`</section>`);
  }

  if (images.length) {
    body.push(`<section class="block"><h2>${escapeHtml(s.photos)}</h2><div class="gallery">`);
    for (const image of images) {
      body.push(
        `<figure><img src="${escapeHtml(image.src)}" alt="${escapeHtml(image.alt)}" loading="lazy" decoding="async"><figcaption>${escapeHtml(image.alt)}</figcaption></figure>`,
      );
    }
    body.push(`</div></section>`);
  }

  if (links.length) {
    body.push(`<section class="block"><h2>${escapeHtml(s.links)}</h2><nav class="links" aria-label="${escapeHtml(s.links)}">`);
    for (const link of links) {
      body.push(
        `<a href="${escapeHtml(link.href)}"><span>${escapeHtml(link.text)}</span><span aria-hidden="true">→</span></a>`,
      );
    }
    body.push(`</nav></section>`);
  }

  if (fields.length) {
    body.push(`<section class="block"><h2>${escapeHtml(s.contact)}</h2>`);
    body.push(
      `<form${page.form.action ? ` action="${escapeHtml(page.form.action)}" method="${escapeHtml(page.form.method)}"` : ""}>`,
    );
    fields.forEach((field, index) => {
      const id = `f${index + 1}`;
      const required = field.required ? " required" : "";
      body.push(`<div class="field"><label for="${id}">${escapeHtml(field.label)}</label>`);
      if (field.type === "select") {
        body.push(`<select id="${id}"${field.name ? ` name="${escapeHtml(field.name)}"` : ""}${required}>`);
        if (!field.options.length) body.push(`<option value="">${escapeHtml(field.label)}</option>`);
        for (const option of field.options) {
          body.push(`<option value="${escapeHtml(option.value)}">${escapeHtml(option.text || option.value)}</option>`);
        }
        body.push(`</select>`);
      } else if (field.type === "textarea") {
        body.push(`<textarea id="${id}"${field.name ? ` name="${escapeHtml(field.name)}"` : ""}${field.placeholder ? ` placeholder="${escapeHtml(field.placeholder)}"` : ""}${required}></textarea>`);
      } else {
        const type = ["email", "tel", "number", "date", "search", "url", "password", "text"].includes(field.type)
          ? field.type
          : "text";
        body.push(
          `<input id="${id}" type="${type}"${field.name ? ` name="${escapeHtml(field.name)}"` : ""}${field.placeholder ? ` placeholder="${escapeHtml(field.placeholder)}"` : ""}${required}>`,
        );
      }
      body.push(`</div>`);
    });
    body.push(`<button type="submit">${escapeHtml(s.send)}</button></form></section>`);
  }

  body.push(`</main>`);
  body.push(`<footer><div class="wrap">`);
  body.push(`<p>${escapeHtml(brand)}</p>`);
  if (page.url) {
    body.push(`<p><a href="${escapeHtml(page.url)}">${escapeHtml(s.original)}</a></p>`);
  }
  body.push(`<p class="fine">${escapeHtml(s.rebuilt)}.</p></div></footer>`);

  const html = `<!doctype html>
<html lang="${escapeHtml(page.lang)}">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<meta name="generator" content="Uplift ${escapeHtml(options.version || "1.2.0")}">
<style>${PAGE_CSS}</style>
</head>
<body>
${body.join("\n")}
</body>
</html>`;

  return { html, title, description, engine: options.engine || "rules" };
}

/**
 * Build the changes list from the real before/after findings.
 */
export function buildChanges(page, before, after, options = {}) {
  const s = strings(page.lang);
  const beforeIds = new Set(before.findings.map((finding) => finding.id));
  const afterIds = new Set(after.findings.map((finding) => finding.id));
  const changes = [];
  const fixed = (id) => beforeIds.has(id) && !afterIds.has(id);

  if (beforeIds.has("title-missing") || beforeIds.has("title-short") || beforeIds.has("title-long")) {
    changes.push({
      id: "title",
      what: `New page title: ${after.metrics.title}`,
      why: "It shows in the tab and in search results, and it names the page in plain words.",
    });
  }
  if (beforeIds.has("description-missing") || beforeIds.has("description-short") || beforeIds.has("description-long")) {
    changes.push({
      id: "description",
      what: `New meta description of ${after.metrics.descriptionLength} characters`,
      why: "Search engines show this line under the link, so people know what they will find.",
    });
  }
  if (beforeIds.has("viewport-missing") || beforeIds.has("viewport-fixed")) {
    changes.push({
      id: "viewport",
      what: "A phone-first layout",
      why: "The page fits the screen, so nobody needs to pinch or scroll sideways.",
    });
  }
  if (beforeIds.has("lang-missing")) {
    changes.push({
      id: "lang",
      what: `The page now says its language (${page.lang})`,
      why: "Screen readers use the right voice and search engines know the market.",
    });
  }
  if (beforeIds.has("h1-missing") || beforeIds.has("h1-multiple")) {
    changes.push({
      id: "h1",
      what: "One clear main heading",
      why: "Visitors see what the page is about in one look, and the page has one topic for search.",
    });
  }
  if (beforeIds.has("headings-skip")) {
    changes.push({
      id: "headings",
      what: "Headings in a clean order",
      why: "Screen readers can follow the outline without jumps.",
    });
  }
  if (beforeIds.has("images-no-alt")) {
    changes.push({
      id: "alt",
      what: `Alt text on ${after.metrics.images} ${after.metrics.images === 1 ? "image" : "images"}`,
      why: "People who cannot see the pictures hear what they show.",
    });
  }
  if (beforeIds.has("inputs-no-label")) {
    changes.push({
      id: "labels",
      what: `Labels on ${page.fields.length} form ${page.fields.length === 1 ? "field" : "fields"}`,
      why: "Everyone can tell what to type, with a screen reader or by voice.",
    });
  }
  if (page.scriptTags > 0) {
    changes.push({
      id: "scripts",
      what: "No scripts and no trackers",
      why: "The new page is one HTML file with inline CSS. It starts fast and runs no code.",
    });
  }

  // The finding-based list stays short; the promises below always show.
  changes.splice(5);

  if (options.engine === "model") {
    changes.push({
      id: "model",
      what: "Copy rewritten with a language model",
      why: "The words are shorter and easier to read, and they keep the meaning of your page.",
    });
  }

  const linksKept = page.links.length;
  const imagesKept = page.images.length;
  const kept = [
    linksKept ? `${linksKept} ${linksKept === 1 ? "link" : "links"}` : "",
    imagesKept ? `${imagesKept} ${imagesKept === 1 ? "image" : "images"}` : "",
  ].filter(Boolean);
  changes.push({
    id: "kept",
    what: kept.length ? `Your words, ${kept.join(" and ")} kept` : "Your words kept",
    why: "Uplift changes the design. It does not invent offers, prices or opening hours.",
  });

  changes.push({
    id: "contrast",
    what: "Readable contrast and 44 px tap targets",
    why: "Text is easy to read in daylight, and every link and button is easy to hit with a thumb.",
  });

  return changes.slice(0, 8);
}

/**
 * Full report: old score, new page, new score, and the changes.
 */
export function buildUpgradeReport({ html, url = "", finalUrl = "", plan = null, engine = "rules", version = "1.2.0" }) {
  const page = extractPage(html, url, finalUrl);
  const rulesPlan = buildRulesPlan(page);
  const usedPlan = plan ? planFromModel(plan, page) : rulesPlan;
  const built = renderUpgrade(usedPlan, page, { engine, version });
  const before = analyzeHtml(html, { url, finalUrl });
  const after = analyzeHtml(built.html, { url, finalUrl });
  return {
    html: built.html,
    changes: buildChanges(page, before, after, { engine }),
    scoreBefore: before.score,
    scoreAfter: after.score,
    page,
    before,
    after,
  };
}

/**
 * A safe "before" preview for a sandboxed iframe: no scripts, no frames, base
 * added so styles and images still resolve. Capped so the payload stays small.
 */
export function buildBeforePreview(html, finalUrl) {
  let out = String(html ?? "").slice(0, BEFORE_PREVIEW_MAX);
  out = out
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, "")
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  if (finalUrl && !/<base\b/i.test(out)) {
    out = out.replace(/<head([^>]*)>/i, `<head$1><base href="${escapeHtml(finalUrl)}">`);
  }
  return out;
}
