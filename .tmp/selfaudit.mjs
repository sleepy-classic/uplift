import { readFile } from "node:fs/promises";
import { DOMParser } from "linkedom";
globalThis.DOMParser = DOMParser;
const { checkAccessibility } = await import("/workspace/chats/e4fa067d768ce2fbbe029c58/docs/assets/js/a11y.js");
const { checkTemplate } = await import("/workspace/chats/e4fa067d768ce2fbbe029c58/docs/assets/js/template.js");

const PAGES = [
  ["home", "docs/index.html"],
  ["pricing", "docs/pricing.html"],
  ["bot", "docs/bot.html"],
  ["account", "docs/account.html"],
  ["build", "docs/build.html"],
  ["result", "docs/result.html"],
  ["for/shop", "docs/for/shop/index.html"],
];

const out = [];
for (const [name, file] of PAGES) {
  const html = await readFile(file, "utf8");
  // The shipped CSS is the page's stylesheet, as the browser sees it.
  const links = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/gi)].map((m) => m[0]);
  let css = "";
  for (const tag of links) {
    const href = /href="([^"?]+)/.exec(tag)?.[1];
    if (!href) continue;
    try { css += "\n" + (await readFile("docs/" + href.replace(/^\.?\//, ""), "utf8")); } catch {}
  }
  const inline = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n");
  const withCss = html.replace(/<\/head>/i, `<style>${css}${inline}</style></head>`);
  const a11y = checkAccessibility({ html: withCss, url: "https://uplift-nro00c.freebuff.site/" + name });
  const tpl = checkTemplate({ html: withCss, url: "https://uplift-nro00c.freebuff.site/" + name });
  const fails = (list) => list.filter((e) => !e.passed).map((e) => ({ id: e.id, items: e.items.slice(0, 3), more: e.more }));
  out.push({ name, a11yFails: fails(a11y), tplFails: fails(tpl) });
}
console.log(JSON.stringify(out, null, 1));
