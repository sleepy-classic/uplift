// Uplift — glass panels that carry sentences must keep a tint of 50% or more.
// The test reads the alpha values from the CSS (and from generated customer
// CSS). It does not judge colours by eye.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { buildUpgradeReport } from "../shared/upgrade.js";
import { lifeCss } from "../shared/life.js";
import { offlineHtml } from "../shared/publish.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

// Panel selectors that carry body text. Nav, chips, buttons, toolbars and
// decorative frames (for example .speed-chip, .ai-chip, .compare__frame,
// .result-toolbar, .site-search) stay clear glass and are not in this list.
const PANEL_CLASSES = [
  "hero__panel", "price-card", "design-card", "who-card", "plan", "plan--keep",
  "faq", "faq-list", "community", "demo-card", "step__hit", "install-line",
  "live-numbers", "waitlist", "plan-card", "plan-card--featured", "keep-strip", "code-line",
  "compare-scroll", "account-plan", "account-auth", "account-auth__intro",
  "account-empty", "account-free", "account-discord", "account-noscript",
  "account-profile", "referral-card", "referral-link", "settings-card",
  "builder", "result-panel", "change-panel", "build-noscript",
  "keep-card", "keep-address", "mine-row", "mine-empty", "mine-note",
  "invite-pass", "invite-picture", "numbers-grid", "numbers-site", "status-row",
  "for-line", "search-empty", "search-state", "reset-card", "ready-card",
  "upgrade-summary", "offer", "offer-card", "offer-link", "quality", "features",
  "fill", "identity", "keep-original", "clean-state", "plan-line",
  "research-report", "upgrade-progress", "upgrade-error", "finding", "share-row",
  "badge-box", "support__panel", "support__msg-body", "support__human-form",
  "support__empty", "ai-empty", "ai-msg__body", "ai-noscript__card",
  "bot-invite", "bot-command", "bot-number", "bot-step", "bot-empty",
  "owner-gate", "owner-noscript", "owner-kpi",
  "owner-room-chart", "owner-recent", "owner-waitbox", "owner-actions",
  "owner-empty", "owner-settings", "owner-dialog", "owner-site", "owner-link",
  "owner-free__row", "wall-hero", "wall-end__panel", "wall-state", "wall-card",
  "best-hero__panel", "best-stats-panel", "best-end__panel", "best-item",
  "best-empty", "publish-card", "publish-line", "publish-slug", "plan-dialog",
  "signin-card", "keep-dialog",
];

// Some selectors have no background of their own and inherit the .glass rule.
// These no longer count as free-standing glass panels once the page places a
// solid surface behind them (or when CSS removes the glass on that page).
const ALLOW_NO_GLASS = new Set(["owner-dialog", "signin-card", "keep-dialog", "plan-dialog"]);

const panelRegex = (name) => new RegExp(`\\.${name.replace(/[-]/g, "\\-")}(?![a-zA-Z0-9_-])`);

function parseVariables(css, into = {}) {
  for (const match of css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;{}]+);/gi)) {
    const key = match[1].toLowerCase();
    if (!(key in into)) into[key] = match[2].trim();
  }
  return into;
}

function resolveVars(value, vars, depth = 0) {
  if (depth > 8) return value;
  return value.replace(/var\(\s*(--[a-z0-9-]+)\s*(?:,\s*([^)]+))?\)/gi, (_, name, fallback) => {
    const found = vars[name.toLowerCase()];
    const next = found !== undefined ? found : fallback || "";
    return resolveVars(next, vars, depth + 1);
  });
}

function alphaOfColorToken(token) {
  const value = token.trim();
  const rgba = value.match(/rgba?\(([^)]+)\)/i);
  if (rgba) {
    const parts = rgba[1].split(/[,\s/]+/).filter(Boolean);
    if (parts.length >= 4) return Math.max(0, Math.min(1, Number(parts[3])));
    return 1;
  }
  const hex = value.match(/#([0-9a-f]{3,8})\b/i);
  if (hex) {
    const raw = hex[1];
    if (raw.length === 4) return parseInt(raw[3] + raw[3], 16) / 255;
    if (raw.length === 8) return parseInt(raw.slice(6, 8), 16) / 255;
    return 1;
  }
  return 0;
}

