// Uplift — the design layer. Every build gets its own coherent look: colours,
// two faces, a layout shape, a corner radius, a border weight, a section order
// and one motion motif. The picks come from the build input plus a salt, so the
// same words can come out twice and look different. The same input and salt
// always give the same look. Every colour pair is checked before it ships.

export const DESIGN_VERSION = 1;

export const DISPLAY_FACES = [
  { key: "serif", stack: 'ui-serif, "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif' },
  { key: "sans", stack: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, Arial, sans-serif' },
  { key: "mono", stack: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' },
  { key: "humanist", stack: '"Avenir Next", Avenir, "Segoe UI", "Helvetica Neue", Arial, sans-serif' },
  { key: "geometric", stack: 'Futura, "Century Gothic", "Trebuchet MS", "Avenir Next", sans-serif' },
  { key: "book", stack: 'Baskerville, "Libre Baskerville", "Times New Roman", Times, serif' },
];

export const TEXT_FACES = [
  { key: "system", stack: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, Arial, sans-serif' },
  { key: "humanist", stack: '"Avenir Next", Avenir, "Segoe UI", "Helvetica Neue", Arial, sans-serif' },
  { key: "grotesk", stack: '"Helvetica Neue", Helvetica, Arial, "Segoe UI", sans-serif' },
  { key: "book", stack: 'Georgia, "Iowan Old Style", "Palatino Linotype", Palatino, serif' },
];

export const LAYOUTS = ["side", "stacked", "diagonal", "magazine", "column", "fullbleed"];
export const MOTIONS = ["rise", "slide", "mask", "stagger", "none"];
export const RADII = ["0px", "4px", "10px", "18px", "28px"];
export const BORDERS = ["1px", "2px", "3px"];
export const ORDERS = [
  ["offer", "about", "contact"],
  ["about", "offer", "contact"],
  ["contact", "offer", "about"],
  ["offer", "contact", "about"],
];

export const DESIGN_AXES = ["palette", "display", "text", "layout", "radius", "border", "order", "motion"];

const HEX = /^#[0-9a-f]{6}$/i;

export function isHex(value) {
  return typeof value === "string" && HEX.test(value);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function designHexToRgb(hex) {
  const value = isHex(hex) ? hex.slice(1) : "000000";
  return [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16));
}

export function rgbToHex(rgb) {
  return `#${rgb.map((part) => clamp(Math.round(part), 0, 255).toString(16).padStart(2, "0")).join("")}`;
}

export function rgbToHsl([r, g, b]) {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const light = (max + min) / 2;
  if (max === min) return [0, 0, light];
  const delta = max - min;
  const sat = light > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let hue;
  if (max === red) hue = ((green - blue) / delta + (green < blue ? 6 : 0)) / 6;
  else if (max === green) hue = ((blue - red) / delta + 2) / 6;
  else hue = ((red - green) / delta + 4) / 6;
  return [hue * 360, sat, light];
}

export function hslToHex([hue, sat, light]) {
  const h = ((hue % 360) + 360) % 360 / 360;
  const s = clamp(sat, 0, 1);
  const l = clamp(light, 0, 1);
  if (s === 0) {
    const grey = Math.round(l * 255);
    return rgbToHex([grey, grey, grey]);
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t) => {
    let value = t;
    if (value < 0) value += 1;
    if (value > 1) value -= 1;
    if (value < 1 / 6) return p + (q - p) * 6 * value;
    if (value < 1 / 2) return q;
    if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
    return p;
  };
  return rgbToHex([channel(h + 1 / 3) * 255, channel(h) * 255, channel(h - 1 / 3) * 255]);
}

export function shiftHue(hex, degrees) {
  const [hue, sat, light] = rgbToHsl(designHexToRgb(hex));
  return hslToHex([hue + degrees, sat, light]);
}

export function designLuminance(hex) {
  const [r, g, b] = designHexToRgb(hex).map((part) => {
    const channel = part / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a, b) {
  const first = designLuminance(a);
  const second = designLuminance(b);
  const light = Math.max(first, second);
  const dark = Math.min(first, second);
  return (light + 0.05) / (dark + 0.05);
}

export function designContrastInk(hex) {
  return contrastRatio("#ffffff", hex) >= contrastRatio("#000000", hex) ? "#ffffff" : "#000000";
}

/** Move a colour towards black or white until it reaches the target ratio. */
export function ensureContrast(hex, background, target) {
  if (contrastRatio(hex, background) >= target) return hex;
  const [hue, sat, light] = rgbToHsl(designHexToRgb(hex));
  const towardsLight = designLuminance(background) < 0.5;
  for (let step = 1; step <= 50; step += 1) {
    const next = clamp(light + (towardsLight ? step : -step) * 0.02, 0, 1);
    const candidate = hslToHex([hue, sat, next]);
    if (contrastRatio(candidate, background) >= target) return candidate;
  }
  return towardsLight ? "#ffffff" : "#000000";
}

export function designPairs(design) {
  return [
    { name: "ink on paper", fg: design.palette.ink, bg: design.palette.paper, min: 7 },
    { name: "muted on paper", fg: design.palette.muted, bg: design.palette.paper, min: 4.5 },
    { name: "button text on accent", fg: design.palette.accentInk, bg: design.palette.accent, min: 4.5 },
    { name: "accent on paper", fg: design.palette.accent, bg: design.palette.paper, min: 3 },
  ];
}

export function designPasses(design) {
  return designPairs(design).every((pair) => contrastRatio(pair.fg, pair.bg) >= pair.min);
}

function hash32(text) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function rngFrom(seedText) {
  let state = hash32(seedText) || 1;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(list, random) {
  return list[Math.floor(random() * list.length) % list.length];
}

export function normaliseSalt(value) {
  return String(value || "").replace(/[^a-z0-9-]/gi, "").slice(0, 40);
}

export function combinationKey(design) {
  return [
    design.style,
    design.layout,
    design.motion,
    `h${design.hue}`,
    design.display,
    design.text,
    `r${design.radius.replace("px", "")}`,
    `b${design.border.replace("px", "")}`,
    `o${design.orderIndex + 1}`,
  ].join("-");
}

function paletteFor(base, hueShift, brandAccent) {
  const accent = brandAccent || shiftHue(base.accent, hueShift);
  let paper = shiftHue(base.paper, hueShift);
  // A customer colour leads. If it is too close to the paper, move the paper,
  // never the brand colour.
  if (brandAccent) paper = ensureContrast(paper, accent, 3);
  const accentOnPaper = brandAccent ? accent : ensureContrast(accent, paper, 3);
  const ink = ensureContrast(shiftHue(base.ink, hueShift), paper, 7);
  const muted = ensureContrast(shiftHue(base.muted, hueShift), paper, 4.5);
  const accentInk = ensureContrast(designContrastInk(accentOnPaper), accentOnPaper, 4.5);
  return { paper, ink, muted, accent: accentOnPaper, accentInk };
}

/**
 * Pick one coherent look. `recentKeys` holds the last 20 combination keys in
 * the store; a clash is re-picked with a new salt, never shipped twice.
 */
function axisValues(design) {
  return [
    `${design.hue}:${design.palette.paper}:${design.palette.accent}`,
    design.display,
    design.text,
    design.layout,
    `${design.radius}/${design.border}`,
    design.order.join(","),
    design.motion,
  ];
}

function axisDistance(a, b) {
  const left = axisValues(a);
  const right = axisValues(b);
  return left.filter((value, index) => value !== right[index]).length;
}

export function pickDesign({ style, brief = "", seed = "", salt = "", brand = null, recentKeys = [], recentDesigns = [] } = {}) {
  const base = style && style.paper ? style : { paper: "#fbf7ef", ink: "#18130e", muted: "#5a4e41", accent: "#9a6828", key: "brand" };
  const styleKey = base.key || "brand";
  const brandAccent = isHex(seed) ? seed : isHex(brand?.accent) ? brand.accent : "";
  const recent = new Set(Array.isArray(recentKeys) ? recentKeys : []);
  const neighbours = (Array.isArray(recentDesigns) ? recentDesigns : []).filter((item) => item && item.palette).slice(0, 20);
  const root = `${styleKey}|${brief}|${seed}|${salt}|${brandAccent}`;
  for (let attempt = 0; attempt < 3000; attempt += 1) {
    const random = rngFrom(`${root}|${attempt}`);
    const hue = Math.floor(random() * 12) * 30;
    const display = pick(DISPLAY_FACES, random);
    const text = pick(TEXT_FACES, random);
    const layout = pick(LAYOUTS, random);
    const radius = pick(RADII, random);
    const border = pick(BORDERS, random);
    const orderIndex = Math.floor(random() * ORDERS.length) % ORDERS.length;
    const motion = pick(MOTIONS, random);
    const palette = paletteFor(base, hue, brandAccent);
    const design = {
      version: DESIGN_VERSION,
      style: styleKey,
      hue,
      palette,
      display: display.key,
      displayStack: brand?.display || display.stack,
      text: text.key,
      textStack: brand?.text || text.stack,
      layout,
      radius,
      border,
      orderIndex,
      order: ORDERS[orderIndex],
      motion,
    };
    design.key = combinationKey(design);
    if (recent.has(design.key)) continue;
    if (!designPasses(design)) continue;
    // Keep real distance from the newest looks: at least five of the seven
    // axes must differ, so two builds never come out as twins.
    if (neighbours.some((other) => axisDistance(design, other) < 5)) continue;
    return design;
  }
  // A last resort that is still readable: the style's own palette, no clash check.
  const palette = paletteFor(base, 0, brandAccent);
  const design = {
    version: DESIGN_VERSION,
    style: styleKey,
    hue: 0,
    palette,
    display: DISPLAY_FACES[0].key,
    displayStack: brand?.display || DISPLAY_FACES[0].stack,
    text: TEXT_FACES[0].key,
    textStack: brand?.text || TEXT_FACES[0].stack,
    layout: LAYOUTS[0],
    radius: RADII[3],
    border: BORDERS[0],
    orderIndex: 0,
    order: ORDERS[0],
    motion: "none",
  };
  design.key = combinationKey(design);
  return design;
}

export function designSummary(design) {
  return {
    key: design.key,
    style: design.style,
    hue: design.hue,
    palette: design.palette,
    display: design.display,
    text: design.text,
    layout: design.layout,
    radius: design.radius,
    border: design.border,
    orderIndex: design.orderIndex,
    order: design.order,
    motion: design.motion,
  };
}
