// Uplift — the audit answer carries the page's own HTML for the extra checks.
// The result page reads data.html for the accessibility, phone and
// template-look blocks. This test loads the real bundled function and calls
// its handler with a stubbed fetch, so the answer shape is checked end to end.
import test from "node:test";
import assert from "node:assert/strict";

// The function file calls Deno.serve at the top level. Keep its handler here.
let handler = null;
globalThis.Deno = {
  serve(fn) {
    handler = fn;
  },
};
await import("../supabase/functions/upl-analyze/index.ts");

const realFetch = globalThis.fetch;
const HTML_HEADERS = { "content-type": "text/html; charset=utf-8" };

const PAGE = `<!doctype html>
<html lang="en">
<head>
  <title>Stonehouse Bakery in Loftus — bread since 1993</title>
  <meta name="description" content="A family bakery in Loftus. Fresh bread, buns and cakes every day, baked on the premises since 1993.">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <h1>Family bakery in Loftus since 1993</h1>
  <img src="bread.jpg" alt="A loaf of bread">
  <a href="tel:+441287555123">Call us</a>
</body>
</html>`;

/** A stub fetch that serves one page and a 404 for everything else. */
function stubFetch(pageUrl, page) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), method: init?.method || "GET" });
    if (String(url) === pageUrl) return new Response(page, { status: 200, headers: HTML_HEADERS });
    return new Response("", { status: 404, headers: { "content-type": "text/plain" } });
  };
  return calls;
}

async function analyze(url) {
  const response = await handler(new Request(`https://fn.test/?url=${encodeURIComponent(url)}`));
  return { response, body: await response.json() };
}

test.after(() => {
  globalThis.fetch = realFetch;
});

test("a fresh answer carries the page it fetched as html", async () => {
  const url = "https://bakery-fresh.test/";
  const calls = stubFetch(url, PAGE);
  const { response, body } = await analyze(url);

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-uplift-cache"), "miss");
  assert.equal(body.ok, true);
  assert.equal(body.html, PAGE, "html is the exact page string the audit used");
  assert.equal(body.htmlTruncated, false);
  assert.equal(calls[0].url, url, "the page was fetched once");
  assert.ok(body.features && body.styles && body.score !== undefined && body.findings && body.metrics);
});

test("a cached answer has the same html field", async () => {
  const url = "https://bakery-cached.test/";
  const calls = stubFetch(url, PAGE);
  const first = await analyze(url);
  const second = await analyze(url);

  assert.equal(first.response.headers.get("x-uplift-cache"), "miss");
  assert.equal(second.response.headers.get("x-uplift-cache"), "hit");
  assert.equal(second.body.html, PAGE);
  assert.equal(second.body.htmlTruncated, false);
  assert.equal(second.body.html, first.body.html);
  assert.equal(calls.filter((call) => call.url === url).length, 1, "the cached answer does not fetch again");
});

test("a page over 400,000 characters is cut and marked htmlTruncated", async () => {
  const url = "https://bakery-big.test/";
  const head = `<!doctype html><html lang="en"><head><title>Big page for the cap test</title><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><h1>Big page</h1>`;
  const big = `${head}${"<p>fresh bread and buns</p>".repeat(20_000)}</body></html>`;
  assert.ok(big.length > 400_000, "the test page is over the cap");
  const calls = stubFetch(url, big);

  const { body } = await analyze(url);
  assert.equal(body.htmlTruncated, true);
  assert.equal(body.html.length, 400_000);
  assert.equal(body.html, big.slice(0, 400_000), "html is the first 400,000 chars of the fetched page");
  assert.equal(body.metrics.htmlBytes, new TextEncoder().encode(big).length, "the audit still measured the full page");
  assert.equal(calls.filter((call) => call.url === url).length, 1);

  const cached = await analyze(url);
  assert.equal(cached.response.headers.get("x-uplift-cache"), "hit");
  assert.equal(cached.body.html, big.slice(0, 400_000));
  assert.equal(cached.body.htmlTruncated, true);
});
