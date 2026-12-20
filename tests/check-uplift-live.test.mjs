// Uplift — piece 99: parser fixtures and exit-code test for the live checker.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  parseHealthJson,
  parsePageStatus,
  parsePricingPrices,
  parsePricingOpeningSoon,
  parseResultElements,
  parseDetailsObject,
  parseForbiddenStrings,
  parseSitemapXml,
  parseRobotsTxt,
  parseNotFoundPage,
  parseCanonicalHtml,
  parseFooterLinks,
  parseFooterTargetPage,
  parseSiteDescription,
  TEST_HOURS,
  TEST_STREET,
} from "../tools/check-uplift-live.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(ROOT, "tools/check-uplift-live.sh");
const SITE = "https://preview.test/s/demo";

test("check 1: health JSON parses ok and version, and rejects mismatch or bad ok", () => {
  const good = parseHealthJson('{"ok":true,"version":"1.40.0"}', "1.40.0");
  assert.equal(good.pass, true);
  assert.match(good.value, /ok=true/);
  assert.match(good.value, /version=1\.40\.0/);

  const wrongVersion = parseHealthJson('{"ok":true,"version":"1.39.0"}', "1.40.0");
  assert.equal(wrongVersion.pass, false);
  assert.match(wrongVersion.value, /version=1\.39\.0/);

  assert.equal(parseHealthJson('{"ok":false,"version":"1.40.0"}', "1.40.0").pass, false);
  assert.equal(parseHealthJson("not json", "1.40.0").pass, false);
});

test("check 2: page status parser passes only 200 and names the URL on failure", () => {
  const ok = parsePageStatus("/pricing", 200, "https://live.test/pricing");
  assert.equal(ok.pass, true);
  assert.equal(ok.value, "status=200");

  const missing = parsePageStatus("/numbers", 404, "https://live.test/numbers");
  assert.equal(missing.pass, false);
  assert.match(missing.value, /status=404/);
  assert.match(missing.value, /https:\/\/live\.test\/numbers/);

  const broken = parsePageStatus("/wall", 503, "https://live.test/wall");
  assert.equal(broken.pass, false);
  assert.match(broken.value, /https:\/\/live\.test\/wall/);
});

test("check 3: pricing fixture passes with all four prices and the opening-soon line", () => {
  const html = `<!doctype html><html><body>
    <p>0 €</p><p>24.99 €</p><p>49.99 €</p><p>19 €</p>
    <p>Paid plans are opening soon; leave your email and we write once.</p>
  </body></html>`;
  const prices = parsePricingPrices(html);
  assert.equal(prices.pass, true);
  assert.equal(prices.value, "found=0,24.99,49.99,19");
  assert.equal(parsePricingOpeningSoon(html).pass, true);
});

test("check 3: pricing fixtures fail on a missing price or the old opening wording", () => {
  const missingPrice = `<html><body><p>0 €</p><p>49.99 €</p><p>19 €</p><p>Paid plans are opening soon.</p></body></html>`;
  const prices = parsePricingPrices(missingPrice);
  assert.equal(prices.pass, false);
  assert.match(prices.value, /missing=24\.99/);

  const oldCopy = awaitFixturePricing();
  assert.equal(parsePricingPrices(oldCopy).pass, true);
  const opening = parsePricingOpeningSoon(oldCopy);
  assert.equal(opening.pass, false);
  assert.match(opening.value, /paid plans are opening soon/);
});

function awaitFixturePricing() {
  return `<html><body><p>0 €</p><p>24.99 €</p><p>49.99 €</p><p>19 €</p><h2>Premium is opening soon.</h2></body></html>`;
}

test("check 4: result fixture passes with score and verdict, and fails when either is missing", () => {
  const good = `<html><body><span data-score>0</span><section data-verdict><p data-verdict-text></p></section></body></html>`;
  const ok = parseResultElements(good);
  assert.equal(ok.pass, true);
  assert.match(ok.value, /data-score=true/);
  assert.match(ok.value, /data-verdict=true/);

  const noVerdict = parseResultElements("<html><body><span data-score>0</span></body></html>");
  assert.equal(noVerdict.pass, false);
  assert.match(noVerdict.value, /missing=data-verdict/);

  const noScore = parseResultElements("<html><body><section data-verdict></section></body></html>");
  assert.equal(noScore.pass, false);
  assert.match(noScore.value, /missing=data-score/);
});

