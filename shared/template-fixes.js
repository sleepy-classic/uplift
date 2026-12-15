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
