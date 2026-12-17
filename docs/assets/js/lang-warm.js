// Uplift — warm language packs, home copy and heading fonts before a pick.
// Loaded only after the page's first script has run, never in the first bundle.
const PREFETCHED = new Set();
const WARMED = new Set();
const LANGS = ["en", "de", "es", "fr", "tr"];
let watched = false;

function preload(href, rel, low) {
  if (PREFETCHED.has(href)) return;
  PREFETCHED.add(href);
  const link = document.createElement("link");
  link.rel = rel;
  link.href = href;
  if (low) link.fetchPriority = "low";
  document.head.append(link);
}

function warm(next) {
  if (WARMED.has(next)) return;
  WARMED.add(next);
  globalThis.__upliftWarm?.(next);
  const face = `Fraunces ${next.toUpperCase()}`;
  document.fonts?.load?.(`600 16px "${face}"`)?.catch?.(() => {});
}

export function prefetch(lang, low = false) {
  if (typeof document === "undefined" || !document.head) return;
  const current = document.documentElement.lang || "en";
  const home = document.documentElement.hasAttribute("data-home-copy");
  for (const next of lang ? [String(lang || "").slice(0, 2)] : LANGS) {
    if (!LANGS.includes(next) || next === current) continue;
    if (next !== "en") preload(`/assets/js/i18n-${next}.js`, "modulepreload", low);
    if (home) preload(`/assets/js/i18n-${next}-home.js`, "modulepreload", low);
    if (next !== "en" && next !== "de" && document.querySelector("[data-result]")) preload(`/assets/js/i18n-findings-${next}.js`, "modulepreload", low);
    warm(next);
  }
}

function watch() {
  if (watched || typeof document === "undefined" || typeof document.addEventListener !== "function") return;
  if (!document.querySelector("[data-i18n]")) return;
  watched = true;
  const targets = "[data-i18n],[data-date],[data-i18n-html],[data-i18n-attr]";
  const visible = new Set();
  globalThis.__upliftVisible = visible;
  if (typeof IntersectionObserver === "function") {
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting || entry.target.closest(".site-header,.site-nav")) visible.add(entry.target);
        else visible.delete(entry.target);
      }
    });
    const track = (root) => {
      if (root.matches?.(targets)) io.observe(root);
      root.querySelectorAll?.(targets).forEach((node) => io.observe(node));
    };
    track(document);
    if (typeof MutationObserver === "function") {
      new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          for (const node of mutation.addedNodes) if (node.nodeType === 1) track(node);
        }
      }).observe(document.documentElement, { childList: true, subtree: true });
    }
  }
  const hit = (event) => {
    const button = event.target?.closest?.("[data-lang-switch]");
    if (button) prefetch(button.getAttribute("data-lang-switch"));
  };
  document.addEventListener("pointerover", hit, { passive: true });
  document.addEventListener("pointerdown", hit, { passive: true });
  document.addEventListener("focusin", hit);
  document.addEventListener("click", (event) => {
    if (event.target?.closest?.("[data-nav-toggle], [data-menu-toggle]")) prefetch();
  });
  const c = typeof navigator !== "undefined" && navigator.connection;
  if (!(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ""))) && typeof requestAnimationFrame === "function") {
    requestAnimationFrame(() => setTimeout(() => prefetch(null, true), 300));
  }
}

watch();
