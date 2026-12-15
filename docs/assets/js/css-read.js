// Uplift — one reader for a page's CSS.
//
// It reads the inline <style> blocks and the same-origin stylesheets the audit
// function sent with the page. Minified CSS is read as text. A rule inside a
// media query is kept with its query, so a phone check never uses a desktop
// value.
//
// What could not be read is listed, with the reason. Nothing is guessed.

/** Split a declaration block into property -> value. */
function parseDecls(body) {
  const decls = {};
  let part = "";
  let depth = 0;
  const take = (piece) => {
    const cut = piece.indexOf(":");
    if (cut < 1) return;
    const prop = piece.slice(0, cut).trim().toLowerCase();
    const value = piece.slice(cut + 1).trim();
    if (prop && value) decls[prop] = value;
  };
  for (const ch of String(body || "")) {
    if (ch === "(") depth += 1;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === ";" && depth === 0) {
      take(part);
      part = "";
    } else {
      part += ch;
    }
  }
  take(part);
  return decls;
}

/**
 * Read CSS text into a flat rule list. Each rule keeps the media query it
 * sits in: "" means it always applies.
 * @returns {{ selector: string, decls: Record<string,string>, body: string, media: string }[]}
 */
export function parseCss(input) {
  const css = String(input || "").replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [];
  let i = 0;
  const n = css.length;

  function skipBlock() {
    let depth = 1;
    while (i < n && depth > 0) {
      const c = css[i++];
      if (c === "{") depth += 1;
      else if (c === "}") depth -= 1;
    }
  }

  function readBlock(media) {
    let prelude = "";
    while (i < n) {
      const ch = css[i];
      if (ch === "{") {
        const sel = prelude.trim();
        prelude = "";
        i += 1;
        if (sel.startsWith("@")) {
          const lower = sel.toLowerCase();
          if (lower.startsWith("@media")) readBlock(sel.slice(6).trim());
          else if (lower.startsWith("@supports") || lower.startsWith("@layer")) readBlock(media);
          else skipBlock();
          continue;
        }
        let body = "";
        let depth = 1;
        while (i < n && depth > 0) {
          const c = css[i++];
          if (c === "{") depth += 1;
          else if (c === "}") {
            depth -= 1;
            if (depth === 0) break;
          }
          body += c;
        }
        if (sel) rules.push({ selector: sel, decls: parseDecls(body), body, media });
      } else if (ch === "}") {
        i += 1;
        return;
      } else {
        prelude += ch;
        i += 1;
      }
    }
  }

  readBlock("");
  return rules;
}

/**
 * True when a media query can apply to a phone screen about 360 to 430 px wide.
 * A desktop-only query (min-width: 600 px or more) is not a phone value.
 */
export function appliesToPhone(media) {
  const m = String(media || "").toLowerCase();
  if (!m) return true;
  if (/\bprint\b/.test(m)) return false;
  const min = /min-width\s*:\s*([\d.]+)\s*(px|em|rem)/.exec(m);
  if (min) {
    const value = Number(min[1]) * (min[2] === "px" ? 1 : 16);
    if (Number.isFinite(value) && value >= 600) return false;
  }
  return true;
}

/** The rules that can apply on a phone: base rules plus phone media queries. */
export function rulesForPhone(rules) {
  return (rules || []).filter((rule) => appliesToPhone(rule.media));
}

/** The text of the same-origin stylesheets the audit function sent. */
export function externalCss(styles) {
  const sheets = Array.isArray(styles?.sheets) ? styles.sheets : [];
  return sheets.map((sheet) => String(sheet?.text || "")).join("\n");
}

/**
 * What could not be read, in plain words for the note under a list.
 * Nothing here means every stylesheet was read.
 */
export function cssNotes(styles) {
  const all = Array.isArray(styles?.skipped) ? styles.skipped : [];
  const skipped = all.slice(0, 3);
  const out = [];
  for (const item of skipped) {
    const name = String(item?.url || "stylesheet");
    if (item.reason === "cross-origin") out.push(`${name} is on another domain, so it was not read.`);
    else if (item.reason === "too-large") out.push(`${name} is over 200 KB, so it was not read.`);
    else if (item.reason === "over-total") out.push(`${name} was left out: the page's styles were over the total limit.`);
    else if (item.reason === "over-count") out.push(`${name} was left out: the page has more than five stylesheets.`);
    else if (item.reason === "not-css") out.push(`${name} is not CSS, so it was not read.`);
    else out.push(`${name} could not be opened, so it was not read.`);
  }
  if (all.length > skipped.length) out.push(`And ${all.length - skipped.length} more stylesheets were not read.`);
  return out.join(" ");
}