// Largest alpha layer painted by a background value after resolving variables.
function backgroundTint(value, vars) {
  const expanded = resolveVars(value, vars);
  const alphas = [];
  let rest = expanded;

  // color-mix(in srgb, <colour> N%, transparent) -> N% of the colour's alpha.
  rest = rest.replace(/color-mix\(\s*in srgb\s*,\s*(.+?)\s+([\d.]+)%\s*,\s*(?:transparent|#0000|#00000000)\s*\)/gi, (_, color, pct) => {
    const inner = alphaOfColorToken(color);
    alphas.push((Number(pct) / 100) * (inner || 1));
    return " ";
  });

  for (const match of rest.matchAll(/rgba?\(([^)]+)\)/gi)) {
    const parts = match[1].split(/[,\s/]+/).filter(Boolean);
    if (parts.length >= 4) {
      const alpha = Number(parts[3]);
      if (Number.isFinite(alpha)) alphas.push(alpha);
    } else {
      alphas.push(1);
    }
  }
  // Any remaining solid hex colour is opaque (gradient stops, solid cards).
  for (const match of rest.matchAll(/#([0-9a-f]{3,8})\b/gi)) {
    const raw = match[1];
    if (raw.length === 4) alphas.push(parseInt(raw[3] + raw[3], 16) / 255);
    else if (raw.length === 8) alphas.push(parseInt(raw.slice(6, 8), 16) / 255);
    else alphas.push(1);
  }
  return alphas.length ? Math.max(...alphas) : 0;
}

function rules(css) {
  const list = [];
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = match[1].replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim();
    if (!selector || selector.startsWith("@")) continue;
    list.push({ selector, body: match[2] });
  }
  return list;
}

