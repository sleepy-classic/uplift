// Uplift — tiny PNG writer, QR card and share card.
// No native image library runs in the edge function, so the pixels are drawn
// here and packed as a real RGB PNG. Every image is small, deterministic and
// free of outside requests.

import { qrcode } from "./qr.js";

const FONT = {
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
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  ":": ["00000", "00110", "00110", "00000", "00110", "00110", "00000"],
  "'": ["00100", "00100", "00000", "00000", "00000", "00000", "00000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "×": ["00000", "10001", "01010", "00100", "01010", "10001", "00000"],
};

function ascii(value) {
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

function adler32(bytes) {
  let a = 1;
  let b = 0;
  for (const byte of bytes) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function pngCrc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function be32(value) {
  return Uint8Array.of((value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255);
}

function chunk(type, data) {
  const name = new TextEncoder().encode(type);
  const body = new Uint8Array(name.length + data.length);
  body.set(name);
  body.set(data, name.length);
  const out = new Uint8Array(12 + data.length);
  out.set(be32(data.length), 0);
  out.set(name, 4);
  out.set(data, 8);
  out.set(be32(pngCrc32(body)), 8 + data.length);
  return out;
}

function zlibStore(raw) {
  const blocks = [];
  for (let at = 0; at < raw.length; at += 65535) {
    const end = Math.min(raw.length, at + 65535);
    const length = end - at;
    const final = end === raw.length ? 1 : 0;
    const head = Uint8Array.of(final, length & 255, (length >>> 8) & 255, (~length) & 255, ((~length) >>> 8) & 255);
    const block = new Uint8Array(5 + length);
    block.set(head);
    block.set(raw.subarray(at, end), 5);
    blocks.push(block);
  }
  const out = new Uint8Array(2 + blocks.reduce((sum, block) => sum + block.length, 0) + 4);
  out[0] = 0x78;
  out[1] = 0x01;
  let at = 2;
  for (const block of blocks) {
    out.set(block, at);
    at += block.length;
  }
  out.set(be32(adler32(raw)), at);
  return out;
}

export function encodePng(width, height, pixel) {
  const stride = width + 1;
  const raw = new Uint8Array(stride * height);
  const colours = [];
  const lookup = new Map();
  const index = new Uint8Array(width * height);
  let overflow = false;
  for (let y = 0; y < height; y += 1) {
    raw[y * stride] = 0;
    for (let x = 0; x < width; x += 1) {
      const colour = pixel(x, y);
      const key = (colour[0] << 16) | (colour[1] << 8) | colour[2];
      let slot = lookup.get(key);
      if (slot === undefined) {
        if (colours.length >= 256) {
          overflow = true;
          slot = 0;
        } else {
          slot = colours.length;
          lookup.set(key, slot);
          colours.push(colour);
        }
      }
      index[y * width + x] = slot;
    }
  }
  if (!overflow) {
    for (let y = 0; y < height; y += 1) raw.set(index.subarray(y * width, (y + 1) * width), y * stride + 1);
    const palette = new Uint8Array(colours.length * 3);
    colours.forEach((colour, slot) => palette.set(colour, slot * 3));
    const ihdr = new Uint8Array(13);
    ihdr.set(be32(width), 0);
    ihdr.set(be32(height), 4);
    ihdr[8] = 8;
    ihdr[9] = 3;
    const idat = zlibStore(raw);
    const signature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
    const chunks = [chunk("IHDR", ihdr), chunk("PLTE", palette), chunk("IDAT", idat), chunk("IEND", new Uint8Array())];
    const out = new Uint8Array(signature.length + chunks.reduce((sum, part) => sum + part.length, 0));
    out.set(signature);
    let at = signature.length;
    for (const part of chunks) {
      out.set(part, at);
      at += part.length;
    }
    return out;
  }
  // More than 256 colours: write a true-colour PNG instead.
  const trueStride = width * 3 + 1;
  const trueRaw = new Uint8Array(trueStride * height);
  for (let y = 0; y < height; y += 1) {
    trueRaw[y * trueStride] = 0;
    for (let x = 0; x < width; x += 1) {
      const colour = pixel(x, y);
      const at = y * trueStride + 1 + x * 3;
      trueRaw[at] = colour[0];
      trueRaw[at + 1] = colour[1];
      trueRaw[at + 2] = colour[2];
    }
  }
  const ihdr = new Uint8Array(13);
  ihdr.set(be32(width), 0);
  ihdr.set(be32(height), 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const idat = zlibStore(trueRaw);
  const signature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
  const chunks = [chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", new Uint8Array())];
  const out = new Uint8Array(signature.length + chunks.reduce((sum, part) => sum + part.length, 0));
  out.set(signature);
  let at = signature.length;
  for (const part of chunks) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

export function base64(bytes) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    out += alphabet[(n >>> 18) & 63] + alphabet[(n >>> 12) & 63];
    out += i + 1 < bytes.length ? alphabet[(n >>> 6) & 63] : "=";
    out += i + 2 < bytes.length ? alphabet[n & 63] : "=";
  }
  return out;
}

export function dataUrl(bytes) {
  return `data:image/png;base64,${base64(bytes)}`;
}

function hex(value) {
  const text = String(value || "").replace(/^#/, "");
  return /^[0-9a-f]{6}$/i.test(text)
    ? [parseInt(text.slice(0, 2), 16), parseInt(text.slice(2, 4), 16), parseInt(text.slice(4, 6), 16)]
    : [8, 9, 11];
}

function canvas(width, height, background) {
  const pixels = new Uint8Array(width * height * 3);
  const bg = hex(background);
  for (let i = 0; i < width * height; i += 1) pixels.set(bg, i * 3);
  return {
    width,
    height,
    pixels,
    set(x, y, colour) {
      if (x < 0 || y < 0 || x >= width || y >= height) return;
      pixels.set(colour, (Math.floor(y) * width + Math.floor(x)) * 3);
    },
    rect(x, y, w, h, colour) {
      const c = hex(colour);
      for (let yy = Math.floor(y); yy < Math.floor(y + h); yy += 1) {
        for (let xx = Math.floor(x); xx < Math.floor(x + w); xx += 1) this.set(xx, yy, c);
      }
    },
    circle(cx, cy, radius, colour) {
      const c = hex(colour);
      for (let y = -radius; y <= radius; y += 1) {
        for (let x = -radius; x <= radius; x += 1) {
          if (x * x + y * y <= radius * radius) this.set(cx + x, cy + y, c);
        }
      }
    },
    text(value, x, y, scale, colour) {
      const c = hex(colour);
      let cursor = Math.floor(x);
      for (const raw of ascii(value)) {
        const glyph = FONT[raw] || FONT["?"];
        for (let row = 0; row < 7; row += 1) {
          for (let col = 0; col < 5; col += 1) {
            if (glyph[row][col] !== "1") continue;
            this.rect(cursor + col * scale, y + row * scale, scale, scale, colour);
          }
        }
        cursor += 6 * scale;
      }
      return cursor;
    },
    png() {
      return encodePng(width, height, (x, y) => {
        const at = (y * width + x) * 3;
        return [pixels[at], pixels[at + 1], pixels[at + 2]];
      });
    },
  };
}

// Four-colour, 2-bit PNG. One byte holds four pixels, so a 1200x630 card
// stays far below 400 KB even with the simple store-only zlib writer.
export function encodePng2(width, height, pixel, palette) {
  const rowBytes = Math.ceil(width / 4);
  const stride = rowBytes + 1;
  const raw = new Uint8Array(stride * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * stride] = 0;
    for (let x = 0; x < width; x += 1) {
      const slot = pixel(x, y) & 3;
      raw[y * stride + 1 + (x >> 2)] |= slot << (6 - ((x & 3) << 1));
    }
  }
  const ihdr = new Uint8Array(13);
  ihdr.set(be32(width), 0);
  ihdr.set(be32(height), 4);
  ihdr[8] = 2;
  ihdr[9] = 3;
  const table = new Uint8Array(12);
  (palette || []).slice(0, 4).forEach((colour, slot) => table.set(colour, slot * 3));
  const idat = zlibStore(raw);
  const signature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
  const chunks = [chunk("IHDR", ihdr), chunk("PLTE", table), chunk("IDAT", idat), chunk("IEND", new Uint8Array())];
  const out = new Uint8Array(signature.length + chunks.reduce((sum, part) => sum + part.length, 0));
  out.set(signature);
  let at = signature.length;
  for (const part of chunks) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

function qrModules(value) {
  const qr = qrcode(0, "M");
  qr.addData(String(value));
  qr.make();
  return { count: qr.getModuleCount(), dark: (row, col) => qr.isDark(row, col) };
}

export function qrPng(value, size = 512) {
  const qr = qrModules(value);
  const quiet = 4;
  const modules = qr.count + quiet * 2;
  const scale = Math.max(1, Math.floor(size / modules));
  const actual = scale * modules;
  const pad = Math.floor((size - actual) / 2);
  const view = canvas(size, size, "#ffffff");
  for (let row = 0; row < qr.count; row += 1) {
    for (let col = 0; col < qr.count; col += 1) {
      if (!qr.dark(row, col)) continue;
      view.rect(pad + (col + quiet) * scale, pad + (row + quiet) * scale, scale, scale, "#08090b");
    }
  }
  return view.png();
}

export function siteShareCardPng({ title = "Uplift site", host = "uplift", url = "" } = {}) {
  const width = 1200;
  const height = 630;
  const view = canvas(width, height, "#08090b");
  const gold = "#e6d6b8";
  const muted = "#b6bcc2";
  // A quiet gold wash, drawn in broad bands so it stays small.
  for (let y = 0; y < height; y += 1) {
    const glow = Math.max(0, 1 - y / height);
    for (let x = 0; x < width; x += 8) {
      const near = Math.max(0, 1 - Math.hypot(x - 980, y - 110) / 620);
      const amount = Math.round((glow * 10 + near * 18));
      view.rect(x, y, 8, 1, `#${[8 + amount, 9 + amount, 11 + Math.round(amount * 0.8)].map((n) => Math.min(255, n).toString(16).padStart(2, "0")).join("")}`);
    }
  }
  orbMark(view, 76, 74, 15, gold);
  view.text("UPLIFT", 104, 57, 4, gold);

  const words = ascii(title).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > 20 && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, 3);
  if (lines.length > 3) shown[2] = `${shown[2].slice(0, 17)}…`;
  const longest = Math.max(1, ...shown.map((text) => text.length));
  const scale = Math.max(6, Math.min(11, Math.floor((width - 128) / (longest * 6))));
  shown.forEach((text, index) => view.text(text.slice(0, 24), 64, 150 + index * (scale * 8.6), scale, gold));

  view.text("MADE WITH UPLIFT", 64, 500, 3, muted);
  const [domain, slug] = String(host).split("/s/");
  view.text(domain.slice(0, 46), 64, 540, 3, gold);
  if (slug) view.text(`/s/${slug}`.slice(0, 46), 64, 568, 3, gold);

  const qr = qrModules(url || host);
  const quiet = 4;
  const modules = qr.count + quiet * 2;
  const scaleQr = Math.max(1, Math.floor(236 / modules));
  const actual = scaleQr * modules;
  const left = 1200 - 48 - actual;
  const top = 630 - 48 - actual;
  view.rect(left - 16, top - 16, actual + 32, actual + 32, "#f7f4ee");
  for (let row = 0; row < qr.count; row += 1) {
    for (let col = 0; col < qr.count; col += 1) {
      if (!qr.dark(row, col)) continue;
      view.rect(left + (col + quiet) * scaleQr, top + (row + quiet) * scaleQr, scaleQr, scaleQr, "#08090b");
    }
  }
  return view.png();
}

/** The Uplift orb at mark size: a bright rim, dark glass and a gold U. */
function orbMark(view, cx, cy, radius, gold) {
  view.circle(cx, cy, radius, gold);
  view.circle(cx, cy, Math.max(1, radius - 2), "#08090b");
  const unit = Math.max(1, Math.round(radius / 6));
  view.text("U", Math.round(cx - unit * 2.5), Math.round(cy - unit * 3.5), unit, gold);
}

export function iconPng(size = 512) {
  const view = canvas(size, size, "#08090b");
  orbMark(view, size / 2, size / 2, Math.round(size * 0.38), "#c9a75e");
  return view.png();
}
