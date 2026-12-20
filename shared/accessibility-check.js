// Uplift — a cheap, markup-only check after an upgrade. It records counts
// only: missing image alt text, unlabelled form fields, empty buttons or
// links, low-contrast text with known CSS colours, and small tap targets.
// It never uses a browser and never prints markup or claims compliance.

import { decodeEntities, parseAttributes, stripTags } from "./audit.js";

const FIELDS = ["imagesWithoutAlt", "fieldsWithoutLabel", "controlsWithoutText", "lowContrast", "smallTapTargets"];
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const SKIP_TAGS = new Set(["script", "style", "template", "noscript", "head", "title", "svg", "defs", "path"]);
const NAMED = {
  black: [0, 0, 0], silver: [192, 192, 192], gray: [128, 128, 128], grey: [128, 128, 128],
  white: [255, 255, 255], maroon: [128, 0, 0], red: [255, 0, 0], purple: [128, 0, 128],
  fuchsia: [255, 0, 255], green: [0, 128, 0], lime: [0, 255, 0], olive: [128, 128, 0],
  yellow: [255, 255, 0], navy: [0, 0, 128], blue: [0, 0, 255], teal: [0, 128, 128],
  aqua: [0, 255, 255], orange: [255, 165, 0],
};

function normalizeCounts(raw) {
  const out = {};
  for (const field of FIELDS) {
    const value = Number(raw?.[field]);
    out[field] = Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  }
  return out;
}

function declaredIds(html) {
  const ids = new Set();
  const labels = [];
  for (const match of html.matchAll(/<label\b[^>]*>[\s\S]*?<\/label>/gi)) {
    const attrs = parseAttributes(match[0].match(/^<label\b[^>]*>/i)?.[0] || "");
    if (attrs.for) ids.add(attrs.for);
    labels.push(match[0]);
  }
  return { ids, labels };
}

function countMissingAlt(body) {
  let count = 0;
  for (const match of body.matchAll(/<img\b[^>]*>/gi)) {
    const attrs = parseAttributes(match[0]);
    if (!("alt" in attrs)) count += 1;
  }
  return count;
}

function countUnlabelledFields(body) {
  const { ids, labels } = declaredIds(body);
  let count = 0;
  for (const match of body.matchAll(/<(input|select|textarea)\b[^>]*>/gi)) {
    const tag = match[0];
    const attrs = parseAttributes(tag);
    const type = (attrs.type || (match[1].toLowerCase() === "input" ? "text" : match[1].toLowerCase())).toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(type)) continue;
    if (attrs["aria-label"] || attrs["aria-labelledby"] || attrs.title) continue;
    if (attrs.id && ids.has(attrs.id)) continue;
    if (labels.some((label) => label.includes(tag))) continue;
    count += 1;
  }
  return count;
}

function readableName(open, inner) {
  const attrs = parseAttributes(open);
  if (attrs["aria-label"]?.trim() || attrs["aria-labelledby"]?.trim() || attrs.title?.trim()) return true;
  if (decodeEntities(stripTags(inner)).replace(/\s+/g, " ").trim()) return true;
  for (const tag of inner.matchAll(/<img\b[^>]*>/gi)) {
    if (parseAttributes(tag[0]).alt?.trim()) return true;
  }
  if (/<title\b[^>]*>\s*[^<\s][\s\S]*?<\/title>/i.test(inner)) return true;
  for (const tag of inner.matchAll(/<[a-z][^>]*>/gi)) {
    if (/aria-label\s*=\s*(?:"[^"]*\S[^"]*"|'[^']*\S[^']*')/i.test(tag[0])) return true;
  }
  return false;
}

function countEmptyControls(body) {
  let count = 0;
  for (const match of body.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/gi)) {
    if (!readableName(match[0], match[1])) count += 1;
  }
  for (const match of body.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)) {
    const open = match[0].match(/^<a\b[^>]*>/i)?.[0] || "";
    const attrs = parseAttributes(open);
    if (!("href" in attrs)) continue;
    if (!readableName(open, match[1])) count += 1;
  }
  return count;
}