test("check 5: details fixtures pass with four keys and the right searchPack value", () => {
  const buildJson = `{"ok":true,"details":{"legalPages":true,"rhythmPhrase":"Calm rhythm","searchPack":false,"thirdPartyReplaced":false}}`;
  const publishJson = `{"ok":true,"details":{"legalPages":true,"rhythmPhrase":"Calm rhythm","searchPack":true,"thirdPartyReplaced":false}}`;
  const build = parseDetailsObject(JSON.parse(buildJson).details, false);
  assert.equal(build.pass, true);
  assert.match(build.value, /keys=legalPages,rhythmPhrase,searchPack,thirdPartyReplaced/);
  assert.match(build.value, /searchPack=false/);
  const publish = parseDetailsObject(JSON.parse(publishJson).details, true);
  assert.equal(publish.pass, true);
  assert.match(publish.value, /searchPack=true/);
});

test("check 5: details fixtures fail when missing, extra, or with the wrong searchPack", () => {
  const missing = parseDetailsObject({ legalPages: true, rhythmPhrase: "x", searchPack: false }, false);
  assert.equal(missing.pass, false);
  assert.match(missing.value, /missing=thirdPartyReplaced/);

  const extra = parseDetailsObject({ legalPages: true, rhythmPhrase: "x", searchPack: false, thirdPartyReplaced: false, brief: "secret" }, false);
  assert.equal(extra.pass, false);
  assert.match(extra.value, /extra=brief/);

  const buildWrong = parseDetailsObject({ legalPages: true, rhythmPhrase: "x", searchPack: true, thirdPartyReplaced: false }, false);
  assert.equal(buildWrong.pass, false);
  const publishWrong = parseDetailsObject({ legalPages: true, rhythmPhrase: "x", searchPack: false, thirdPartyReplaced: false }, true);
  assert.equal(publishWrong.pass, false);
  assert.equal(parseDetailsObject(null, false).pass, false);
});

test("check 6: forbidden-string fixtures pass clean copy and fail on each named string", () => {
  const clean = parseForbiddenStrings("/pricing", "<html><body><p>Clear prices, honest checks.</p></body></html>");
  assert.equal(clean.pass, true);
  assert.equal(clean.value, "none");

  const hit = parseForbiddenStrings("/pricing", "<html><body><p>WCAG ready and zertifiziert.</p></body></html>");
  assert.equal(hit.pass, false);
  assert.equal(hit.page, "/pricing");
  assert.deepEqual(hit.hits.sort(), ["WCAG", "zertifiziert"].sort());
  assert.match(hit.value, /WCAG/);
  assert.match(hit.value, /zertifiziert/);

  const partial = parseForbiddenStrings("/result", "<p>partially compliant</p>");
  assert.equal(partial.pass, false);
  assert.match(partial.value, /partially compliant/);
});

test("check 7: sitemap and robots fixtures pass and fail", () => {
  const xml = `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE}/</loc></url><url><loc>${SITE}/services.html</loc></url></urlset>`;
  const sitemap = parseSitemapXml(xml);
  assert.equal(sitemap.pass, true);
  assert.deepEqual(sitemap.urls, [`${SITE}/`, `${SITE}/services.html`]);
  assert.equal(parseSitemapXml("<urlset></urlset>").pass, false);
  assert.equal(parseSitemapXml("<html>missing</html>").pass, false);

  const robots = parseRobotsTxt(`User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`, SITE);
  assert.equal(robots.pass, true);
  assert.match(robots.value, new RegExp(`sitemap=${SITE}/sitemap\\.xml`));
  assert.equal(parseRobotsTxt("User-agent: *\nAllow: /\n", SITE).pass, false);
  assert.equal(parseRobotsTxt("User-agent: *\nSitemap: https://other.test/sitemap.xml\n", SITE).pass, false);
});

