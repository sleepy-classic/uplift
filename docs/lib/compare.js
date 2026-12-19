// Uplift — the before/after slider rules. Pure functions: the page and the
// tests use the same clamp, the same pointer maths and the same key step.

export const KEY_STEP = 5;
export const SHIFT_STEP = 10;
export const SCROLL_RANGE = 8;
export function clampSplit(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 50;
  return Math.max(0, Math.min(100, number));
}

/** Where the handle goes for a pointer at clientX inside rect. */
export function splitFromPointer(clientX, rect) {
  if (!rect || !Number.isFinite(rect.width) || rect.width <= 0) return 50;
  const x = Number(clientX);
  if (!Number.isFinite(x)) return 50;
  return clampSplit(((x - rect.left) / rect.width) * 100);
}

/** Arrow keys move by 5, with Shift by 10. Home and End jump to the ends. */
export function nextSplit(current, key, { step = KEY_STEP, shift = false } = {}) {
  const value = clampSplit(current);
  const delta = shift ? step * 2 : step;
  if (key === "ArrowLeft" || key === "ArrowDown") return clampSplit(value - delta);
  if (key === "ArrowRight" || key === "ArrowUp") return clampSplit(value + delta);
  if (key === "Home") return 0;
  if (key === "End") return 100;
  return value;
}

/**
 * A small drift while the frame crosses the viewport: 0 at the edges, 50 in
 * the middle, never more than SCROLL_RANGE away from the middle.
 */
export function scrollSplit(progress) {
  const value = Math.max(0, Math.min(1, Number(progress) || 0));
  return clampSplit(50 + (value - 0.5) * SCROLL_RANGE * 2);
}

/** The real page width inside a compare frame: 390 px phone up to 1280 px desktop. */
export function comparePageWidth(width) {
  const w = Number(width);
  return w > 0 ? Math.max(390, Math.min(1280, Math.round(w))) : 1280;
}

/** split, single with one side, or nothing to show. */
export function compareMode({ before = false, after = false } = {}) {
  if (before && after) return "split";
  if (before) return "single-before";
  if (after) return "single-after";
  return "none";
}
