// Uplift — the score card. One 1200x630 PNG built from a real check result.
// Four colours, 2-bit pixels: the file stays small without an image library.

import { encodePng2 } from "./png.js";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
export const SQUARE_WIDTH = 1080;
export const SQUARE_HEIGHT = 1080;
export const CARD_VERSION = "2";
export const SHARE_VERSION = "1";
export const CARD_MARGIN = 64;
export const BADGE_WIDTH = 220;
export const BADGE_HEIGHT = 64;
export const BADGE_VERSION = "1";

const INK = [8, 9, 11];
const GOLD = [230, 214, 184];
const MUTED = [182, 188, 194];
const DEEP = [58, 50, 38];
const PALETTE = [INK, GOLD, MUTED, DEEP];

const CARD_WORDS = {
  en: { score: "SCORE", both: "SCORE BEFORE -> AFTER", style: "STYLE", fixed: "FIXED", upgraded: "UPGRADED WITH UPLIFT", checked: "CHECKED WITH UPLIFT", made: "MADE WITH UPLIFT", checkedBy: "CHECKED BY", real: "A REAL SCORE OUT OF 100", none: "NO SCORE ON RECORD", problem: "BIGGEST PROBLEM" },
  de: { score: "NOTE", both: "NOTE VORHER -> NACHHER", style: "STIL", fixed: "BEHOBEN", upgraded: "MIT UPLIFT VERBESSERT", checked: "MIT UPLIFT GEPRUEFT", made: "MIT UPLIFT GEMACHT", checkedBy: "GEPRUEFT VON", real: "EINE ECHTE NOTE VON 100", none: "KEINE NOTE VORHANDEN", problem: "GROESSTES PROBLEM" },
  es: { score: "NOTA", both: "NOTA ANTES -> DESPUES", style: "ESTILO", fixed: "ARREGLADO", upgraded: "MEJORADO CON UPLIFT", checked: "COMPROBADO CON UPLIFT", made: "HECHO CON UPLIFT", checkedBy: "COMPROBADO POR", real: "UNA NOTA REAL SOBRE 100", none: "SIN NOTA REGISTRADA", problem: "MAYOR PROBLEMA" },
  fr: { score: "NOTE", both: "NOTE AVANT -> APRES", style: "STYLE", fixed: "CORRIGE", upgraded: "AMELIORE AVEC UPLIFT", checked: "VERIFIE AVEC UPLIFT", made: "FAIT AVEC UPLIFT", checkedBy: "VERIFIE PAR", real: "UNE VRAIE NOTE SUR 100", none: "AUCUNE NOTE ENREGISTREE", problem: "PLUS GROS PROBLEME" },
  tr: { score: "PUAN", both: "PUAN ONCE -> SONRA", style: "STIL", fixed: "DUZELTILDI", upgraded: "UPLIFT ILE IYILESTIRILDI", checked: "UPLIFT ILE DENETLENDI", made: "UPLIFT ILE YAPILDI", checkedBy: "DENETLEYEN", real: "100 UZERINDEN GERCEK PUAN", none: "KAYITLI PUAN YOK", problem: "EN BUYUK SORUN" },
};

function cardWords(lang) {
  return CARD_WORDS[lang] || CARD_WORDS.en;
}

const CARD_FONT = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  0: ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  1: ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  2: ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  3: ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  4: ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  5: ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
  6: ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  7: ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  8: ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  9: ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "00110", "00110"],
  ",": ["00000", "00000", "00000", "00000", "00110", "00110", "00100"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  ">": ["10000", "01000", "00100", "00010", "00100", "01000", "10000"],
  ":": ["00000", "00110", "00110", "00000", "00110", "00110", "00000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"],
};

export function cardAscii(value) {
  return String(value ?? "")
    .replace(/ä/g, "AE")
    .replace(/ö/g, "OE")
    .replace(/ü/g, "UE")
    .replace(/Ä/g, "AE")
    .replace(/Ö/g, "OE")
    .replace(/Ü/g, "UE")
    .replace(/ß/g, "SS")
    .replace(/[—–]/g, "-")
    .replace(/[“”"]/g, "")
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7e]/g, " ")
    .toUpperCase();
}

function number(value) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(0, Math.min(100, Math.round(parsed)));
}

