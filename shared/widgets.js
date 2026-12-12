// Uplift — small shop blocks for the upgraded page.
//
// Hours, a map card, a price list, a gallery and a contact block, built only
// from facts the page already has. The page picks the blocks that fit: a block
// is added only when the page does not already show that content in that form.
// Nothing is invented: no team, no reviews, no offers.

import { escapeHtml } from "./upgrade.js";

const LABELS = {
  de: {
    title: "Auf einen Blick",
    hours: "Öffnungszeiten",
    prices: "Preise",
    map: "So finden Sie uns",
    gallery: "Bilder",
    contact: "Kontakt",
    call: "Anrufen",
    mail: "Schreiben",
    open: "In der Karte öffnen",
    form: "Nachricht senden",
  },
  en: {
    title: "At a glance",
    hours: "Opening hours",
    prices: "Prices",
    map: "Find us",
    gallery: "Pictures",
    contact: "Contact",
    call: "Call",
    mail: "Write",
    open: "Open in the map",
    form: "Send a message",
  },
};

function labels(lang) {
  return LABELS[String(lang || "en").slice(0, 2).toLowerCase()] || LABELS.en;
}

function splitHours(line) {
  const match = String(line).match(/^(.*?)(\d{1,2}[:.]\d{2}.*)$/);
  if (!match || !match[1].trim()) return { day: "", time: line };
  return { day: match[1].trim(), time: match[2].trim() };
}

function splitPrice(line) {
  const match = String(line).match(/^(.*?)((?:€|EUR|CHF|\$|£)\s*[\d.,]+|[\d.,]+\s*(?:€|EUR|CHF|\$|£))$/i);
  if (!match || !match[1].trim()) return { name: line, price: "" };
  return { name: match[1].trim(), price: match[2].trim() };
}

function hoursBlock(facts, t) {
  const rows = facts.hours.slice(0, 10).map((line) => {
    const { day, time } = splitHours(line);
    return day
      ? `<li><b>${escapeHtml(day)}</b><span>${escapeHtml(time)}</span></li>`
      : `<li><span>${escapeHtml(line)}</span></li>`;
  }).join("");
  return `<div class="u-w u-w--hours"><h3>${t.hours}</h3><ul>${rows}</ul></div>`;
}

function pricesBlock(facts, t) {
  const rows = facts.prices.slice(0, 12).map((line) => {
    const { name, price } = splitPrice(line);
    return `<li><b>${escapeHtml(name)}</b>${price ? `<span>${escapeHtml(price)}</span>` : ""}</li>`;
  }).join("");
  return `<div class="u-w u-w--prices"><h3>${t.prices}</h3><ul>${rows}</ul></div>`;
}

function mapBlock(facts, t) {
  const address = facts.addresses.slice(0, 2).join(", ");
  const href = `https://www.openstreetmap.org/search?query=${encodeURIComponent(address)}`;
  return `<div class="u-w u-w--map"><h3>${t.map}</h3><div class="u-w__map" aria-hidden="true"><span class="u-w__pin"></span></div><p>${escapeHtml(address)}</p><a href="${escapeHtml(href)}" target="_blank" rel="noopener">${t.open}</a></div>`;
}

function galleryBlock(facts, t) {
  const images = facts.images.slice(0, 6).map((image) => {
    const size = image.width && image.height ? ` width="${image.width}" height="${image.height}"` : "";
    return `<img src="${escapeHtml(image.src)}" alt="${escapeHtml(image.alt || "")}"${size} loading="lazy" decoding="async">`;
  }).join("");
  return `<div class="u-w u-w--gallery"><h3>${t.gallery}</h3><div class="u-w__gallery">${images}</div></div>`;
}

function contactBlock(facts, t) {
  const actions = [];
  const phone = facts.phones.find((value) => /[\s()]/.test(value)) || facts.phones[0];
  if (phone) actions.push(`<a class="u-w__btn" href="tel:${escapeHtml(phone.replace(/[^\d+]/g, ""))}"><span>${t.call}</span><b>${escapeHtml(phone)}</b></a>`);
  if (facts.emails[0]) actions.push(`<a class="u-w__btn" href="mailto:${escapeHtml(facts.emails[0])}"><span>${t.mail}</span><b>${escapeHtml(facts.emails[0])}</b></a>`);
  return `<div class="u-w u-w--contact"><h3>${t.contact}</h3><div class="u-w__actions">${actions.join("")}</div></div>`;
}

function formBlock(facts, t) {
  const fields = (facts.fields || []).slice(0, 5).map((field) => {
    const name = escapeHtml(field.name || field.label || "field");
    const label = escapeHtml(field.label || field.name || "Field");
    if (field.type === "textarea") return `<label>${label}<textarea name="${name}" rows="3"></textarea></label>`;
    if (field.type === "select" && field.options?.length) {
      const options = field.options.map((option) => `<option value="${escapeHtml(option.value)}">${escapeHtml(option.text)}</option>`).join("");
      return `<label>${label}<select name="${name}">${options}</select></label>`;
    }
    return `<label>${label}<input type="${escapeHtml(field.type || "text")}" name="${name}"></label>`;
  }).join("");
  const action = facts.form?.action ? ` action="${escapeHtml(facts.form.action)}"` : "";
  const method = facts.form?.method === "post" ? "post" : "get";
  return `<div class="u-w u-w--form"><h3>${t.contact}</h3><form${action} method="${method}">${fields}<button type="submit">${t.form}</button></form></div>`;
}