function parseDecls(body) {
  const out = {};
  for (const part of String(body).split(";")) {
    const colon = part.indexOf(":");
    if (colon < 0) continue;
    const prop = part.slice(0, colon).trim().toLowerCase();
    const value = part.slice(colon + 1).trim();
    if (prop && value) out[prop] = value;
  }
  return out;
}

function parseRules(css) {
  const rules = [];
  const source = String(css || "").replace(/\/\*[\s\S]*?\*\//g, "");
  let index = 0;
  while (index < source.length) {
    const open = source.indexOf("{", index);
    if (open < 0) break;
    const selector = source.slice(index, open).trim();
    let depth = 1;
    let close = open + 1;
    while (close < source.length && depth > 0) {
      const ch = source[close++];
      if (ch === "{") depth += 1;
      else if (ch === "}") depth -= 1;
    }
    const body = source.slice(open + 1, close - 1);
    if (selector.startsWith("@")) {
      if (/^@(?:media|supports|layer|container)\b/i.test(selector)) rules.push(...parseRules(body));
    } else if (selector) {
      const decls = parseDecls(body);
      for (const one of selector.split(",")) {
        const compiled = compileSelector(one.trim());
        if (compiled) rules.push({ selector: compiled, decls });
      }
    }
    index = close;
  }
  return rules;
}

function compileCompound(text) {
  if (!text) return null;
  let source = text.trim();
  if (source.includes(":")) {
    if (source !== ":root") return null;
    source = "html";
  }
  const attrs = [];
  source = source.replace(/\[([^\]]+)\]/g, (_, inner) => {
    const match = /^([\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s\]]+)))?$/.exec(inner.trim());
    if (match) attrs.push({ name: match[1].toLowerCase(), value: match[2] ?? match[3] ?? match[4] ?? null });
    return "";
  });
  if (/[:#*.>+~]/.test(source.replace(/^[.#]/, "")) && !/^[\w#.-]*$/.test(source)) {
    // Unknown syntax: keep the known tag/class/id tokens only below.
  }
  if (/[^\w#.-]/.test(source)) return null;
  const tagMatch = /^([a-z][\w-]*|\*)/i.exec(source);
  const tag = tagMatch ? tagMatch[1].toLowerCase() : "";
  if (tagMatch) source = source.slice(tagMatch[0].length);
  const classes = [...source.matchAll(/\.([\w-]+)/g)].map((match) => match[1]);
  const ids = [...source.matchAll(/#([\w-]+)/g)].map((match) => match[1]);
  if (!tag && !classes.length && !ids.length && !attrs.length) return null;
  return { tag, classes, ids, attrs };
}

function compileSelector(selector) {
  if (/:(?!root\b)/.test(selector)) return null;
  const parts = selector.replace(/:root\b/g, "html").replace(/\s*>\s*/g, " > ").trim().split(/\s+/);
  const steps = [];
  let direct = false;
  for (const token of parts) {
    if (token === ">") {
      direct = true;
      continue;
    }
    const compound = compileCompound(token);
    if (!compound) return null;
    steps.push({ compound, direct });
    direct = false;
  }
  return steps.length ? steps : null;
}

function matchCompound(node, compound) {
  if (compound.tag && compound.tag !== "*" && node.tag !== compound.tag) return false;
  for (const id of compound.ids) if (node.id !== id) return false;
  for (const cls of compound.classes) if (!node.classes.has(cls)) return false;
  for (const attr of compound.attrs) {
    if (!(attr.name in node.attrs)) return false;
    if (attr.value !== null && String(node.attrs[attr.name] ?? "") !== attr.value) return false;
  }
  return true;
}

function matchesSelector(node, steps, ancestors) {
  let last = steps.length - 1;
  if (!matchCompound(node, steps[last].compound)) return false;
  let ancestorIndex = ancestors.length - 1;
  last -= 1;
  while (last >= 0) {
    const step = steps[last];
    if (step.direct) {
      if (ancestorIndex < 0 || !matchCompound(ancestors[ancestorIndex], step.compound)) return false;
      ancestorIndex -= 1;
      last -= 1;
      continue;
    }
    let found = false;
    while (ancestorIndex >= 0) {
      if (matchCompound(ancestors[ancestorIndex], step.compound)) {
        found = true;
        ancestorIndex -= 1;
        break;
      }
      ancestorIndex -= 1;
    }
    if (!found) return false;
    last -= 1;
  }
  return true;
}

function a11yResolveVars(value, vars) {
  let out = String(value ?? "").replace(/!important/gi, "").trim();
  for (let step = 0; step < 6 && out.includes("var("); step += 1) {
    const before = out;
    out = out.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*))?\)/g, (_, name, fallback) => {
      const found = vars[name];
      if (found !== undefined && String(found).trim() !== "") return String(found).trim();
      return fallback === undefined ? "" : String(fallback).trim();
    });
    if (out === before) break;
  }
  return out.includes("var(") ? "" : out;
}

