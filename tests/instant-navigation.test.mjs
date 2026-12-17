// Instant navigation: a short opacity-only cross-page fade and prefetch-only
// speculation rules. These tests read the served pages and the shared
// stylesheet they load.
import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { parseHTML } from "linkedom";

const docs = path.join(process.cwd(), "docs");

async function htmlFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await htmlFiles(file)));
    else if (entry.name.endsWith(".html")) out.push(file);
  }
  return out.sort();
}

function globMatcher(pattern) {
  const source = pattern.replace(/[.+^${}()|[\]\\?]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${source}$`);
}

function blocksAfter(css, header) {
  const out = [];
  let from = 0;
  while (true) {
    const at = css.indexOf(header, from);
    if (at < 0) break;
    const open = at + header.length - 1;
    let depth = 0;
    for (let i = open; i < css.length; i++) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}") {
        depth--;
        if (depth === 0) {
          out.push(css.slice(open + 1, i));
          break;
        }
      }
    }
    from = open + 1;
  }
  return out;
}

function blockAfter(css, header) {
  return blocksAfter(css, header)[0] ?? null;
}

function count(text, piece) {
  return text.split(piece).length - 1;
}

function transitionNames(css) {
  return [...css.matchAll(/([^{}]+)\{[^{}]*view-transition-name\s*:\s*([\w-]+)[^{}]*\}/g)]
    .map((match) => ({ selector: match[1].trim().replace(/\s+/g, " "), name: match[2] }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function animationMs(css, pseudo) {
  const match = pseudo === "old"
    ? /::view-transition-old\(root\)\s*\{\s*animation:\s*vt-out\s+(\d*\.?\d+)(ms|s)\s/.exec(css)
    : /::view-transition-new\(root\)\s*\{\s*animation:\s*vt-in\s+(\d*\.?\d+)(ms|s)\s/.exec(css);
  assert.ok(match, `the ${pseudo} view transition animation is in the stylesheet`);
  return Number(match[1]) * (match[2] === "s" ? 1000 : 1);
}

test("every served page carries the shared prefetch-only speculation rules", async () => {
  const pages = await htmlFiles(docs);
  assert.ok(pages.length >= 50, "the docs folder has the served pages");
  let baseline = null;
  for (const file of pages) {
    const rel = path.relative(docs, file);
    const html = await readFile(file, "utf8");
    const scripts = [...html.matchAll(/<script type="speculationrules">([\s\S]*?)<\/script>/g)];
    assert.equal(scripts.length, 1, `${rel} carries exactly one speculation rules script`);
    const rules = JSON.parse(scripts[0][1]);
    assert.deepEqual(Object.keys(rules), ["prefetch"], `${rel} uses prefetch only`);
    assert.equal(Object.hasOwn(rules, "prerender"), false, `${rel} never prerenders`);
    assert.doesNotMatch(scripts[0][1], /prerender/i, `${rel} has no prerender directive`);
    assert.equal(rules.prefetch.length, 2, `${rel} has a list rule and a document rule`);
    const list = rules.prefetch.find((rule) => Object.hasOwn(rule, "urls"));
    const doc = rules.prefetch.find((rule) => Object.hasOwn(rule, "where"));
    assert.ok(list, `${rel} has the internal nav target list`);
    assert.ok(doc, `${rel} has the document link rule`);
    assert.deepEqual(Object.keys(list).sort(), ["eagerness", "urls"]);
    assert.equal(list.eagerness, "moderate", `${rel} prefetches nav targets with moderate eagerness`);
    assert.ok(Array.isArray(list.urls) && list.urls.length > 0, `${rel} lists nav targets`);
    for (const url of [
      "/pricing",
      "/build",
      "/build/",
      "/result",
      "/result.html",
      "/wall",
      "/wall/",
      "/ai/",
      "/best",
      "/status",
      "/search",
      "/mine",
      "/bot",
      "/numbers",
    ]) {
      assert.ok(list.urls.includes(url), `${rel} prefetches ${url}`);
    }
    for (const url of list.urls) {
      assert.doesNotMatch(url, /^\/(?:owner|account)\b|\/logout\b|logout|token=|confirm=/i, `${rel} does not prefetch ${url}`);
    }
    assert.deepEqual(Object.keys(doc).sort(), ["eagerness", "where"]);
    assert.equal(doc.eagerness, "conservative", `${rel} prefetches pressed or tapped links with conservative eagerness`);
    if (baseline === null) baseline = rules;
    else assert.deepEqual(rules, baseline, `${rel} carries the shared rule`);

    assert.doesNotMatch(html, /@view-transition/, `${rel} keeps the transition rule in the shared stylesheet`);
    const { document } = parseHTML(html);
    for (const style of document.querySelectorAll("style")) {
      assert.doesNotMatch(style.textContent, /@view-transition|view-transition-name/, `${rel} has no inline view transition CSS`);
    }
    for (const element of document.querySelectorAll("[style]")) {
      assert.doesNotMatch(element.getAttribute("style"), /view-transition-name/i, `${rel} has no inline view transition name`);
    }
  }
});

test("the document rule excludes private and state-changing GET links", async () => {
  const html = await readFile(path.join(docs, "index.html"), "utf8");
  const script = /<script type="speculationrules">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? "";
  const rules = JSON.parse(script);
  const list = rules.prefetch.find((rule) => Object.hasOwn(rule, "urls"));
  const doc = rules.prefetch.find((rule) => Object.hasOwn(rule, "where"));
  for (const forbidden of ["/owner", "/owner/api?action=logout", "/account", "/account?token=otp123"]) {
    assert.ok(!list.urls.includes(forbidden), `${forbidden} is not a nav target`);
  }
  const where = doc.where;
  assert.ok(Array.isArray(where.and), "where combines the own-route match and the not block");
  assert.ok(
    where.and.some((part) => part.href_matches === "/*"),
    "the base pattern matches internal links on our own origin",
  );
  const not = where.and.find((part) => part.not)?.not;
  assert.ok(not && Array.isArray(not.href_matches), "a not block holds the excluded URLs");
  const patterns = not.href_matches;
  const excluded = [
    "/owner",
    "/owner/",
    "/owner/api?action=logout",
    "/owner/api?action=logout&next=/account",
    "/account",
    "/account?token=otp123",
    "/waitlist/confirm?token=otp123",
    "/reset?token=otp123",
    "/edit/abcdef0123456789",
    "/share/abc1234567",
    "/auth/v1/verify",
    "/publish/api",
    "/build/api",
    "/wall/api",
    "/numbers/api",
  ];
  for (const url of excluded) {
    assert.ok(
      patterns.some((pattern) => globMatcher(pattern).test(url)),
      `${url} is in the not pattern`,
    );
  }
  const safe = ["/", "/pricing", "/build", "/result", "/wall", "/ai/", "/best", "/status", "/search", "/mine", "/bot"];
  for (const url of safe) {
    assert.equal(
      patterns.some((pattern) => globMatcher(pattern).test(url)),
      false,
      `${url} stays prefetchable`,
    );
  }
});

test("the shared stylesheet wraps a 150 to 200 ms opacity fade in the motion guard", async () => {
  const source = await readFile(path.join(docs, "assets/css/uplift.css"), "utf8");
  const min = await readFile(path.join(docs, "assets/css/uplift.min.css"), "utf8");

  assert.equal(count(source, "@view-transition"), 1, "one shared @view-transition rule");
  const sourceGuard = blockAfter(source, "@media (prefers-reduced-motion: no-preference) {");
  assert.ok(sourceGuard, "the no-preference media query exists");
  assert.match(sourceGuard, /@view-transition \{ navigation: auto; \}/, "the transition rule is inside the guard");
  assert.equal(count(min, "@view-transition"), 1, "one minified @view-transition rule");
  const minGuard = blockAfter(min, "@media(prefers-reduced-motion:no-preference){");
  assert.ok(minGuard, "the minified no-preference media query exists");
  assert.match(minGuard, /@view-transition\{navigation:auto\}/, "the minified rule is inside the guard");

  for (const css of [source, min]) {
    const out = animationMs(css, "old");
    const into = animationMs(css, "new");
    for (const duration of [out, into]) {
      assert.ok(duration >= 150 && duration <= 200, `the fade is ${duration} ms, inside 150 to 200 ms`);
    }
  }

  const outKeys = blockAfter(source, "@keyframes vt-out {");
  const inKeys = blockAfter(source, "@keyframes vt-in {");
  assert.ok(outKeys && inKeys, "the cross-fade keyframes exist");
  assert.doesNotMatch(`${outKeys} ${inKeys}`, /transform|translate|scale|rotate|filter|blur/, "the cross-fade changes opacity only");
  assert.match(outKeys, /opacity:\s*0/, "the old page fades out by opacity");
  assert.match(inKeys, /opacity:\s*0/, "the new page fades in by opacity");

  const reduceBlocks = blocksAfter(source, "@media (prefers-reduced-motion: reduce) {");
  assert.ok(reduceBlocks.length > 0, "the reduce media query exists");
  assert.ok(
    reduceBlocks.some((block) =>
      /::view-transition-old\(root\), ::view-transition-new\(root\) \{ animation: none; animation-duration: 0s; \}/.test(block),
    ),
    "reduce sets the view transition animation duration to 0",
  );
  assert.ok(
    reduceBlocks.some((block) => /\.js \.page \{ animation: none !important; \}/.test(block)),
    "reduce shows the page at once without the page fade",
  );
  const minReduceBlocks = blocksAfter(min, "@media(prefers-reduced-motion:reduce){");
  assert.ok(minReduceBlocks.length > 0, "the minified reduce media query exists");
  assert.ok(
    minReduceBlocks.some((block) =>
      /::view-transition-old\(root\),::view-transition-new\(root\)\{animation:none;animation-duration:0s\}/.test(block),
    ),
    "the minified reduce rule sets the duration to 0",
  );
  assert.ok(
    minReduceBlocks.some((block) => /\.js \.page\{animation:none!important\}/.test(block)),
    "the minified reduce rule stops the page fade",
  );
});

test("no element carries a page-level view transition name", async () => {
  const source = await readFile(path.join(docs, "assets/css/uplift.css"), "utf8");
  const min = await readFile(path.join(docs, "assets/css/uplift.min.css"), "utf8");
  assert.deepEqual(transitionNames(source), [], "the shared stylesheet names no element");
  assert.deepEqual(transitionNames(min), [], "the minified stylesheet names no element");
  assert.doesNotMatch(source, /view-transition-name/, "no root-level view transition name in source");
  assert.doesNotMatch(min, /view-transition-name/, "no root-level view transition name in minified CSS");

  const pages = await htmlFiles(docs);
  let sharedPages = 0;
  for (const file of pages) {
    const rel = path.relative(docs, file);
    const html = await readFile(file, "utf8");
    assert.doesNotMatch(html, /view-transition-name/i, `${rel} has no inline view transition name`);
    const { document } = parseHTML(html);
    const sheets = [...document.querySelectorAll('link[rel~="stylesheet"]')]
      .map((link) => link.getAttribute("href"))
      .filter(Boolean)
      .filter((href) => /(?:^|\/)assets\/css\/uplift(?:\.min)?\.css(?:[?#]|$)/.test(href));
    if (sheets.length === 0) continue;
    sharedPages++;
    for (const href of sheets) {
      const clean = href.split(/[?#]/)[0];
      const cssFile = clean.startsWith("/")
        ? path.join(docs, clean)
        : path.resolve(path.dirname(file), clean);
      const css = await readFile(cssFile, "utf8");
      assert.match(
        css,
        /@media\((?:prefers-reduced-motion:no-preference)\)\{@view-transition\{navigation:auto\}|@media \(prefers-reduced-motion: no-preference\) \{\s*@view-transition \{ navigation: auto; \}/,
        `${rel} loads the shared transition rule from ${href}`,
      );
    }
  }
  assert.ok(sharedPages >= 25, "the shared stylesheet is checked on all pages that load it");
});