test("check 7: real 404 fixture passes only 404 HTML, and canonical fixture passes only one canonical", () => {
  const page404 = `<!doctype html><html><body><h1>This page is not here</h1></body></html>`;
  assert.equal(parseNotFoundPage(404, page404, "text/html").pass, true);
  assert.equal(parseNotFoundPage(200, page404, "text/html").pass, false);
  assert.equal(parseNotFoundPage(404, "not found", "text/plain").pass, false);

  const canonical = parseCanonicalHtml(`<html><head><link rel="canonical" href="${SITE}/"></head></html>`);
  assert.equal(canonical.pass, true);
  assert.equal(canonical.href, `${SITE}/`);
  assert.equal(parseCanonicalHtml("<html><head><title>No canonical</title></head></html>").pass, false);
  assert.equal(parseCanonicalHtml(`<link rel="canonical" href="${SITE}/"><link rel="canonical" href="${SITE}/x">`).pass, false);
});

test("check 7: footer links fixture resolves own impressum and datenschutz, and fails otherwise", () => {
  const footer = `<html><body><footer><nav><a href="impressum.html">Impressum</a><a href="datenschutz.html">Datenschutz</a></nav></footer></body></html>`;
  const links = parseFooterLinks(footer, SITE);
  assert.equal(links.pass, true);
  assert.equal(links.impressum.url, `${SITE}/impressum.html`);
  assert.equal(links.datenschutz.url, `${SITE}/datenschutz.html`);

  const missing = parseFooterLinks(`<footer><a href="impressum.html">Impressum</a></footer>`, SITE);
  assert.equal(missing.pass, false);
  assert.match(missing.value, /datenschutz=missing/);

  const notOwn = parseFooterLinks(`<footer><a href="/impressum.html">Impressum</a><a href="/datenschutz.html">Datenschutz</a></footer>`, SITE);
  assert.equal(notOwn.pass, false);
  assert.equal(notOwn.impressum.url, "");

  assert.equal(parseFooterTargetPage("impressum", 200, "<html><body><h1>Impressum</h1></body></html>").pass, true);
  assert.equal(parseFooterTargetPage("impressum", 200, "<html><head><title>Legal notice</title></head><body><h1>Legal notice</h1></body></html>").pass, true);
  assert.equal(parseFooterTargetPage("datenschutz", 200, "<html><body><h1>Datenschutz</h1></body></html>").pass, true);
  assert.equal(parseFooterTargetPage("datenschutz", 200, "<html><body><h1>Privacy</h1></body></html>").pass, true);
  assert.equal(parseFooterTargetPage("impressum", 404, "<html><body><h1>Impressum</h1></body></html>").pass, false);
  assert.equal(parseFooterTargetPage("datenschutz", 200, "<html><body><h1>Other page</h1></body></html>").pass, false);
});

test("check 8: description fixture passes with hours and street, and fails when either is missing", () => {
  const good = `<html><head><meta name="description" content="Dark bread in Leipzig, open 6:30–18:00, address Lindenstraße 14, 04105 Leipzig. All key details."></head></html>`;
  const ok = parseSiteDescription(good, { hours: TEST_HOURS, street: TEST_STREET });
  assert.equal(ok.pass, true);
  assert.match(ok.value, /hours=6:30,18:00/);
  assert.match(ok.value, /street=Lindenstraße 14/);

  const noStreet = `<html><head><meta name="description" content="Dark bread in Leipzig, open 6:30–18:00. Clear details."></head></html>`;
  const streetFail = parseSiteDescription(noStreet, { hours: TEST_HOURS, street: TEST_STREET });
  assert.equal(streetFail.pass, false);
  assert.match(streetFail.value, /street:Lindenstraße 14/);

  const noHours = `<html><head><meta name="description" content="Dark bread in Leipzig, address Lindenstraße 14. Clear details."></head></html>`;
  const hoursFail = parseSiteDescription(noHours, { hours: TEST_HOURS, street: TEST_STREET });
  assert.equal(hoursFail.pass, false);
  assert.match(hoursFail.value, /hours:6:30/);
  assert.match(hoursFail.value, /hours:18:00/);

  assert.equal(parseSiteDescription("<html><head></head></html>", { hours: TEST_HOURS, street: TEST_STREET }).pass, false);
});