/** The one source of truth for the card text. Tests use it too. */
export function cardModel(input = {}) {
  const host = String(input.host ?? "").trim().toLowerCase().slice(0, 80);
  const before = number(input.before);
  const after = number(input.after);
  if (before === null && after === null) return null;
  const gain = before !== null && after !== null ? Math.max(0, after - before) : null;
  const fixes = (Array.isArray(input.fixes) ? input.fixes : [])
    .filter((item) => typeof item === "string" && item.trim())
    .slice(0, 2)
    .map((item) => item.trim().replace(/\s+/g, " ").slice(0, 48));
  const lang = ["en", "de", "es", "fr", "tr"].includes(input.lang) ? input.lang : "en";
  return {
    host,
    before,
    after,
    gain,
    lang,
    style: String(input.style ?? "").trim().slice(0, 40),
    fixes,
  };
}

/** "58 -> 91 (+33)", "82", or "90 -> 90 (+0)". */
export function cardScoreLine(model) {
  if (!model) return "";
  if (model.before !== null && model.after !== null) {
    return `${model.before} -> ${model.after} (+${model.gain})`;
  }
  return String(model.after ?? model.before);
}

/** The same line with the real arrow, for HTML meta tags and tests. */
export function cardScoreLabel(model) {
  if (!model) return "";
  if (model.before !== null && model.after !== null) {
    return `${model.before} \u2192 ${model.after} (+${model.gain})`;
  }
  return `${model.after ?? model.before}/100`;
}

export function cardHeading(model) {
  if (!model) return "";
  const word = { en: "Score", de: "Note", es: "Nota", fr: "Note", tr: "Puan" }[model.lang] || "Score";
  if (model.before !== null && model.after !== null) {
    return `${word} ${model.before} \u2192 ${model.after} (+${model.gain})`;
  }
  return `${word} ${model.after ?? model.before}/100`;
}

function textWidth(value, scale) {
  return cardAscii(value).length * 6 * scale;
}

function fit(value, max, scale) {
  const raw = cardAscii(value);
  const room = Math.max(1, Math.floor(max / (6 * scale)));
  return raw.length <= room ? raw : `${raw.slice(0, Math.max(1, room - 3))}...`;
}

function surface(width, height, palette = PALETTE) {
  const pixels = new Uint8Array(width * height);
  return {
    width,
    height,
    set(x, y, slot) {
      if (x < 0 || y < 0 || x >= width || y >= height) return;
      pixels[Math.floor(y) * width + Math.floor(x)] = slot;
    },
    rect(x, y, w, h, slot) {
      for (let yy = Math.floor(y); yy < Math.floor(y + h); yy += 1) {
        for (let xx = Math.floor(x); xx < Math.floor(x + w); xx += 1) this.set(xx, yy, slot);
      }
    },
    frame(x, y, w, h, thickness, slot) {
      this.rect(x, y, w, thickness, slot);
      this.rect(x, y + h - thickness, w, thickness, slot);
      this.rect(x, y, thickness, h, slot);
      this.rect(x + w - thickness, y, thickness, h, slot);
    },
    circle(cx, cy, radius, slot) {
      for (let y = -radius; y <= radius; y += 1) {
        for (let x = -radius; x <= radius; x += 1) {
          if (x * x + y * y <= radius * radius) this.set(cx + x, cy + y, slot);
        }
      }
    },
    text(value, x, y, scale, slot) {
      let cursor = Math.floor(x);
      for (const raw of cardAscii(value)) {
        const glyph = CARD_FONT[raw] || CARD_FONT["?"];
        for (let row = 0; row < 7; row += 1) {
          for (let col = 0; col < 5; col += 1) {
            if (glyph[row][col] !== "1") continue;
            this.rect(cursor + col * scale, y + row * scale, scale, scale, slot);
          }
        }
        cursor += 6 * scale;
      }
      return cursor;
    },
    textRight(value, right, y, scale, slot) {
      this.text(value, right - textWidth(value, scale) + scale, y, scale, slot);
    },
    png() {
      return encodePng2(width, height, (x, y) => pixels[y * width + x], palette);
    },
  };
}

/** The Uplift orb at card size: a gold rim, ink glass and a gold U. */
function drawOrb(view, cx, cy, radius) {
  view.circle(cx, cy, radius, 1);
  view.circle(cx, cy, Math.max(1, radius - 2), 0);
  const scale = Math.max(1, Math.round(radius / 6));
  view.text("U", Math.round(cx - scale * 2.5), Math.round(cy - scale * 3.5), scale, 1);
}