function parseColor(value, vars) {
  let source = String(value ?? "").replace(/!important/gi, "").trim();
  if (!source || /color-mix|gradient|url\(/i.test(source)) return null;
  source = a11yResolveVars(source, vars).toLowerCase();
  if (!source || /color-mix|gradient|url\(|var\(/i.test(source)) return null;
  if (source === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const hex = /#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})\b/.exec(source);
  if (hex) {
    let h = hex[1];
    if (h.length <= 4) h = [...h].map((ch) => ch + ch).join("");
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
    };
  }
  const rgb = /rgba?\(([^)]+)\)/.exec(source);
  if (rgb) {
    const parts = rgb[1].replace(/\//g, " ").split(/[,\s]+/).filter(Boolean);
    if (parts.length >= 3) {
      const channel = (part) => part.endsWith("%") ? Math.round(Math.max(0, Math.min(100, parseFloat(part))) * 2.55) : parseFloat(part);
      const alpha = parts[3] === undefined ? 1 : parts[3].endsWith("%") ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]);
      const r = channel(parts[0]);
      const g = channel(parts[1]);
      const b = channel(parts[2]);
      if ([r, g, b, alpha].every(Number.isFinite)) return { r, g, b, a: Math.max(0, Math.min(1, alpha)) };
    }
  }
  const name = /\b([a-z]+)\b/.exec(source)?.[1];
  if (name && NAMED[name]) return { r: NAMED[name][0], g: NAMED[name][1], b: NAMED[name][2], a: 1 };
  return null;
}

function a11yLuminance(color) {
  const channel = (value) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

function a11yContrastRatio(first, second) {
  const a = a11yLuminance(first);
  const b = a11yLuminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function edgeStyle(node) {
  const props = {};
  const vars = { ...(node.parent?.vars || {}) };
  const ancestors = node.ancestors;
  for (const rule of node.rules) {
    if (!matchesSelector(node, rule.selector, ancestors)) continue;
    for (const [prop, val] of Object.entries(rule.decls)) {
      if (prop.startsWith("--")) vars[prop] = val;
      else props[prop] = val;
    }
  }
  const inline = node.attrs.style ? parseDecls(node.attrs.style) : {};
  for (const [prop, val] of Object.entries(inline)) {
    if (prop.startsWith("--")) vars[prop] = val;
    else props[prop] = val;
  }
  let color = node.parent?.color ?? null;
  if ("color" in props) {
    const raw = props.color;
    if (/^(?:inherit|currentcolor)$/i.test(raw.trim())) color = node.parent?.color ?? null;
    else {
      const parsed = parseColor(raw, vars);
      color = parsed && parsed.a >= 0.99 ? parsed : null;
    }
  }
  let background = node.parent?.background ?? null;
  const bgRaw = "background" in props ? props.background : props["background-color"];
  if (bgRaw !== undefined) {
    if (/^(?:inherit|none)$/i.test(bgRaw.trim())) background = node.parent?.background ?? null;
    else {
      const parsed = parseColor(bgRaw, vars);
      if (!parsed) background = null;
      else if (parsed.a <= 0.01) background = node.parent?.background ?? null;
      else background = parsed.a >= 0.99 ? parsed : null;
    }
  }
  const hidden = Boolean(
    node.parent?.hidden
    || SKIP_TAGS.has(node.tag)
    || "hidden" in node.attrs
    || node.classes.has("sr-only")
    || /^(?:none)$/i.test(props.display || "")
    || /^(?:hidden|collapse)$/i.test(props.visibility || ""),
  );
  return { props, vars, color, background, hidden };
}

function parseLength(value, vars) {
  if (value === undefined) return null;
  const raw = a11yResolveVars(value, vars).trim().toLowerCase();
  const match = /^(-?\d*\.?\d+)(px|rem|em)$/.exec(raw);
  if (!match) return null;
  const number = parseFloat(match[1]);
  if (!(number > 0)) return null;
  return match[2] === "px" ? number : number * 16;
}

function smallDimension(exact, minimum) {
  if (exact !== null && minimum !== null) return Math.max(exact, minimum) < 24;
  const value = exact ?? minimum;
  return value !== null && value < 24;
}

function countContrastAndTap(body, css) {
  const rules = parseRules(css);
  const stack = [{ tag: "#root", attrs: {}, classes: new Set(), id: "", vars: {}, color: null, background: null, hidden: false, ancestors: [] }];
  let lowContrast = 0;
  let smallTapTargets = 0;
  const seen = new WeakSet();
  const tokenRe = /<!--[\s\S]*?-->|<\/?([a-zA-Z][\w:-]*)([^>]*)>|([^<]+)/g;
  let match;
  while ((match = tokenRe.exec(body))) {
    const token = match[0];
    if (token.startsWith("<!--")) continue;
    const tagName = match[1]?.toLowerCase();
    if (!tagName) {
      const text = decodeEntities(token).replace(/\s+/g, " ").trim();
      const node = stack[stack.length - 1];
      if (!text || node.hidden || seen.has(node)) continue;
      if (node.color && node.background && a11yContrastRatio(node.color, node.background) < 4.5) {
        seen.add(node);
        lowContrast += 1;
      }
      continue;
    }
    if (token.startsWith("</")) {
      for (let i = stack.length - 1; i > 0; i -= 1) {
        if (stack[i].tag === tagName) {
          stack.length = i;
          break;
        }
      }
      continue;
    }
    const parent = stack[stack.length - 1];
    const attrs = parseAttributes(token);
    const classes = new Set(String(attrs.class || "").split(/\s+/).filter(Boolean));
    const node = {
      tag: tagName,
      attrs,
      classes,
      id: attrs.id || "",
      rules,
      parent,
      ancestors: stack.slice(1),
    };
    Object.assign(node, edgeStyle(node));
    const interactive = (tagName === "a" && "href" in attrs)
      || tagName === "button"
      || tagName === "select"
      || tagName === "textarea"
      || tagName === "summary"
      || (tagName === "input" && (attrs.type || "text").toLowerCase() !== "hidden");
    if (interactive && !node.hidden) {
      const width = parseLength(node.props.width, node.vars);
      const minWidth = parseLength(node.props["min-width"], node.vars);
      const height = parseLength(node.props.height, node.vars);
      const minHeight = parseLength(node.props["min-height"], node.vars);
      if (smallDimension(width, minWidth) || smallDimension(height, minHeight)) smallTapTargets += 1;
    }
    if (!VOID.has(tagName) && !token.endsWith("/>")) stack.push(node);
  }
  return { lowContrast, smallTapTargets };
}

export function checkAccessibility(html) {
  const source = String(html ?? "");
  const css = [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]).join("\n");
  const body = source
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, " ");
  const visual = countContrastAndTap(body, css);
  return normalizeCounts({
    imagesWithoutAlt: countMissingAlt(body),
    fieldsWithoutLabel: countUnlabelledFields(body),
    controlsWithoutText: countEmptyControls(body),
    lowContrast: visual.lowContrast,
    smallTapTargets: visual.smallTapTargets,
  });
}

/** Counts before and after, plus the difference that was fixed. Never throws. */
export function accessibilityReport(beforeHtml, afterHtml, check = checkAccessibility) {
  try {
    const before = normalizeCounts(check(String(beforeHtml ?? "")));
    const after = normalizeCounts(check(String(afterHtml ?? "")));
    const fixed = {};
    for (const field of FIELDS) fixed[field] = Math.max(0, before[field] - after[field]);
    return { checked: true, before, after, fixed, ...after };
  } catch {
    return null;
  }
}

export { FIELDS as ACCESSIBILITY_FIELDS };