function fixturePage(canonical, title, extraHead = "") {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title>${extraHead}<link rel="canonical" href="${canonical}"></head><body><main><h1>${title}</h1></main><footer><nav><a href="impressum.html">Impressum</a><a href="datenschutz.html">Datenschutz</a></nav></footer></body></html>`;
}

async function startFixtureServer({ fail = "" } = {}) {
  let base = "";
  const seen = { publishBody: null, publishCookie: "", buildCalled: false, publishCalled: false };
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, base || "http://127.0.0.1");
    const pathname = url.pathname;
    const action = url.searchParams.get("action") || "";
    let status = 200;
    let type = "text/html; charset=utf-8";
    let body = "";
    const json = (value, code = 200, extraHeaders = {}) => {
      status = code;
      type = "application/json; charset=utf-8";
      body = JSON.stringify(value);
      for (const [key, val] of Object.entries(extraHeaders)) res.setHeader(key, val);
    };
    if (pathname === "/build/api" && req.method === "GET" && action === "health") {
      json({ ok: true, version: "fixture-1" });
    } else if (pathname === "/build/api" && req.method === "POST" && action === "build") {
      seen.buildCalled = true;
      json(
        {
          ok: true,
          build: { id: "build-fixture", version: 1 },
          buildKey: "secret-fixture-build-key",
          details: { legalPages: true, rhythmPhrase: "Calm rhythm", searchPack: false, thirdPartyReplaced: false },
        },
        200,
        { "set-cookie": "upl_build=secret-fixture-build-key; Path=/; HttpOnly; Secure; SameSite=Lax" },
      );
    } else if (pathname === "/publish/api" && req.method === "POST" && action === "publish") {
      seen.publishCalled = true;
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      seen.publishBody = Buffer.concat(chunks).toString("utf8");
      seen.publishCookie = String(req.headers.cookie || "");
      const hasKey = seen.publishCookie.includes("secret-fixture-build-key") || req.headers["x-uplift-build"] === "secret-fixture-build-key";
      if (!hasKey) {
        json({ ok: false, error: { code: "BUILD", message: "That build is not here any more." } }, 404);
      } else {
        json({
          ok: true,
          site: { address: `${base}/s/fixture-site` },
          details: { legalPages: true, rhythmPhrase: "Calm rhythm", searchPack: true, thirdPartyReplaced: false },
          searchPack: true,
          claimKey: "secret-fixture-claim-key",
        });
      }
    } else if (pathname === "/s/fixture-site/sitemap.xml") {
      type = "application/xml; charset=utf-8";
      body = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${base}/s/fixture-site/</loc></url><url><loc>${base}/s/fixture-site/services.html</loc></url><url><loc>${base}/s/fixture-site/impressum.html</loc></url><url><loc>${base}/s/fixture-site/datenschutz.html</loc></url></urlset>`;
    } else if (pathname === "/s/fixture-site/robots.txt") {
      type = "text/plain; charset=utf-8";
      body = `User-agent: *\nAllow: /\nSitemap: ${base}/s/fixture-site/sitemap.xml\n`;
    } else if (pathname.startsWith("/s/fixture-site/")) {
      const file = pathname.slice("/s/fixture-site/".length) || "index.html";
      const canonical = `${base}/s/fixture-site/${file === "index.html" ? "" : file}`;
      if (file === "index.html") {
        body = fixturePage(canonical, "Bakery in Leipzig", `<meta name="description" content="Dark bread in Leipzig, open 6:30–18:00, address Lindenstraße 14, 04105 Leipzig. All key details, opening times and contact details on one page.">`);
      } else if (file === "services.html") {
        body = fixturePage(canonical, "Services");
      } else if (file === "impressum.html") {
        body = `<html><head><title>Impressum</title><link rel="canonical" href="${canonical}"></head><body><h1>Impressum</h1></body></html>`;
      } else if (file === "datenschutz.html") {
        body = `<html><head><title>Datenschutz</title><link rel="canonical" href="${canonical}"></head><body><h1>Datenschutz</h1></body></html>`;
      } else {
        status = 404;
        body = `<!doctype html><html><head><title>Page not found</title></head><body><h1>This page is not here</h1></body></html>`;
      }
    } else if (pathname === "/result") {
      body = fail === "result"
        ? `<html><body><span data-score>0</span></body></html>`
        : `<html><body><span data-score>0</span><section data-verdict><p data-verdict-text></p></section></body></html>`;
    } else if (pathname === "/pricing") {
      body = `<html><body><p>0 €</p><p>24.99 €</p><p>49.99 €</p><p>19 €</p><p>Paid plans are opening soon; leave your email and we write once.</p></body></html>`;
    } else if (["/", "/build", "/account", "/status", "/wall", "/numbers", "/impressum", "/datenschutz"].includes(pathname)) {
      body = `<html><body><main><h1>Clear page</h1></main></body></html>`;
    } else {
      status = 404;
      body = "<html><body><h1>Not found</h1></body></html>";
    }
    res.statusCode = status;
    res.setHeader("content-type", type);
    res.end(body);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  base = `http://127.0.0.1:${address.port}`;
  return {
    base,
    seen,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

function runScript(base) {
  return new Promise((resolve) => {
    const child = spawn("bash", [SCRIPT, base], {
      cwd: ROOT,
      env: { ...process.env, UPLIFT_EXPECTED_VERSION: "fixture-1" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });
}

test("the command passes against a full fixture and prints one line per check with no secrets", async () => {
  const fixture = await startFixtureServer();
  try {
    const result = await runScript(fixture.base);
    assert.equal(result.code, 0, `${result.stdout}\n${result.stderr}`);
    assert.equal(result.stderr, "");
    const lines = result.stdout.trim().split("\n");
    assert.ok(lines.length >= 30, `expected one line per check, got ${lines.length}`);
    assert.ok(lines.every((line) => /^(PASS|FAIL|SKIP) \S+ /.test(line)), result.stdout);
    assert.match(result.stdout, /PASS health .*version=fixture-1/);
    assert.match(result.stdout, /PASS publish-details .*site=http:\/\/127\.0\.0\.1:\d+\/s\/fixture-site/);
    assert.match(result.stdout, /creates one real test site/);
    assert.match(result.stdout, /PASS canonical pages=4\/4/);
    assert.match(result.stdout, /PASS footer-impressum .*status=200/);
    assert.match(result.stdout, /PASS footer-datenschutz .*status=200/);
    assert.match(result.stdout, /PASS site-description hours=6:30,18:00 street=Lindenstraße 14/);
    assert.ok(!result.stdout.includes("secret-fixture"), "build key and claim key must not be printed");
    assert.equal(fixture.seen.buildCalled, true);
    assert.equal(fixture.seen.publishCalled, true);
    const publishBody = JSON.parse(fixture.seen.publishBody);
    assert.equal(publishBody.buildId, "build-fixture");
    assert.equal(publishBody.version, 1);
    assert.match(publishBody.slug, /^live-check-[a-z0-9-]+$/);
  } finally {
    await fixture.close();
  }
});

test("the command exits non-zero when one fixture fails", async () => {
  const fixture = await startFixtureServer({ fail: "result" });
  try {
    const result = await runScript(fixture.base);
    assert.notEqual(result.code, 0, result.stdout);
    const failLines = result.stdout.trim().split("\n").filter((line) => line.startsWith("FAIL "));
    assert.equal(failLines.length, 1, result.stdout);
    assert.match(failLines[0], /^FAIL result-elements .*missing=data-verdict/);
    assert.match(result.stdout, /PASS pricing-opening-soon/);
    assert.match(result.stdout, /PASS build-details/);
    assert.match(result.stdout, /PASS publish-details/);
  } finally {
    await fixture.close();
  }
});
