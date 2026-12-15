// Uplift — the order of what costs a real visitor most.
//
// A visitor who cannot read the text is stopped before anything else. A finger
// that misses a link is stopped next. A page that breaks on a phone comes after
// that. Missing alt text costs a screen reader user the picture, and a missing
// label costs them one field. Everything else comes last.
//
// This changes the order and the words only. The checks themselves are the same.

const ORDER = ["contrast", "smallText", "tap", "viewport", "inputs", "header", "images", "html", "alt", "label"];

/** Lower is worse. A check we do not know sits at the end. */
export function rankOf(id) {
  const at = ORDER.indexOf(String(id || ""));
  return at === -1 ? ORDER.length : at;
}

/**
 * The worst finding in a list.
 * @param {{ id: string, text: string }[]} list
 * @returns {{ id: string, text: string } | null}
 */
export function biggest(list) {
  let best = null;
  for (const item of Array.isArray(list) ? list : []) {
    if (!item || !item.text) continue;
    if (!best || rankOf(item.id) < rankOf(best.id)) best = item;
  }
  return best;
}

export const RANK_ORDER = ORDER;
