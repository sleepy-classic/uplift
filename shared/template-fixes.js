// Uplift — the four safe fixes the upgrade makes to the customer's own CSS.
//
// They come from the Template look checks. Each one changes the page's own
// stylesheet only. Every other property stays as it is. If a rule cannot be
// changed safely, it is skipped and the change list says why.
//
// Plain JavaScript on purpose: the Deno function and the Node tests both use it.

const SPACING_PROPS = [
  "padding", "padding-top", "padding-right", "padding-bottom", "padding-left",
  "margin", "margin-top", "margin-right", "margin-bottom", "margin-left",
  "gap", "row-gap", "column-gap",
];

const ANIMATABLE = ["color", "background-color", "border-color", "box-shadow", "transform", "opacity", "filter", "text-decoration-color"];
const ALIAS = { background: "background-color", "border": "border-color" };

/* ---------- colour helpers ---------- */

function tplHex(value) {
  const m = /#([0-9a-f]{3}|[0-9a-f]{6})\b/i.exec(String(value || ""));
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return { hex: "#" + h.toLowerCase(), r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
}

function tplLuminance({ r, g, b }) {
  const channel = (v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function tplContrast(a, b) {
  if (!a || !b) return null;
  const hi = Math.max(tplLuminance(a), tplLuminance(b));
  const lo = Math.min(tplLuminance(a), tplLuminance(b));
  return (hi + 0.05) / (lo + 0.05);
}

/* ---------- css reading ---------- */

function tplRules(css) {
  const out = [];
  const pattern = /([^{}]+)\{([^{}]*)\}/g;
  let match;
  while ((match = pattern.exec(css))) {
    out.push({ selector: match[1].trim(), body: match[2], start: match.index, end: match.index + match[0].length, raw: match[0] });
  }
  return out;
}

function tplDecls(body) {
  const map = new Map();
  for (const part of body.split(";")) {
    const cut = part.indexOf(":");
    if (cut < 1) continue;
    const prop = part.slice(0, cut).trim().toLowerCase();
    if (!prop) continue;
    map.set(prop, part.slice(cut + 1).trim());
  }
  return map;
}

function tplBody(body, map) {
  const order = [];
  for (const part of body.split(";")) {
    const cut = part.indexOf(":");
    if (cut < 1) continue;
    const prop = part.slice(0, cut).trim().toLowerCase();
    if (prop && map.has(prop) && !order.includes(prop)) order.push(prop);
  }
  for (const prop of map.keys()) if (!order.includes(prop)) order.push(prop);
  return "\n  " + order.map((prop) => `${prop}: ${map.get(prop)};`).join("\n  ") + "\n";
}

/* ---------- the fixes ---------- */

function fixGradientText(rule, map, options) {
  const clip = `${map.get("background-clip") || ""} ${map.get("-webkit-background-clip") || ""}`;
  if (!/\btext\b/.test(clip)) return null;

  const source = `${map.get("background-image") || ""} ${map.get("background") || ""}`;
  const stops = (source.match(/#[0-9a-f]{3,6}\b/gi) || []).map(tplHex).filter(Boolean);
  const background = tplHex(options.background || "#ffffff") || { hex: "#ffffff", r: 255, g: 255, b: 255 };
  // Keep the tplContrast the page already had: the stop that reads best on the
  // page background wins, and it must still reach 4.5 to 1.
  let best = null;
  for (const stop of stops.length ? stops : [background]) {
    const ratio = tplContrast(stop, background);
    if (ratio === null) continue;
    if (!best || ratio > best.ratio) best = { ...stop, ratio };
  }
  if (!best) {
    return { skipped: true, reason: "the gradient names no colour, so a solid text colour cannot be chosen" };
  }
  if (best.ratio < 4.5) {
    return { skipped: true, reason: `the best gradient colour gives ${best.ratio.toFixed(2)} to 1 on this background, under 4.5 to 1` };
  }

  map.delete("background-clip");
  map.delete("-webkit-background-clip");
  map.delete("-webkit-text-fill-color");
  if (/transparent|currentcolor/i.test(map.get("color") || "") || !map.get("color")) map.set("color", best.hex);
  else map.set("color", best.hex);
  return {
    what: `${rule.selector}: gradient text becomes solid ${best.hex} text (${best.ratio.toFixed(1)} to 1)`,
    why: "Solid text keeps the same look on every screen, and the tplContrast stays readable.",
  };
}

function fixSmallText(rule, map) {
  const size = /^(\d*\.?\d+)px$/.exec(String(map.get("font-size") || "").trim());
  if (!size) return null;
  const old = Number(size[1]);
  if (!(old > 0) || old >= 12) return null;

  map.set("font-size", "16px");
  const weight = 16 / old;
  const lineHeight = map.get("line-height");
  let lineNote = "";
  if (lineHeight) {
    const value = String(lineHeight).trim();
    if (/^\d*\.?\d+$/.test(value)) {
      const next = Math.round(Number(value) * weight * 100) / 100;
      if (next >= 1.3) {
        map.set("line-height", String(next));
        lineNote = `, line-height ${value} becomes ${next}`;
      } else {
        map.set("line-height", "1.5");
        lineNote = `, line-height ${value} becomes 1.5`;
      }
    } else if (/^\d*\.?\d+px$/.test(value)) {
      const next = Math.round(Number(value.replace("px", "")) * weight);
      map.set("line-height", `${next}px`);
      lineNote = `, line-height ${value} becomes ${next}px`;
    } else {
      map.set("line-height", "1.5");
      lineNote = `, line-height ${value} becomes 1.5`;
    }
  }
  return {
    what: `${rule.selector}: text ${old}px becomes 16px${lineNote}`,
    why: "Sixteen pixels is the size phone makers treat as the readable default, so nobody has to pinch.",
  };
}

function fixSpacing(rule, map, allRules, context = {}) {
  if (context.spacingOff === false) {
    // One line for the whole page, not one per rule.
    if (context.spacingNoted) return null;
    context.spacingNoted = true;
    return { skipped: true, reason: "the page already steps in its own rhythm, so its spacing is left as it is" };
  }
  const done = [];
  const skipped = [];
  for (const prop of SPACING_PROPS) {
    const value = map.get(prop);
    if (!value) continue;
    if (!/px|^0\b/.test(String(value)) && /(em|rem|%|vw|vh|ch|ex)\b/.test(String(value))) {
      skipped.push(`${prop}: ${value}`);
      continue;
    }
    let changed = false;
    const next = String(value).replace(/(-?\d*\.?\d+)px/g, (whole, number) => {
      const px = Number(number);
      if (px === 0) return whole;
      // Hairlines and negative nudges are not spacing steps.
      if (px < 6 || px < 0) return whole;
      const rounded = Math.round(px / 4) * 4;
      if (px === rounded) return whole;
      if (Math.abs(rounded - px) > 2) {
        skipped.push(`${prop}: ${px}px`);
        return whole;
      }
      changed = true;
      done.push(`${prop} ${px}px becomes ${rounded}px`);
      return `${rounded}px`;
    });
    if (changed) map.set(prop, next);
  }
  if (!done.length) {
    if (skipped.length) return { skipped: true, reason: `${skipped.join(", ")} is written in another unit or sits more than 2 px from a step of 4` };
    return null;
  }
  return {
    what: `${rule.selector}: ${done.join(", ")}`,
    why: "Every step sits on a 4 px grid, so the page lines up with itself.",
  };
}

function fixTransitionAll(rule, map, allRules) {
  const transition = map.get("transition");
  const propList = map.get("transition-property");
  const target = transition && /\ball\b/.test(transition) ? "transition" : propList && /\ball\b/.test(propList) ? "transition-property" : null;
  if (!target) return null;

  const base = rule.selector;
  const changed = [];
  for (const other of allRules) {
    if (!/:(hover|focus|focus-visible|active)\b/.test(other.selector)) continue;
    const plain = other.selector.replace(/:(hover|focus|focus-visible|active)\b/g, "").trim();
    if (plain !== base) continue;
    for (const prop of tplDecls(other.body).keys()) changed.push(ALIAS[prop] || prop);
  }
  const names = [...new Set(changed)].filter((prop) => ANIMATABLE.includes(prop));
  if (!names.length) {
    return { skipped: true, reason: "the page has no hover or focus rule for this selector, so the changing properties cannot be named" };
  }

  const value = target === "transition" ? String(transition) : String(propList);
  const timing = value.replace(/\ball\b/, "").trim();
  const replacement = `${names.join(", ")}${timing ? " " + timing.replace(/^,?\s*/, "") : ""}`.trim();
  map.set(target, replacement);
  return {
    what: `${base}: transition all becomes ${replacement}`,
    why: "Only the properties that change are animated, so the page moves less and stays faster.",
  };
}

/** How often each px spacing value appears on the page. */
function tplSpacing(css) {
  const values = new Map();
  const add = (n) => values.set(n, (values.get(n) || 0) + 1);
  for (const rule of tplRules(css)) {
    const map = tplDecls(rule.body);
    for (const prop of SPACING_PROPS) {
      const value = map.get(prop);
      if (!value) continue;
      for (const px of String(value).match(/-?\d*\.?\d+px/gi) || []) {
        const n = Math.abs(Number(px.replace("px", "")));
        if (n >= 3 && n <= 160) add(Math.round(n));
      }
    }
  }
  const list = [...values.entries()].sort((a, b) => b[1] - a[1]);
  const repeated = list.filter(([, count]) => count >= 2).map(([value]) => value);
  return repeated.length >= 3 ? repeated : list.map(([value]) => value);
}

function tplGcd(list) {
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  return list.reduce((acc, value) => gcd(acc, value), list[0] || 0);
}

const FIXES = [
  { id: "gradient-text", run: fixGradientText },
  { id: "small-text", run: fixSmallText },
  { id: "spacing-grid", run: fixSpacing },
  { id: "transition-all", run: (rule, map, all) => fixTransitionAll(rule, map, all) },
];

/**
 * Fix one stylesheet.
 * @param {string} css
 * @param {{ background?: string }} [options]
 * @returns {{ css: string, changes: object[] }}
 */
export function fixTemplateCss(css, options = {}) {
  const source = String(css ?? "");
  const rules = tplRules(source);
  const spacing = tplSpacing(source);
  // A page that already steps in its own rhythm (5, 15, 30 …) keeps it.
  const top = spacing.slice(0, 8);
  const ownScale = top.length >= 3 && tplGcd(top) >= 3;
  const context = { ...options, spacingOff: !ownScale };
  const changes = [];
  if (!rules.length) return { css: source, changes };

  let out = "";
  let cursor = 0;
  for (const rule of rules) {
    out += source.slice(cursor, rule.start);
    let map = tplDecls(rule.body);
    const before = JSON.stringify([...map]);
    for (const fix of FIXES) {
      let result = null;
      try {
        result = fix.run(rule, map, rules, context);
      } catch {
        result = null;
      }
      if (!result) continue;
      if (result.skipped) {
        changes.push({ id: fix.id, selector: rule.selector, status: "skipped", what: `${rule.selector}: not changed`, why: result.reason });
      } else {
        changes.push({ id: fix.id, selector: rule.selector, status: "applied", what: result.what, why: result.why });
      }
    }
    const after = JSON.stringify([...map]);
    out += before === after ? rule.raw : `${rule.selector}{${tplBody(rule.body, map)}}`;
    cursor = rule.end;
  }
  out += source.slice(cursor);
  return { css: out, changes };
}

/**
 * Keep the headings in one clean order: one h1, then no skipped levels.
 * The words, attributes, ids and anchors inside stay exactly as they are.
 */
export function normalizeHeadingsHtml(html) {
  const source = String(html ?? "");
  const matchRe = /<h([1-6])(\b[^>]*)>([\s\S]*?)<\/h\1>/gi;
  const found = [];
  let match;
  while ((match = matchRe.exec(source))) {
    found.push({ level: Number(match[1]), attrs: match[2], inner: match[3] });
  }
  if (!found.length) {
    // A page with no heading at all gets one from its own title words.
    const title = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(source);
    const words = title ? title[1].replace(/\.\s*$/, "").trim() : "";
    if (!words) return source;
    const heading = `<h1>${words}</h1>`;
    if (/<main\b[^>]*>/i.test(source)) return source.replace(/<main\b[^>]*>/i, (open) => `${open}${heading}`);
    if (/<body\b[^>]*>/i.test(source)) return source.replace(/<body\b[^>]*>/i, (open) => `${open}${heading}`);
    return source.replace(/<html\b[^>]*>/i, (open) => `${open}${heading}`);
  }
  const firstH1 = found.findIndex((item) => item.level === 1);
  const mainIndex = firstH1 === -1 ? 0 : firstH1;
  let previous = 0;
  const levels = found.map((item, index) => {
    let next;
    if (index === mainIndex) next = 1;
    else if (index < mainIndex) {
      next = Math.max(2, Math.min(6, item.level));
      if (previous && next > previous + 1) next = previous + 1;
      next = Math.max(2, next);
    } else {
      const wanted = item.level === 1 ? 2 : Math.max(2, item.level);
      next = Math.min(6, previous ? Math.min(wanted, previous + 1) : Math.min(wanted, 2));
      if (next < 2) next = 2;
    }
    previous = next;
    return next;
  });
  let index = 0;
  return source.replace(/<h([1-6])(\b[^>]*)>([\s\S]*?)<\/h\1>/gi, (whole, _level, attrs, inner) => {
    const next = levels[index++];
    return `<h${next}${attrs}>${inner}</h${next}>`;
  });
}

function tfDecode(value) {
  return String(value ?? "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'").replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function tfAttrs(tag) {
  const attrs = {};
  const body = String(tag).replace(/^<\s*[a-z0-9-]+/i, "").replace(/\/?>$/, "");
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match;
  while ((match = re.exec(body))) {
    const name = match[1].toLowerCase();
    if (name in attrs) continue;
    const raw = match[3] ?? match[4] ?? match[5];
    attrs[name] = raw === undefined ? "" : tfDecode(raw);
  }
  return attrs;
}

function tfHeadings(html) {
  const levels = [];
  const re = /<h([1-6])\b[^>]*>/gi;
  let match;
  while ((match = re.exec(String(html ?? "")))) levels.push(Number(match[1]));
  const h1 = levels.filter((level) => level === 1).length;
  let skipped = 0;
  for (let index = 1; index < levels.length; index += 1) {
    if (levels[index] - levels[index - 1] > 1) skipped += 1;
  }
  return { count: levels.length, h1, skipped };
}

function tfImages(html) {
  const out = [];
  for (const match of String(html ?? "").matchAll(/<img\b[^>]*>/gi)) {
    const attrs = tfAttrs(match[0]);
    out.push({ tag: match[0], src: attrs.src || "", hasAlt: Object.prototype.hasOwnProperty.call(attrs, "alt"), alt: attrs.alt ?? "" });
  }
  return out;
}

function tfLabelText(html) {
  return String(html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function tfUnlabeledFields(html) {
  const source = String(html ?? "");
  const labelled = new Set();
  for (const match of source.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/gi)) {
    const open = match[0].match(/^<label\b[^>]*>/i)?.[0] || "";
    const attrs = tfAttrs(open);
    if (attrs.for) labelled.add(attrs.for);
    for (const field of match[1].matchAll(/<(?:input|select|textarea)\b[^>]*>/gi)) {
      const fieldAttrs = tfAttrs(field[0]);
      if (fieldAttrs.id) labelled.add(fieldAttrs.id);
    }
  }
  const out = [];
  for (const match of source.matchAll(/<(input|select|textarea)\b[^>]*>/gi)) {
    const tag = match[0];
    const attrs = tfAttrs(tag);
    const type = (attrs.type || (match[1].toLowerCase() === "input" ? "text" : match[1].toLowerCase())).toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(type)) continue;
    if (attrs["aria-label"] || attrs["aria-labelledby"] || attrs.title) continue;
    if (attrs.id && labelled.has(attrs.id)) continue;
    out.push({ tag: match[1].toLowerCase(), name: attrs.name || "", id: attrs.id || "", type, placeholder: attrs.placeholder || "" });
  }
  return out;
}

/**
 * A plain report of the cheap basics in one generated page. It says what was
 * checked, not that the page is certified. Layout at 320 px needs a browser,
 * so the phone row stays cannot-tell here and never changes any score.
 */
export function generatedBasics(html, options = {}) {
  const source = String(html ?? "");
  const sourceHtml = options.sourceHtml === undefined ? null : String(options.sourceHtml);
  const ownerFixes = Array.isArray(options.ownerFixes) ? options.ownerFixes.slice(0, 8) : [];
  if (!source.trim()) {
    return { checked: false, certified: false, status: "cannot-tell", ownerFixes, checks: [] };
  }
  const heading = tfHeadings(source);
  const images = tfImages(source);
  const missingAlt = images.filter((image) => !image.hasAlt);
  const checks = [];

  checks.push({
    id: "h1",
    title: "Exactly one h1",
    status: heading.h1 === 1 ? "pass" : "fail",
    detail: heading.h1 === 1 ? "The page has one h1." : `The page has ${heading.h1} h1 headings.`,
  });
  checks.push({
    id: "heading-order",
    title: "Heading order with no skipped levels",
    status: heading.skipped === 0 ? "pass" : "fail",
    detail: heading.skipped === 0 ? "Every heading step goes up by one level at most." : `${heading.skipped} heading ${heading.skipped === 1 ? "jump skips" : "jumps skip"} a level.`,
  });
  checks.push({
    id: "image-alt",
    title: "Every image has an alt attribute",
    status: missingAlt.length === 0 ? "pass" : "fail",
    detail: missingAlt.length === 0 ? `${images.length} ${images.length === 1 ? "image has" : "images have"} an alt attribute. Empty alt stays empty.` : `${missingAlt.length} ${missingAlt.length === 1 ? "image has" : "images have"} no alt attribute.`,
  });

  if (sourceHtml === null) {
    checks.push({ id: "alt-preserved", title: "Original alt text kept exactly", status: "cannot-tell", detail: "The original page was not passed in, so this cannot be judged here." });
  } else {
    const original = tfImages(sourceHtml);
    const bySrc = new Map(original.map((image) => [image.src, image]));
    const changed = [];
    for (const image of images) {
      const before = bySrc.get(image.src);
      if (!before) continue;
      if (before.hasAlt !== image.hasAlt || before.alt !== image.alt) changed.push(image.src);
    }
    checks.push({
      id: "alt-preserved",
      title: "Original alt text kept exactly",
      status: changed.length === 0 ? "pass" : "fail",
      detail: changed.length === 0 ? "Images in the new page keep the customer's alt text, including empty alt." : `${changed.length} ${changed.length === 1 ? "image has" : "images have"} different alt text.`,
    });
  }

  const focus = /:focus-visible\b/.test(source);
  checks.push({
    id: "focus-visible",
    title: "A visible keyboard focus ring",
    status: focus ? "pass" : "fail",
    detail: focus ? "A :focus-visible rule is present." : "No :focus-visible rule was found.",
  });

  const unlabeled = tfUnlabeledFields(source);
  const labelList = unlabeled.map((field) => field.name || field.placeholder || field.type || "field");
  const fieldFixes = [...ownerFixes.map((item) => item.name || item.placeholder || item.type || "field")];
  for (const item of labelList) if (!fieldFixes.includes(item)) fieldFixes.push(item);
  checks.push({
    id: "form-labels",
    title: "Form fields have clear labels",
    status: fieldFixes.length === 0 ? "pass" : "fail",
    detail: fieldFixes.length === 0 ? "Every form field has a label or aria-label." : `${fieldFixes.length} ${fieldFixes.length === 1 ? "field needs" : "fields need"} a label from the owner: ${fieldFixes.join(", ")}.`,
  });
  checks.push({
    id: "phone-320",
    title: "No sideways scroll at 320 px",
    status: "cannot-tell",
    detail: "This needs a browser at 320 px. It is checked in the browser test matrix, not from HTML.",
  });

  return {
    checked: true,
    certified: false,
    status: checks.some((check) => check.status === "fail") ? "fail" : "pass",
    ownerFixes: fieldFixes.map((name) => ({ name })),
    checks,
  };
}

/** Fix the stylesheets and inline styles in one page. */
export function fixTemplateHtml(html, options = {}) {
  const source = String(html ?? "");
  const changes = [];
  let out = source.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (whole, attrs, css) => {
    const fixed = fixTemplateCss(css, options);
    changes.push(...fixed.changes);
    return `<style${attrs}>${fixed.css}</style>`;
  });
  out = out.replace(/(\sstyle\s*=\s*")([^"]*)(")/gi, (whole, open, css, close) => {
    const fixed = fixTemplateCss(`x{${css}}`, options);
    const inner = fixed.css.slice(fixed.css.indexOf("{") + 1, fixed.css.lastIndexOf("}"));
    changes.push(...fixed.changes.map((change) => ({ ...change, what: `inline style, ${change.what.replace(/^[^:]+: /, "")}` })));
    return `${open}${inner.trim()}${close}`;
  });
  out = out.replace(/(\sstyle\s*=\s*')([^']*)(')/gi, (whole, open, css, close) => {
    const fixed = fixTemplateCss(`x{${css}}`, options);
    const inner = fixed.css.slice(fixed.css.indexOf("{") + 1, fixed.css.lastIndexOf("}"));
    changes.push(...fixed.changes.map((change) => ({ ...change, what: `inline style, ${change.what.replace(/^[^:]+: /, "")}` })));
    return `${open}${inner.trim()}${close}`;
  });
  const headed = normalizeHeadingsHtml(out);
  const changed = headed !== out || changes.length > 0;
  out = headed;
  if (changed && !/:focus-visible/.test(out)) {
    const safe = "img,svg,video{max-width:100%;height:auto}body{overflow-wrap:break-word}pre,code{max-width:100%;overflow-x:auto;white-space:pre-wrap}table{display:block;max-width:100%;overflow-x:auto}td,th{overflow-wrap:anywhere}:focus-visible{outline:3px solid #111;outline-offset:2px;box-shadow:0 0 0 5px #fff}";
    const block = `<style>${safe}</style>`;
    out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `${block}</head>`) : `${block}${out}`;
  }
  return { html: out, changes };
}

/** The page's own body background, read from its CSS. Used for tplContrast. */
export function pageBackground(html) {
  const source = String(html ?? "");
  const rules = tplRules([...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n"));
  for (const rule of rules) {
    if (!/(^|,)\s*(body|html)\s*(,|$)/i.test(rule.selector)) continue;
    const map = tplDecls(rule.body);
    const value = map.get("background-color") || map.get("background") || "";
    const hex = tplHex(value);
    if (hex) return hex.hex;
  }
  return "#ffffff";
}
