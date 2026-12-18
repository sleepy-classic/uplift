// Uplift — the CSS-only fade between own pages. Every own page opts in through
// the shared stylesheet, or through a tiny inline block when it has no shared
// stylesheet (the offline page). No JavaScript is involved.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { parseHTML } from "linkedom";

const root = process.cwd();
const docs = path.join(root, "docs");

const ownerPages = [
  ...(await readdir(docs)).filter((name) => name.endsWith(".html")).map((name) => name),
  "ai/index.html",
  ...(await readdir(path.join(docs, "for"))).map((slug) => `for/${slug}/index.html`),
].sort();

function braceBlock(css, open) {
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === "{") depth += 1;
    else if (css[i] === "}") {
      depth -= 1;
      if (depth === 0) return { inner: css.slice(open + 1, i), end: i };
    }
  }
  return null;
}

function blocksFor(css, headerPattern) {
  const out = [];
  const flags = headerPattern.flags.includes("g") ? headerPattern.flags : `${headerPattern.flags}g`;
  const re = new RegExp(headerPattern.source, flags);
  let match;
  while ((match = re.exec(css))) {
    const open = css.indexOf("{", match.index + match[0].length);
    if (open < 0) break;
    const block = braceBlock(css, open);
    if (!block) break;
    out.push(block.inner);
    re.lastIndex = block.end + 1;
  }
  return out;
}

function inspectCss(css) {
  const guard = blocksFor(css, /@media\s*\(\s*prefers-reduced-motion:\s*no-preference\s*\)/).find((block) =>
    /@view-transition\b/.test(block),
  );
  if (!guard) return { present: false, problems: [] };

  const problems = [];
  if (!/@view-transition\s*\{\s*navigation:\s*auto;?\s*\}/.test(guard)) {
    problems.push("@view-transition is not navigation: auto");
  }

  for (const [pseudo, name] of [["old", "vt-out"], ["new", "vt-in"]]) {
    const match = new RegExp(
      `::view-transition-${pseudo}\\(root\\)\\s*\\{\\s*animation:\\s*${name}\\s+([\\d.]+)(ms|s)\\b`,
    ).exec(guard);
    if (!match) {
      problems.push(`the ${pseudo} view transition animation is missing`);
      continue;
    }
    const duration = Number(match[1]) * (match[2] === "s" ? 1000 : 1);
    if (!(duration > 0 && duration <= 200)) {
      problems.push(`the ${pseudo} fade is ${duration} ms, over 200 ms`);
    }
    if (duration !== 160) {
      problems.push(`the ${pseudo} fade is ${duration} ms, not 160 ms`);
    }
  }

  const outKeys = blocksFor(css, /@keyframes\s+vt-out/)[0];
  const inKeys = blocksFor(css, /@keyframes\s+vt-in/)[0];
  if (!outKeys || !inKeys) {
    problems.push("the vt-out and vt-in keyframes are missing");
  } else {
    const keyframes = `${outKeys} ${inKeys}`;
    if (!/opacity\s*:/.test(outKeys) || !/opacity\s*:/.test(inKeys)) {
      problems.push("the fade keyframes do not animate opacity");
    }
    if (/transform|translate|scale|rotate|filter|blur/i.test(keyframes)) {
      problems.push("the fade keyframes animate more than opacity");
    }
  }
  if (/transform|translate|scale|rotate|filter|blur/i.test(guard)) {
    problems.push("the view transition rule animates more than opacity");
  }

  return { present: true, problems };
}

async function pageCss(file, html) {
  const { document } = parseHTML(html);
  const sources = [];
  for (const style of document.querySelectorAll("style")) {
    sources.push({ href: "inline", css: style.textContent || "" });
  }
  for (const link of document.querySelectorAll('link[rel~="stylesheet"]')) {
    const href = link.getAttribute("href");
    if (!href || /^https?:|^\/\//i.test(href)) continue;
    const clean = href.split(/[?#]/)[0];
    const cssFile = clean.startsWith("/")
      ? path.join(docs, clean)
      : path.resolve(path.dirname(file), clean);
    const css = await readFile(cssFile, "utf8").catch(() => null);
    if (css !== null) sources.push({ href, css });
  }
  return sources;
}

async function inspectPage(file, html) {
  const sources = await pageCss(file, html);
  const found = sources.map((source) => inspectCss(source.css)).filter((result) => result.present);
  const problems = found.flatMap((result) => result.problems);
  const { document } = parseHTML(html);
  for (const script of document.querySelectorAll("script")) {
    const text = script.textContent || "";
    const src = script.getAttribute("src") || "";
    if (/view-transition|startViewTransition|viewTransition/i.test(`${text} ${src}`)) {
      problems.push("a script tag mentions view transitions");
    }
  }
  return { present: found.length > 0, problems };
}

test("every own page opts into the 160 ms opacity-only root fade without JavaScript", async () => {
  assert.ok(ownerPages.length >= 29, `expected all own pages, found ${ownerPages.length}`);
  const problems = [];
  for (const rel of ownerPages) {
    const file = path.join(docs, rel);
    const html = await readFile(file, "utf8");
    const result = await inspectPage(file, html);
    if (!result.present) problems.push(`${rel}: no @view-transition block inside prefers-reduced-motion: no-preference`);
    for (const problem of result.problems) problems.push(`${rel}: ${problem}`);
  }
  assert.deepEqual(problems, []);
});

test("pages without the transition block do not fail the build", async () => {
  for (const rel of ["example/index.html", "preview/free.html"]) {
    const file = path.join(docs, rel);
    const html = await readFile(file, "utf8");
    const result = await inspectPage(file, html);
    assert.equal(result.present, false, `${rel} is a generated page without the block`);
    assert.deepEqual(result.problems, [], `${rel} without the block passes`);
  }
});