/** The one badge score. Unknown values are null, never a made-up zero. */
export function badgeScore(value) {
  const score = number(value);
  return score === null ? null : score;
}

/** Green, amber or red. The same colours the score uses across the site. */
export function badgeDot(score) {
  const value = badgeScore(score);
  if (value === null) return null;
  if (value >= 80) return "green";
  if (value >= 50) return "amber";
  return "red";
}

const DOT_COLOUR = {
  green: [158, 207, 174],
  amber: [220, 178, 110],
  red: [231, 142, 120],
};

/** 220x64 badge: the score, the words, and one dot from the score. */
export function badgePng(value) {
  const score = badgeScore(value);
  if (score === null) return null;
  const dot = badgeDot(score);
  const palette = [INK, GOLD, MUTED, DOT_COLOUR[dot]];
  const view = surface(BADGE_WIDTH, BADGE_HEIGHT, palette);
  view.rect(0, 0, BADGE_WIDTH, BADGE_HEIGHT, 0);
  view.rect(0, 0, BADGE_WIDTH, 2, 3);
  view.text(String(score), 10, 13, 6, 1);
  view.circle(128, 22, 8, 3);
  view.text("CHECKED BY", 146, 13, 1, 2);
  view.text("UPLIFT", 145, 27, 2, 1);
  return view.png();
}

export function scoreCardPng(model) {
  if (!model) return null;
  const view = surface(CARD_WIDTH, CARD_HEIGHT);
  // Ink glass with a quiet gold light in the top right, dithered to four colours.
  for (let y = 0; y < CARD_HEIGHT; y += 2) {
    for (let x = 0; x < CARD_WIDTH; x += 2) {
      const glow = Math.max(0, 1 - Math.hypot(x - 960, y - 110) / 560);
      if ((glow > 0.5 && (x + y) % 4 === 0) || (glow > 0.28 && (x + y) % 8 === 0) || (glow > 0.1 && (x + y) % 16 === 0)) {
        view.rect(x, y, 2, 2, 3);
      }
    }
  }

  drawOrb(view, CARD_MARGIN + 12, 62, 12);
  view.text("UPLIFT", CARD_MARGIN + 40, 44, 3, 1);
  view.textRight(fit(model.host || "SITE", 520, 3), CARD_WIDTH - CARD_MARGIN, 46, 3, 2);
  view.rect(CARD_MARGIN, 104, CARD_WIDTH - CARD_MARGIN * 2, 2, 3);

  const twoScores = model.before !== null && model.after !== null;
  if (twoScores) {
    const beforeText = String(model.before);
    const afterText = String(model.after);
    view.text(beforeText, CARD_MARGIN, 190, 18, 2);
    const arrowX = CARD_MARGIN + textWidth(beforeText, 18) + 28;
    view.text(">", arrowX, 200, 18, 1);
    const afterX = arrowX + 6 * 18 + 28;
    view.text(afterText, afterX, 156, 26, 1);
    const pill = `+${model.gain}`;
    const pillW = textWidth(pill, 6) + 40;
    const pillX = Math.min(afterX + textWidth(afterText, 26) + 28, CARD_WIDTH - CARD_MARGIN - pillW);
    view.frame(pillX, 172, pillW, 58, 2, 1);
    view.text(pill, pillX + 20, 188, 6, 1);
  } else {
    const single = String(model.after ?? model.before);
    view.text(single, CARD_MARGIN, 150, 30, 1);
    view.text("/100", CARD_MARGIN + textWidth(single, 30) + 18, 246, 6, 2);
  }

  const words = cardWords(model.lang);
  const caption = twoScores ? words.both : words.score;
  view.text(caption, CARD_MARGIN, 428, 3, 2);

  if (model.style) {
    view.text(words.style, CARD_MARGIN, 478, 2, 2);
    view.text(model.style, CARD_MARGIN + 72, 474, 3, 1);
  }

  const fixLine = model.fixes.length
    ? `${words.fixed}  ${model.fixes.join(" + ")}`
    : twoScores
      ? words.upgraded
      : words.checked;
  view.text(fit(fixLine, CARD_WIDTH - CARD_MARGIN * 2, 2), CARD_MARGIN, 528, 2, 2);

  view.rect(CARD_MARGIN, 572, CARD_WIDTH - CARD_MARGIN * 2, 1, 3);
  view.text(words.made, CARD_MARGIN, 592, 2, 2);
  view.textRight("UPLIFT-NRO00C.FREEBUFF.SITE", CARD_WIDTH - CARD_MARGIN, 592, 2, 1);

  return view.png();
}