function backgroundDeclarations(body) {
  const out = [];
  for (const match of body.matchAll(/(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/gi)) {
    out.push(match[1].trim());
  }
  return out;
}

test("every site glass panel with text has a tint of at least 50%", async () => {
  const cssFiles = [
    "account.css", "ai.css", "assistant.css", "best.css", "bot.css", "build.css",
    "for.css", "invite.css", "keep.css", "mine.css", "numbers.css", "owner.css",
    "pricing.css", "publish.css", "reset.css", "result.css", "search.css",
    "stage.css", "status.css", "tour.css", "uplift.css", "wall.css",
  ];
  const sources = {};
  for (const name of cssFiles) {
    sources[name] = await readFile(path.join(root, "docs/assets/css", name), "utf8");
  }

  // All --panel-tint declarations (dark and light) must pass 50%.
  for (const [name, css] of Object.entries(sources)) {
    for (const match of css.matchAll(/--panel-tint\s*:\s*([^;{}]+);/gi)) {
      const alpha = alphaOfColorToken(resolveVars(match[1], parseVariables(css)));
      assert.ok(alpha >= 0.5, `${name}: --panel-tint ${match[1].trim()} has alpha ${alpha}`);
    }
  }

  const vars = parseVariables(sources["uplift.css"]);
  // The shared .glass panel surface must carry the tint.
  const glassRule = rules(sources["uplift.css"]).find((rule) => rule.selector === ".glass");
  assert.ok(glassRule, "uplift.css has a .glass rule");
  const glassBackground = backgroundDeclarations(glassRule.body)[0] || "";
  assert.ok(backgroundTint(glassBackground, vars) >= 0.5, `.glass background tint is under 50%: ${glassBackground}`);

  const failures = [];
  for (const [name, css] of Object.entries(sources)) {
    const fileVars = parseVariables(css, { ...vars });
    for (const rule of rules(css)) {
      if (rule.selector.includes("::")) continue;
      const matched = PANEL_CLASSES.filter((cls) => panelRegex(cls).test(rule.selector));
      if (!matched.length) continue;
      const declarations = backgroundDeclarations(rule.body);
      for (const value of declarations) {
        const clean = resolveVars(value, fileVars).trim().toLowerCase();
        if (!clean || clean === "none" || clean === "transparent" || clean === "initial" || clean === "unset") continue;
        const tint = backgroundTint(value, fileVars);
        if (tint < 0.5 && !(ALLOW_NO_GLASS.has(matched[0]) && tint === 0)) {
          failures.push(`${name} ${rule.selector}: ${value.replace(/\s+/g, " ")} (max alpha ${tint.toFixed(3)})`);
        }
      }
    }
  }
  assert.deepEqual(failures, [], `glass panels with a tint under 50%:\n${failures.join("\n")}`);
});

test("generated customer pages use a 50%+ panel tint in every style and glass rule", async () => {
  const source = `<!doctype html><html lang="en"><head><title>Test shop</title></head><body><h1>Test shop</h1><p>We bake fresh bread in Leipzig every morning.</p><a href="https://example.org/">More</a></body></html>`;
  const report = buildUpgradeReport({ html: source, url: "https://example.org/" });
  const css = report.html.match(/<style>([\s\S]*?)<\/style>/)?.[1] || "";
  assert.ok(css.includes("--p:"), "generated CSS defines the panel surface --p");

  const cssRules = rules(css);
  const rootVars = parseVariables(css);
  assert.ok(backgroundTint("var(--p)", rootVars) >= 0.5, "brand panel tint is under 50%");
  const styleBlocks = cssRules.filter((rule) => /^html\[data-style=/.test(rule.selector));
  assert.ok(styleBlocks.length >= 12, `expected 12 style blocks, got ${styleBlocks.length}`);
  for (const block of styleBlocks) {
    const styleVars = { ...rootVars, ...parseVariables(block.body) };
    const tint = backgroundTint("var(--p)", styleVars);
    assert.ok(tint >= 0.5, `${block.selector} panel tint is ${tint}`);
  }

  for (const selector of [".glass", ".gallery figure", ".faq details"]) {
    const rule = cssRules.find((item) => item.selector === selector && backgroundDeclarations(item.body).length);
    assert.ok(rule, `generated CSS has ${selector}`);
    const bg = backgroundDeclarations(rule.body)[0] || "";
    assert.match(bg, /var\(--p\)/, `${selector} uses the panel surface`);
    assert.ok(backgroundTint(bg, rootVars) >= 0.5, `${selector} tint is under 50%: ${bg}`);
  }

  const previewDemo = await read("docs/assets/js/preview-demo.js");
  assert.match(previewDemo, /--ud-panel:var\(--panel-tint,rgba\(7,8,10,\.8\)\)/);
  for (const cls of ["uplift-demo__hero", "uplift-demo__about", "uplift-demo__card", "uplift-demo__fact", "uplift-demo__note"]) {
    const line = previewDemo.split("\n").find((item) => item.startsWith(`.${cls}{`)) || "";
    assert.match(line, /var\(--ud-panel\)/, `${cls} uses the panel tint`);
  }
});

test("life layer and offline page carry the same readable panel tint", async () => {
  const darkCss = lifeCss({ bg: "#101418", ink: "#e8eef5", accent: "#e6d6b8", link: "#e6d6b8", dark: true });
  const lightCss = lifeCss({ bg: "#f6f4ef", ink: "#1b1b1f", accent: "#b4532a", link: "#b4532a", dark: false });
  for (const [name, css] of [["dark", darkCss], ["light", lightCss]]) {
    const match = css.match(/background-color:\s*([^;]+)/);
    assert.ok(match, `${name} life CSS has a glass background`);
    const alpha = alphaOfColorToken(match[1]);
    assert.ok(alpha >= 0.5, `${name} life glass alpha ${alpha} is under 50%`);
  }

  const offline = offlineHtml("This site is offline", "Come back later.");
  assert.doesNotMatch(offline, /rgba\(255,\s*255,\s*255,\s*\.055\)/);
  const bg = offline.match(/main\{[^}]*background:([^;]+)/i)?.[1] || "";
  assert.ok(alphaOfColorToken(bg) >= 0.5, `offline panel tint ${bg} is under 50%`);

  const staticOffline = await read("docs/offline.html");
  const offlineVar = staticOffline.match(/--glass:\s*([^;]+)/)?.[1] || "";
  assert.ok(alphaOfColorToken(offlineVar) >= 0.5, `static offline card tint ${offlineVar} is under 50%`);
});

test("function-side copies carry the new tint", async () => {
  const upgrade = await read("supabase/functions/upl-upgrade/index.ts");
  assert.match(upgrade, /--p:linear-gradient\(var\(--glass\),color-mix\(in srgb,var\(--glass\) 55%,transparent\)\),color-mix\(in srgb,var\(--bg\) 80%,#0000\)/);
  assert.match(upgrade, /\.glass\{background:var\(--p\)/);
  assert.match(upgrade, /\.replace\(\/transparent\/g, "#0000"\)/);
  assert.match(upgrade, /const glass = dark \? rgba\(identity\?\.bg \|\| "#0d1117", 0\.8\)/);

  const publish = await read("supabase/functions/upl-publish/index.ts");
  assert.match(publish, /main\{[^}]*background:rgba\(7,8,10,\.8\)/);
  assert.doesNotMatch(publish, /main\{[^}]*background:rgba\(255,255,255,\.055\)/);
});

test("white text on a tinted panel passes over the brightest star frame", async () => {
  const css = await read("docs/assets/css/uplift.css");
  const vars = parseVariables(css);
  const tint = vars["--panel-tint"];
  const alpha = alphaOfColorToken(tint);
  const rgb = tint.match(/rgba?\(([^)]+)\)/)?.[1].split(",").map((part) => Number(part.trim()));
  assert.ok(rgb && rgb.length >= 3, "panel tint is a colour");
  const ink = rgb.slice(0, 3);

  const toRgb = (hex) => {
    const raw = hex.replace("#", "");
    const n = parseInt(raw.length === 3 ? raw.replace(/./g, "$&$&") : raw, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const blend = (front, a, back) => front.map((value, index) => a * value + (1 - a) * back[index]);
  const lum = (c) => {
    const channel = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2]);
  };
  const contrast = (a, b) => {
    const la = lum(a);
    const lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };

  const stars = await read("docs/assets/js/stars.js");
  const warm = (stars.match(/const WARM = "([^"]+)"/)?.[1] || "").split(",").map(Number);
  assert.equal(warm.length, 3, "stars.js names the warm star colour");
  const text = toRgb(vars["--text"]);
  const bg = toRgb(vars["--bg"]);

  // Brightest frame: a warm star core behind the panel, plus the existing
  // white highlight and gold glow layers at their strongest values.
  let panel = blend(ink, alpha, warm);
  panel = blend([255, 255, 255], 0.11, panel);
  panel = blend([230, 214, 184], 0.07, panel);
  const warmRatio = contrast(text, panel);

  // Absolute worst case: the star field would have to reach pure white first.
  let worst = blend(ink, alpha, [255, 255, 255]);
  worst = blend([255, 255, 255], 0.11, worst);
  worst = blend([230, 214, 184], 0.07, worst);
  const worstRatio = contrast(text, worst);
  assert.ok(warmRatio >= 4.5, `white text on warm star frame is ${warmRatio.toFixed(2)}:1`);
  assert.ok(worstRatio >= 4.5, `white text on pure-white frame is ${worstRatio.toFixed(2)}:1`);
});
