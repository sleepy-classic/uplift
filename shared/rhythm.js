// Uplift — piece 79: page rhythm.
// Every built site gets two brand surfaces, one accent colour and one shape
// rule before a single line of page HTML is written. The rules are decided
// here, checked for contrast, and then carried as plain data into the build.
import {
  contrastRatio,
  designLuminance,
  designHexToRgb,
  rgbToHsl,
  hslToHex,
  ensureContrast,
  designContrastInk,
} from "./design.js";

export const RHYTHM_VERSION = 1;
export const SHAPE_RULES = ["square", "rounded", "cut"];
export const SHAPE_RADIUSES = [8, 10, 12];
export const SURFACE_MIN_CONTRAST = 4.5;

function rhythmClamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function rhythmHash32(text) {
  let hash = 0x811c9dc5;
  const value = String(text || "");
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function shapeFromBrief(brief) {
  const text = String(brief || "");
  const lower = text.toLowerCase();
  const hash = rhythmHash32(lower);
  let key = "";
  if (/law|legal|kanzlei|rechtsanwalt|anwalt|notar|steuer|tax|account|audit|consult|beratung|finanz|finance|insurance|versicherung|bank|architekt|engineering|immobilien|real estate|recht|anwält/i.test(lower)) {
    key = "square";
  } else if (/gym|fitness|sport|training|physio|health|medizin|arzt|doctor|praxis|clinic|zahnarzt|dental|wellness|yoga|pilates|salon|friseur|barber|massage/i.test(lower)) {
    key = "rounded";
  } else if (/bakery|bäckerei|baeckerei|brot|bread|backwaren|pastry|patisserie|café|cafe|kaffee|coffee|restaurant|food|essen|bistro|handwerk|atelier|werkstatt|craft|florist|blumen|torte|cake/i.test(lower)) {
    key = "cut";
  } else {
    key = SHAPE_RULES[hash % SHAPE_RULES.length];
  }
  if (key === "rounded") {
    const radius = SHAPE_RADIUSES[hash % SHAPE_RADIUSES.length];
    return {
      key: "rounded",
      rule: "radius",
      label: "gently rounded corners",
      radius: `${radius}px`,
      corner: radius,
      cut: "none",
      angle: 0,
    };
  }
  if (key === "cut") {
    const size = 12 + (hash % 3) * 2;
    return {
      key: "cut",
      rule: "cut",
      label: "cut corners",
      radius: "0px",
      corner: 0,
      cut: `polygon(0 0, calc(100% - ${size}px) 0, 100% ${size}px, 100% 100%, 0 100%)`,
      cutSize: size,
      angle: 45,
    };
  }
  return {
    key: "square",
    rule: "square",
    label: "square corners",
    radius: "0px",
    corner: 0,
    cut: "none",
    angle: 0,
  };
}

export function chooseShape(brief) {
  return shapeFromBrief(brief);
}

function colourName(hex) {
  const [hue, sat, light] = rgbToHsl(designHexToRgb(hex));
  if (sat < 0.14) {
    if (light > 0.86) return "cream";
    if (light < 0.16) return "black";
    return "grey";
  }
  if (light > 0.9) return "cream";
  if (light < 0.12) return "black";
  const degrees = ((hue % 360) + 360) % 360;
  if (degrees < 15 || degrees >= 345) return "red";
  if (degrees < 45) return "orange";
  if (degrees < 65) return "gold";
  if (degrees < 90) return "lime";
  if (degrees < 160) return "green";
  if (degrees < 200) return "teal";
  if (degrees < 255) return "blue";
  if (degrees < 290) return "violet";
  if (degrees < 330) return "magenta";
  return "pink";
}

function surfaceFromBackground(background, design, accent, accentInk) {
  const dark = designLuminance(background) < 0.4;
  const baseInk = dark ? design.palette.ink : design.palette.ink;
  const ink = ensureContrast(baseInk, background, 7);
  const muted = ensureContrast(design.palette.muted, background, SURFACE_MIN_CONTRAST);
  if (contrastRatio(ink, background) < 7) return null;
  if (contrastRatio(muted, background) < SURFACE_MIN_CONTRAST) return null;
  if (contrastRatio(accent, background) < SURFACE_MIN_CONTRAST) return null;
  if (contrastRatio(accentInk, accent) < SURFACE_MIN_CONTRAST) return null;
  return {
    background,
    ink,
    muted,
    role: designLuminance(background) < 0.4 ? "dark" : "light",
    inkContrast: contrastRatio(ink, background),
    mutedContrast: contrastRatio(muted, background),
    accentContrast: contrastRatio(accent, background),
  };
}

function tryPair(backgrounds, design, accent, accentInk) {
  const [first, second] = backgrounds.map((bg) => surfaceFromBackground(bg, design, accent, accentInk));
  if (!first || !second) return null;
  if (first.background === second.background) return null;
  return [first, second];
}

function lightTint(hue, sat, light, hueShift = 0, satMul = 1) {
  return hslToHex([hue + hueShift, rhythmClamp(sat * satMul, 0, 0.62), rhythmClamp(light, 0, 1)]);
}

function darkTint(hue, sat, light) {
  return hslToHex([hue, rhythmClamp(sat * 1.35, 0.12, 0.6), rhythmClamp(light, 0, 1)]);
}

function pickSurfaces(design, accent, accentInk) {
  const accentHsl = rgbToHsl(designHexToRgb(accent));
  const paperHsl = rgbToHsl(designHexToRgb(design.palette.paper));
  const hue = accentHsl[1] > 0.12 ? accentHsl[0] : paperHsl[0];
  const sat = rhythmClamp(Math.max(0.14, Math.min(0.46, paperHsl[1] * 0.62)), 0.14, 0.46);
  const brandDark = designLuminance(design.palette.paper) < 0.5;

  const lightA = (light = 0.985, hueShift = 0, satMul = 0.9) => lightTint(hue, sat, light, hueShift, satMul);
  const darkA = (light = 0.12) => darkTint(hue, sat, light);

  const candidates = [];
  if (brandDark) {
    // A dark brand starts dark. Two dark tints of its own brand tint first.
    candidates.push(["two-dark", darkA(0.1), darkA(0.2)]);
    candidates.push(["two-dark", darkA(0.12), darkA(0.24)]);
    candidates.push(["two-dark", darkA(0.06), darkA(0.14)]);
    candidates.push(["light-dark", darkA(0.1), lightA(0.99)]);
    candidates.push(["two-light", lightA(0.985), lightA(0.955, 8, 1.4)]);
    candidates.push(["two-dark", darkA(0.03), darkA(0.08)]);
  } else {
    // A light brand starts light. Light and dark first; if the dark surface
    // fails contrast, fall back to two light tints.
    candidates.push(["light-dark", lightA(0.985), darkA(0.14)]);
    candidates.push(["two-light", lightA(0.99), lightA(0.96, 10, 1.5)]);
    candidates.push(["two-light", lightA(0.99), lightA(0.972, 6, 1.7)]);
    candidates.push(["two-dark", darkA(0.1), darkA(0.2)]);
    candidates.push(["two-dark", darkA(0.06), darkA(0.14)]);
    candidates.push(["two-dark", darkA(0.03), darkA(0.08)]);
  }

  for (const [mode, first, second] of candidates) {
    const pair = tryPair([first, second], design, accent, accentInk);
    if (pair) return { mode, a: pair[0], b: pair[1] };
  }

  // Last resort: find any two different surfaces that pass every pair. A
  // mid-tone accent can fail on both ordinary light and dark tints, so the
  // final candidates move close to white or black with a brand tint.
  for (const light of [0.99, 0.98, 0.97, 0.95, 0.93, 0.9]) {
    for (const hueShift of [0, 12, 24]) {
      const first = lightTint(hue, sat, light, 0, 0.9);
      const second = lightTint(hue, sat, rhythmClamp(light - 0.025, 0.8, 0.98), hueShift, 1.7);
      const pair = tryPair([first, second], design, accent, accentInk);
      if (pair) return { mode: "two-light", a: pair[0], b: pair[1] };
    }
  }
  for (const [firstL, secondL] of [[0.995, 0.985], [0.998, 0.99], [0.999, 0.994]]) {
    const pair = tryPair([
      lightTint(hue, sat, firstL, 0, 0.6),
      lightTint(hue, sat, secondL, 18, 1.6),
    ], design, accent, accentInk);
    if (pair) return { mode: "two-light", a: pair[0], b: pair[1] };
  }
  for (const [firstL, secondL] of [[0.08, 0.16], [0.05, 0.12], [0.03, 0.08], [0.015, 0.045], [0.006, 0.02]]) {
    for (const hueShift of [0, 16]) {
      const pair = tryPair([
        darkTint(hue, sat, firstL),
        darkTint(hue + hueShift, sat, secondL),
      ], design, accent, accentInk);
      if (pair) return { mode: "two-dark", a: pair[0], b: pair[1] };
    }
  }
  // The design palette already passes its own pair checks; keep one surface
  // as the quiet base if a very unusual brand colour leaves no pair.
  const fallbackBg = design.palette.paper;
  const fallback = surfaceFromBackground(fallbackBg, design, accent, accentInk);
  if (fallback) {
    const other = surfaceFromBackground(ensureContrast(fallbackBg, accent, 4.5), design, accent, accentInk) || fallback;
    return { mode: fallback.role === "dark" ? "two-dark" : "two-light", a: fallback, b: other };
  }
  return {
    mode: "two-light",
    a: { background: "#ffffff", ink: "#111111", muted: "#444444", role: "light", inkContrast: 21, mutedContrast: 9.7, accentContrast: contrastRatio(accent, "#ffffff") },
    b: { background: "#f4f1ea", ink: "#111111", muted: "#444444", role: "light", inkContrast: 18, mutedContrast: 8.5, accentContrast: contrastRatio(accent, "#f4f1ea") },
  };
}

function plainSentence(mode, accentName, shape, lang = "en") {
  const surfaceEn = mode === "light-dark"
    ? "A light tint and a dark tint"
    : mode === "two-dark"
      ? "Two dark tints"
      : "Two light tints";
  const surfaceDe = mode === "light-dark"
    ? "Ein heller und ein dunkler Ton"
    : mode === "two-dark"
      ? "Zwei dunkle Töne"
      : "Zwei helle Töne";
  const accentDe = {
    gold: "goldener",
    orange: "oranger",
    red: "roter",
    green: "grüner",
    teal: "türkiser",
    blue: "blauer",
    violet: "violetter",
    magenta: "magentafarbener",
    pink: "rosa",
    lime: "limettengrüner",
    cream: "cremefarbener",
    grey: "grauer",
    black: "schwarzer",
  }[accentName] || "farbiger";
  const shapeDe = shape.key === "square"
    ? "eckige Ecken"
    : shape.key === "cut"
      ? "abgeschnittene Ecken"
      : "leicht gerundete Ecken";
  if (lang === "de") return `${surfaceDe} und ein ${accentDe} Akzent, ${shapeDe}.`;
  return `${surfaceEn} and one ${accentName} accent, ${shape.label}.`;
}

function plainDetail(start, lang = "en") {
  if (lang === "de") {
    return `Startet ${start === "light" ? "hell" : "dunkel"}. Erster und letzter Abschnitt teilen sich diese Fläche. Rechtsseiten bleiben auf einer ruhigen Fläche.`;
  }
  return `Starts ${start}. The first and last sections share it. Legal pages keep one quiet surface.`;
}

export function rhythmFor({ brief = "", design } = {}) {
  if (!design || !design.palette) throw new Error("rhythmFor needs a design with a palette");
  const accent = design.palette.accent;
  const accentInk = ensureContrast(designContrastInk(accent), accent, 4.5);
  const picked = pickSurfaces(design, accent, accentInk);
  const shape = shapeFromBrief(brief);
  const accentName = colourName(accent);
  const start = picked.a.role === "dark" ? "dark" : "light";
  const quiet = picked.a;
  const reportEn = {
    surfaces: picked.mode,
    start,
    accent: accentName,
    shape: shape.key,
    plain: plainSentence(picked.mode, accentName, shape, "en"),
    detail: plainDetail(start, "en"),
  };
  const reportDe = {
    surfaces: picked.mode,
    start,
    accent: accentName,
    shape: shape.key,
    plain: plainSentence(picked.mode, accentName, shape, "de"),
    detail: plainDetail(start, "de"),
  };
  const rhythm = {
    version: RHYTHM_VERSION,
    start,
    surfaces: { a: picked.a, b: picked.b },
    quiet: "a",
    mode: picked.mode,
    accent: { colour: accent, ink: accentInk, name: accentName },
    shape,
    sequence: {
      home: ["a", "b", "a", "b", "a"],
      page: ["a", "b", "a"],
      legal: ["a"],
    },
    plain: reportEn.plain,
    report: {
      surfaces: picked.mode,
      start,
      accent: accentName,
      shape: shape.key,
      plain: reportEn.plain,
      detail: reportEn.detail,
      en: reportEn.plain,
      de: reportDe.plain,
      plainDe: reportDe.plain,
      detailEn: reportEn.detail,
      detailDe: reportDe.detail,
    },
  };
  return rhythm;
}

export function rhythmSummary(rhythm) {
  if (!rhythm) return null;
  return {
    version: rhythm.version,
    start: rhythm.start,
    mode: rhythm.mode,
    surfaces: rhythm.surfaces,
    quiet: rhythm.quiet,
    accent: rhythm.accent,
    shape: rhythm.shape,
    sequence: rhythm.sequence,
    plain: rhythm.report?.plain || "",
    report: rhythm.report,
  };
}

export const chooseRhythm = rhythmFor;
export const decideRhythm = rhythmFor;

export function rhythmPairs(rhythm) {
  const pairs = [];
  for (const key of ["a", "b"]) {
    const surface = rhythm.surfaces[key];
    pairs.push(
      { name: `ink on surface ${key}`, fg: surface.ink, bg: surface.background, min: 7 },
      { name: `muted on surface ${key}`, fg: surface.muted, bg: surface.background, min: 4.5 },
      { name: `accent on surface ${key}`, fg: rhythm.accent.colour, bg: surface.background, min: 4.5 },
    );
  }
  pairs.push({ name: "button text on accent", fg: rhythm.accent.ink, bg: rhythm.accent.colour, min: 4.5 });
  return pairs;
}

export function rhythmPasses(rhythm) {
  return rhythmPairs(rhythm).every((pair) => contrastRatio(pair.fg, pair.bg) >= pair.min);
}