const STYLE = `
.u-widgets{margin:clamp(36px,6vw,80px) auto 0;max-width:1100px;padding:0 clamp(16px,4vw,32px)}
.u-widgets__title{font-size:clamp(1.4rem,3vw,2rem);margin:0 0 16px}
.u-widgets__grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(250px,1fr))}
.u-w{background:color-mix(in srgb,var(--u-bg,#fff) 84%,var(--u-ink,#111) 5%);border:1px solid var(--u-line,rgba(0,0,0,.14));border-radius:18px;padding:20px;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:inset 0 1px 0 rgba(255,255,255,.16)}
.u-w h3{font-size:1.02rem;margin:0 0 12px;letter-spacing:.01em}
.u-w ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.u-w li{display:flex;justify-content:space-between;gap:12px;padding-bottom:8px;border-bottom:1px solid var(--u-line,rgba(0,0,0,.12))}
.u-w li:last-child{border-bottom:0;padding-bottom:0}
.u-w li b{font-weight:600}
.u-w li span{white-space:nowrap;font-variant-numeric:tabular-nums}
.u-w p{margin:0 0 10px}
.u-w a{color:var(--u-link,currentColor)}
.u-w__map{height:110px;border-radius:12px;margin-bottom:12px;position:relative;overflow:hidden;background:
 linear-gradient(90deg,transparent 0 46%,var(--u-line,rgba(0,0,0,.12)) 46% 47%,transparent 47%),
 linear-gradient(0deg,transparent 0 58%,var(--u-line,rgba(0,0,0,.12)) 58% 59%,transparent 59%),
 radial-gradient(70% 60% at 30% 30%,color-mix(in srgb,var(--u-accent,#b4532a) 18%,transparent),transparent 70%)}
.u-w__pin{position:absolute;left:52%;top:44%;width:14px;height:14px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:var(--u-accent,#b4532a);box-shadow:0 0 0 6px color-mix(in srgb,var(--u-accent,#b4532a) 22%,transparent)}
.u-w__gallery{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.u-w__gallery img{width:100%;height:auto;border-radius:10px;display:block}
.u-w__actions{display:grid;gap:8px}
.u-w__btn{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:44px;padding:9px 14px;border-radius:14px;background:var(--u-accent,#b4532a);color:var(--u-accent-ink,#fff);text-decoration:none;font-weight:600;line-height:1.25;overflow-wrap:anywhere;text-align:left}
.u-w__btn span{font-size:.72rem;letter-spacing:.08em;text-transform:uppercase;opacity:.85}
.u-w__btn b{font-weight:600;font-size:.92em}
.u-w form{display:grid;gap:10px}
.u-w label{display:grid;gap:4px;font-size:.86rem}
.u-w input,.u-w select,.u-w textarea{width:100%;padding:10px 12px;border:1px solid var(--u-line,rgba(0,0,0,.2));border-radius:10px;background:transparent;color:inherit;font:inherit}
.u-w button{min-height:44px;border:0;border-radius:999px;background:var(--u-accent,#b4532a);color:var(--u-accent-ink,#fff);font-weight:600;cursor:pointer}
@media (max-width:600px){.u-w__gallery{grid-template-columns:repeat(2,minmax(0,1fr))}}
`.trim();

/** Which blocks fit this page, and the HTML for them. */
export function pickWidgets(facts, html) {
  const source = String(html ?? "");
  const t = labels(facts.lang);
  const blocks = [];
  const hasHoursTable = /<table[\s\S]{0,5000}?\d{1,2}[:.]\d{2}/i.test(source);
  const hasPriceList = /<(ul|ol|table)[\s\S]{0,8000}?(?:€|EUR|CHF|\$|£)/i.test(source);
  const hasMapLink = /openstreetmap|google\.[a-z.]+\/maps|maps\.app/i.test(source);
  const hasForm = /<form\b/i.test(source);
  const imageCount = (source.match(/<img\b/gi) || []).length;

  if (facts.hours?.length && !hasHoursTable) blocks.push({ kind: "hours", html: hoursBlock(facts, t) });
  if (facts.prices?.length && !hasPriceList) blocks.push({ kind: "prices", html: pricesBlock(facts, t) });
  if (facts.addresses?.length && !hasMapLink) blocks.push({ kind: "map", html: mapBlock(facts, t) });
  if ((facts.images?.length || 0) >= 3 && !/<figure\b|class="[^"]*gallery/i.test(source)) blocks.push({ kind: "gallery", html: galleryBlock(facts, t) });
  if (facts.form?.action && !hasForm) blocks.push({ kind: "form", html: formBlock(facts, t) });
  else if ((facts.phones?.length || facts.emails?.length) && !hasForm) blocks.push({ kind: "contact", html: contactBlock(facts, t) });

  return { kinds: blocks.map((block) => block.kind), html: blocks.map((block) => block.html).join("") };
}

/** Add the blocks to the page, once. */
export function addWidgets(html, facts) {
  if (!html || !facts) return html;
  let page = String(html).replace(/<section\b[^>]*data-uplift-widgets[^>]*>[\s\S]*?<\/section>/gi, "");
  page = page.replace(/<style\b[^>]*data-uplift-widgets[^>]*>[\s\S]*?<\/style>/gi, "");
  const picked = pickWidgets(facts, page);
  if (!picked.kinds.length) return page;
  const t = labels(facts.lang);
  const block = `<style data-uplift-widgets>${STYLE}</style><section class="u-widgets" data-uplift-widgets aria-label="${escapeHtml(t.title)}"><h2 class="u-widgets__title">${escapeHtml(t.title)}</h2><div class="u-widgets__grid">${picked.html}</div></section>`;
  if (/<\/main>/i.test(page)) page = page.replace(/<\/main>/i, `${block}</main>`);
  else if (/<\/body>/i.test(page)) page = page.replace(/<\/body>/i, `${block}</body>`);
  else page = `${page}${block}`;
  return page;
}