/** The 1080x1080 square for a post. Same facts, larger type for a phone. */
export function squareCardPng(model) {
  if (!model) return null;
  const view = surface(SQUARE_WIDTH, SQUARE_HEIGHT);
  for (let y = 0; y < SQUARE_HEIGHT; y += 2) {
    for (let x = 0; x < SQUARE_WIDTH; x += 2) {
      const glow = Math.max(0, 1 - Math.hypot(x - 820, y - 180) / 620);
      if ((glow > 0.5 && (x + y) % 4 === 0) || (glow > 0.28 && (x + y) % 8 === 0) || (glow > 0.1 && (x + y) % 16 === 0)) {
        view.rect(x, y, 2, 2, 3);
      }
    }
  }

  drawOrb(view, 84, 82, 14);
  view.text("UPLIFT", 116, 58, 4, 1);
  view.textRight(fit(model.host || "SITE", 560, 3), 1008, 62, 3, 2);
  view.rect(72, 132, 936, 2, 3);

  const twoScores = model.before !== null && model.after !== null;
  if (twoScores) {
    const beforeText = String(model.before);
    const afterText = String(model.after);
    view.text(beforeText, 72, 230, 22, 2);
    const arrowX = 72 + textWidth(beforeText, 22) + 30;
    view.text(">", arrowX, 244, 22, 1);
    const afterX = arrowX + 6 * 22 + 30;
    view.text(afterText, afterX, 190, 32, 1);
    const pill = `+${model.gain}`;
    const pillW = textWidth(pill, 8) + 48;
    const pillX = Math.min(afterX + textWidth(afterText, 32) + 30, 1008 - pillW);
    view.frame(pillX, 214, pillW, 72, 2, 1);
    view.text(pill, pillX + 24, 234, 8, 1);
  } else {
    const single = String(model.after ?? model.before);
    view.text(single, 72, 200, 38, 1);
    view.text("/100", 72 + textWidth(single, 38) + 20, 350, 8, 2);
  }

  const words = cardWords(model.lang);
  const caption = twoScores ? words.both : words.score;
  view.text(caption, 72, 520, 4, 2);

  if (model.style) {
    view.text(words.style, 72, 600, 3, 2);
    view.text(model.style, 184, 594, 4, 1);
  }

  const fixLine = model.fixes.length
    ? `${words.fixed}  ${model.fixes.join(" + ")}`
    : twoScores
      ? words.upgraded
      : words.checked;
  view.text(fit(fixLine, 936, 3), 72, 700, 3, 2);

  view.rect(72, 980, 936, 2, 3);
  view.text(words.made, 72, 1000, 3, 2);
  view.textRight("UPLIFT-NRO00C.FREEBUFF.SITE", 1008, 1000, 2, 1);

  return view.png();
}

export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;

/** Break a line into at most three lines that fit the card. */
function wrap(value, max, scale) {
  const words = cardAscii(value).split(" ").filter(Boolean);
  const room = Math.max(1, Math.floor(max / (6 * scale)));
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > room && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

/** The 1080x1920 story card: the score big, one finding, the address. */
export function storyCardPng(model) {
  if (!model) return null;
  const view = surface(STORY_WIDTH, STORY_HEIGHT);
  for (let y = 0; y < STORY_HEIGHT; y += 2) {
    for (let x = 0; x < STORY_WIDTH; x += 2) {
      const glow = Math.max(0, 1 - Math.hypot(x - 820, y - 260) / 700);
      if ((glow > 0.5 && (x + y) % 4 === 0) || (glow > 0.28 && (x + y) % 8 === 0) || (glow > 0.1 && (x + y) % 16 === 0)) {
        view.rect(x, y, 2, 2, 3);
      }
    }
  }

  const words = cardWords(model.lang);
  drawOrb(view, 84, 150, 16);
  view.text("UPLIFT", 116, 120, 5, 1);
  view.textRight(fit(model.host || "SITE", 560, 3), 1008, 128, 3, 2);
  view.rect(72, 210, 936, 2, 3);

  const twoScores = model.before !== null && model.after !== null;
  const single = String(model.after ?? model.before);
  view.text(twoScores ? words.both : words.score, 72, 300, 4, 2);
  view.text(single, 72, 380, 34, 1);
  view.text("/100", 72 + textWidth(single, 34) + 24, 600, 8, 2);
  if (twoScores) view.text(`${model.before} > ${model.after} (+${model.gain})`, 72, 700, 4, 2);

  view.rect(72, 800, 936, 2, 3);
  view.text(words.problem, 72, 1120, 4, 2);
  const finding = model.fixes[0] || (twoScores ? words.upgraded : words.checked);
  wrap(finding, 936, 6).forEach((line, index) => view.text(line, 72, 1200 + index * 110, 6, 1));

  view.rect(72, 1660, 936, 2, 3);
  view.text(words.made, 72, 1700, 3, 2);
  view.text(fit(model.host || "", 936, 5), 72, 1760, 5, 1);
  view.textRight("UPLIFT-NRO00C.FREEBUFF.SITE", 1008, 1850, 2, 1);

  return view.png();
}

/** A real picture with no score: "Checked by Uplift", never a made-up number. */
export function genericCardPng(shape = "link", lang = "en") {
  const square = shape === "square";
  const story = shape === "story";
  const words = cardWords(lang);
  const width = story ? STORY_WIDTH : square ? SQUARE_WIDTH : CARD_WIDTH;
  const height = story ? STORY_HEIGHT : square ? SQUARE_HEIGHT : CARD_HEIGHT;
  const view = surface(width, height);
  const margin = square ? 72 : CARD_MARGIN;

  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const glow = Math.max(0, 1 - Math.hypot(x - width * 0.72, y - height * 0.18) / (width * 0.55));
      if ((glow > 0.5 && (x + y) % 4 === 0) || (glow > 0.28 && (x + y) % 8 === 0) || (glow > 0.1 && (x + y) % 16 === 0)) {
        view.rect(x, y, 2, 2, 3);
      }
    }
  }

  drawOrb(view, margin + 12, square ? 82 : 62, square ? 14 : 12);
  view.text("UPLIFT", margin + 40, square ? 58 : 44, square ? 4 : 3, 1);
  view.rect(margin, square ? 132 : 104, width - margin * 2, 2, 3);

  if (story) {
    view.text(words.checkedBy, 72, 320, 8, 2);
    view.text("UPLIFT", 72, 420, 20, 1);
    view.text(words.real, 72, 760, 4, 2);
    view.text(words.none, 72, 840, 3, 2);
    view.rect(72, 1660, 936, 2, 3);
    view.text(words.made, 72, 1700, 3, 2);
    view.textRight("UPLIFT-NRO00C.FREEBUFF.SITE", 1008, 1850, 2, 1);
  } else if (square) {
    view.text(words.checkedBy, 72, 300, 8, 2);
    view.text("UPLIFT", 72, 390, 18, 1);
    view.text(words.real, 72, 650, 4, 2);
    view.text(words.none, 72, 730, 3, 2);
    view.rect(72, 980, 936, 2, 3);
    view.text(words.made, 72, 1000, 3, 2);
    view.textRight("UPLIFT-NRO00C.FREEBUFF.SITE", 1008, 1000, 2, 1);
  } else {
    view.text(words.checkedBy, 64, 190, 6, 2);
    view.text("UPLIFT", 64, 250, 14, 1);
    view.text(words.real, 64, 390, 4, 2);
    view.text(words.none, 64, 450, 3, 2);
    view.rect(64, 572, 1072, 1, 3);
    view.text(words.made, 64, 592, 2, 2);
    view.textRight("UPLIFT-NRO00C.FREEBUFF.SITE", 1136, 592, 2, 1);
  }

  return view.png();
}

/** One picture for a share: the score card, or the generic card with no score. */
export function shareCardPng(model, shape = "link", lang = "en") {
  const kind = shape === "square" || shape === "story" ? shape : "link";
  if (!model) return genericCardPng(kind, lang);
  if (kind === "story") return storyCardPng(model);
  return kind === "square" ? squareCardPng(model) : scoreCardPng(model);
}
