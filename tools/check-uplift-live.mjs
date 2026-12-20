#!/usr/bin/env node
// Uplift — piece 99: one post-deploy command that checks the live site.
// Each check prints PASS, FAIL or SKIP on its own line. Any FAIL (or SKIP)
// makes the command exit non-zero. No key, cookie or claim is ever printed.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const LIVE_PAGES = [
  "/",
  "/pricing",
  "/build",
  "/account",
  "/status",
  "/wall",
  "/numbers",
  "/impressum",
  "/datenschutz",
];
export const RESULT_PAGE = "/result";
export const FORBIDDEN_STRINGS = ["WCAG", "BFSG-konform", "zertifiziert", "konform", "partially compliant"];
export const DETAIL_KEYS = ["legalPages", "rhythmPhrase", "searchPack", "thirdPartyReplaced"];
export const TEST_BRIEF = "a bakery in Leipzig, dark bread, Lindenstraße 14, 04105 Leipzig, open 6:30 to 18:00, pre-orders";
export const TEST_HOURS = ["6:30", "18:00"];
export const TEST_STREET = "Lindenstraße 14";

function decodeHtml(value) {
  return String(value ?? "")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      try {
        return String.fromCodePoint(parseInt(hex, 16));
      } catch {
        return "";
      }
    })
    .replace(/&#(\d+);/g, (_, num) => {
      try {
        return String.fromCodePoint(Number(num));
      } catch {
        return "";
      }
    })
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&euro;/g, "€")
    .replace(/&amp;/g, "&");
}

function attr(tag, name) {
  const match = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(String(tag || ""));
  return match ? decodeHtml(match[1] ?? match[2] ?? match[3] ?? "").trim() : "";
}

function htmlToText(html) {
  return decodeHtml(
    String(html || "")
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]*>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

function hasDataAttr(html, name) {
  return new RegExp(`\\b${name}(?=[\\s=/>])`, "i").test(String(html || ""));
}

export function parseHealthJson(text, expectedVersion) {
  let payload = null;
  try {
    payload = JSON.parse(String(text || ""));
  } catch {
    return { pass: false, value: "invalid JSON" };
  }
  const seen = `ok=${String(payload?.ok)} version=${String(payload?.version ?? "missing")} expected=${String(expectedVersion || "missing")}`;
  if (payload?.ok !== true) return { pass: false, value: seen };
  if (typeof payload.version !== "string" || !payload.version.trim()) return { pass: false, value: seen };
  return { pass: payload.version === expectedVersion, value: seen };
}

export function parsePageStatus(pagePath, status, url) {
  const pass = Number(status) === 200;
  return {
    pass,
    value: pass ? `status=${status}` : `status=${status} url=${url || pagePath}`,
  };
}

export function parsePricingPrices(html) {
  const text = htmlToText(html);
  const prices = [
    ["0", /(?<![\d.])0\s*(?:€|EUR)(?![\d.])/],
    ["24.99", /(?<![\d.])24\.99\s*(?:€|EUR)(?![\d.])/],
    ["49.99", /(?<![\d.])49\.99\s*(?:€|EUR)(?![\d.])/],
    ["19", /(?<![\d.])19\s*(?:€|EUR)(?![\d.])/],
  ];
  const found = prices.filter(([, pattern]) => pattern.test(text)).map(([label]) => label);
  const missing = prices.filter(([, pattern]) => !pattern.test(text)).map(([label]) => label);
  return {
    pass: missing.length === 0,
    value: missing.length === 0 ? `found=${found.join(",")}` : `missing=${missing.join(",")} found=${found.join(",") || "none"}`,
    found,
    missing,
  };
}

export function parsePricingOpeningSoon(html) {
  const phrase = "paid plans are opening soon";
  const pass = htmlToText(html).toLowerCase().includes(phrase);
  return { pass, value: pass ? `found="${phrase}"` : `missing="${phrase}"` };
}

export function parseResultElements(html) {
  const score = hasDataAttr(html, "data-score");
  const verdict = hasDataAttr(html, "data-verdict");
  const missing = [];
  if (!score) missing.push("data-score");
  if (!verdict) missing.push("data-verdict");
  return {
    pass: missing.length === 0,
    value: `data-score=${score} data-verdict=${verdict}${missing.length ? ` missing=${missing.join(",")}` : ""}`,
    score,
    verdict,
  };
}

export function parseDetailsObject(details, expectedSearchPack) {
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return { pass: false, value: "details=missing" };
  }
  const keys = Object.keys(details).sort();
  const expected = [...DETAIL_KEYS].sort();
  const missing = expected.filter((key) => !Object.prototype.hasOwnProperty.call(details, key));
  const extra = keys.filter((key) => !expected.includes(key));
  const searchPackSeen = details.searchPack;
  const pass = missing.length === 0 && extra.length === 0 && searchPackSeen === expectedSearchPack;
  const parts = [
    `keys=${keys.join(",") || "none"}`,
    `searchPack=${String(searchPackSeen)}`,
    `expected=${String(expectedSearchPack)}`,
  ];
  if (missing.length) parts.push(`missing=${missing.join(",")}`);
  if (extra.length) parts.push(`extra=${extra.join(",")}`);
  return { pass, value: parts.join(" "), keys, missing, extra };
}

export function parseForbiddenStrings(page, html, banned = FORBIDDEN_STRINGS) {
  const lower = String(html || "").toLowerCase();
  const hits = banned.filter((item) => lower.includes(String(item).toLowerCase()));
  return {
    pass: hits.length === 0,
    value: hits.length ? `hits=${hits.join(" | ")}` : "none",
    hits,
    page,
  };
}

export function parseSitemapXml(xml) {
  const text = String(xml || "");
  const urls = [...text.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)]
    .map((match) => decodeHtml(match[1].trim()))
    .filter(Boolean);
  const urlset = /<urlset\b/i.test(text);
  const pass = urlset && urls.length > 0;
  return {
    pass,
    value: `urlset=${urlset} urls=${urls.length}`,
    urls,
  };
}

export function parseRobotsTxt(text, siteAddress = "") {
  const source = String(text || "");
  const hasAgent = /^\s*user-agent\s*:/im.test(source);
  const sitemap = /^\s*sitemap\s*:\s*(\S+)\s*$/im.exec(source)?.[1] || "";
  const base = String(siteAddress || "").replace(/\/+$/, "");
  const expected = base ? `${base}/sitemap.xml` : "";
  const sitemapOk = Boolean(sitemap) && (!expected || sitemap === expected);
  return {
    pass: hasAgent && sitemapOk,
    value: `user-agent=${hasAgent} sitemap=${sitemap || "missing"}${expected && !sitemapOk ? ` expected=${expected}` : ""}`,
    sitemap,
  };
}

export function parseNotFoundPage(status, html, contentType = "") {
  const body = String(html || "");
  const isHtml = /<html\b/i.test(body) && /<h1\b/i.test(body);
  const pass = Number(status) === 404 && isHtml;
  return {
    pass,
    value: `status=${status} html=${isHtml} ${contentType ? `content-type=${contentType} ` : ""}`.trim(),
    isHtml,
  };
}

export function parseCanonicalHtml(html) {
  const tags = [...String(html || "").matchAll(/<link\b[^>]*>/gi)]
    .map((match) => match[0])
    .filter((tag) => attr(tag, "rel").toLowerCase().split(/\s+/).includes("canonical"))
    .map((tag) => attr(tag, "href"))
    .filter(Boolean);
  const pass = tags.length === 1;
  return {
    pass,
    value: tags.length ? `count=${tags.length} canonical=${tags.join(",")}` : "canonical=missing",
    href: tags[0] || "",
    count: tags.length,
  };
}

export function parseFooterLinks(html, siteAddress) {
  const footer = /<footer\b[\s\S]*?<\/footer>/i.exec(String(html || ""))?.[0] || "";
  const hrefs = [...footer.matchAll(/<a\b[^>]*>/gi)].map((match) => attr(match[0], "href")).filter(Boolean);
  const base = `${String(siteAddress || "").replace(/\/+$/, "")}/`;
  const patterns = {
    impressum: /impressum|imprint/i,
    datenschutz: /datenschutz|privacy/i,
  };
  const out = {};
  for (const [kind, pattern] of Object.entries(patterns)) {
    const href = hrefs.find((item) => pattern.test(item)) || "";
    let url = "";
    if (href) {
      try {
        const resolved = new URL(href, base);
        if (resolved.href.startsWith(base) && pattern.test(resolved.pathname)) url = resolved.href;
      } catch {
        url = "";
      }
    }
    out[kind] = { href, url };
  }
  const pass = Boolean(out.impressum.url && out.datenschutz.url);
  return {
    pass,
    value: `impressum=${out.impressum.url || out.impressum.href || "missing"} datenschutz=${out.datenschutz.url || out.datenschutz.href || "missing"}`,
    ...out,
  };
}

export function parseFooterTargetPage(kind, status, html) {
  const marker = kind === "impressum"
    ? /impressum|imprint|legal notice/i
    : /datenschutz|privacy|data protection/i;
  const markerFound = marker.test(htmlToText(html));
  const isHtml = /<html\b/i.test(String(html || ""));
  const pass = Number(status) === 200 && isHtml && markerFound;
  return {
    pass,
    value: `status=${status} html=${isHtml} marker=${markerFound}`,
  };
}

export function parseMetaDescriptions(html) {
  return [...String(html || "").matchAll(/<meta\b[^>]*>/gi)]
    .map((match) => match[0])
    .filter((tag) => attr(tag, "name").toLowerCase() === "description")
    .map((tag) => attr(tag, "content"))
    .filter(Boolean);
}

export function parseSiteDescription(html, options = {}) {
  const hours = Array.isArray(options.hours) ? options.hours : [options.hours || ""];
  const street = String(options.street ?? TEST_STREET);
  const description = parseMetaDescriptions(html)[0] || "";
  const normalized = description.replace(/[–—−]/g, "-").replace(/\s+/g, " ").trim().toLowerCase();
  const missing = [];
  for (const part of hours.filter(Boolean)) {
    if (!normalized.includes(String(part).toLowerCase())) missing.push(`hours:${part}`);
  }
  if (street && !normalized.includes(street.toLowerCase())) missing.push(`street:${street}`);
  if (!description) missing.unshift("description");
  const pass = missing.length === 0;
  const value = pass
    ? `hours=${hours.filter(Boolean).join(",")} street=${street}`
    : `missing=${missing.join(",")} description="${description.slice(0, 140)}"`;
  return { pass, value, description, missing };
}

function cleanLine(value) {
  return String(value ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 600);
}

async function requestText(url, options = {}, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, redirect: "follow", signal: controller.signal });
    const text = await response.text();
    return { response, text };
  } finally {
    clearTimeout(timer);
  }
}

function readBuildCookieKey(response) {
  const raw = typeof response.headers.getSetCookie === "function"
    ? response.headers.getSetCookie()
    : [response.headers.get("set-cookie") || ""];
  for (const line of raw) {
    const match = /(?:^|[;,]\s*)upl_build=([^;,\s]+)/.exec(String(line || ""));
    if (match) {
      try {
        return decodeURIComponent(match[1]);
      } catch {
        return match[1];
      }
    }
  }
  return "";
}

function serviceApi(base, service) {
  const url = new URL(base);
  let pathname = url.pathname.replace(/\/+$/, "");
  pathname = /\/functions\/v1$/i.test(pathname) ? `${pathname}/upl-${service}` : `${pathname}/${service}/api`;
  url.pathname = pathname;
  url.search = "";
  url.hash = "";
  return url.toString().replace(/\/+$/, "");
}

function joinBase(base, pagePath) {
  const root = String(base).replace(/\/+$/, "");
  if (pagePath === "/") return `${root}/`;
  return `${root}${pagePath.startsWith("/") ? pagePath : `/${pagePath}`}`;
}

async function localBuildVersion() {
  try {
    const source = await readFile(path.join(ROOT, "shared/build.js"), "utf8");
    return /export\s+const\s+BUILD_VERSION\s*=\s*["']([^"']+)["']/.exec(source)?.[1] || "";
  } catch {
    return "";
  }
}

export async function runLiveChecks(rawBase, options = {}) {
  const env = options.env || process.env;
  const lines = [];
  let failures = 0;
  let skips = 0;

  const emit = (state, name, value) => {
    if (state === "FAIL") failures += 1;
    if (state === "SKIP") skips += 1;
    const line = `${state} ${name} ${cleanLine(value)}`;
    lines.push(line);
    if (!options.quiet) process.stdout.write(`${line}\n`);
  };
  const pass = (name, value) => emit("PASS", name, value);
  const fail = (name, value) => emit("FAIL", name, value);
  const skip = (name, value) => emit("SKIP", name, value);

  let base = "";
  try {
    const parsed = new URL(String(rawBase || ""));
    if (!/^https?:$/.test(parsed.protocol)) throw new Error("not http");
    base = parsed.toString().replace(/\/+$/, "");
  } catch {
    fail("base", `invalid-url=${rawBase || "missing"}`);
    return { lines, exitCode: 1, failures, skips };
  }

  const buildApi = serviceApi(base, "build");
  const publishApi = serviceApi(base, "publish");
  const expectedVersion = String(env.UPLIFT_EXPECTED_VERSION || (await localBuildVersion()) || "");

  // 1. Health route.
  const healthUrl = `${buildApi}?action=health`;
  try {
    const { response, text } = await requestText(healthUrl, { headers: { accept: "application/json" } });
    if (response.status !== 200) {
      fail("health", `status=${response.status} url=${healthUrl}`);
    } else {
      const parsed = parseHealthJson(text, expectedVersion);
      emit(parsed.pass ? "PASS" : "FAIL", "health", `${parsed.value} url=${healthUrl}`);
    }
  } catch (error) {
    fail("health", `error=${error?.name || "network"} url=${healthUrl}`);
  }

  // 2. Live pages load with status 200, and keep their HTML for later checks.
  const live = new Map();
  for (const pagePath of LIVE_PAGES) {
    const url = joinBase(base, pagePath);
    try {
      const { response, text } = await requestText(url, { headers: { accept: "text/html" } });
      live.set(pagePath, { status: response.status, text, url, error: "" });
      const parsed = parsePageStatus(pagePath, response.status, url);
      emit(parsed.pass ? "PASS" : "FAIL", `page ${pagePath}`, parsed.value);
    } catch (error) {
      const value = `error=${error?.name || "network"} url=${url}`;
      live.set(pagePath, { status: 0, text: "", url, error: value });
      fail(`page ${pagePath}`, value);
    }
  }

  // Fetch /result once for check 4 and the forbidden-string scan.
  const resultUrl = joinBase(base, RESULT_PAGE);
  let resultPage = null;
  try {
    const { response, text } = await requestText(resultUrl, { headers: { accept: "text/html" } });
    resultPage = { status: response.status, text, url: resultUrl, error: "" };
  } catch (error) {
    resultPage = { status: 0, text: "", url: resultUrl, error: `${error?.name || "network"}` };
  }

  // 3. Pricing copy.
  const pricingPage = live.get("/pricing");
  if (pricingPage && pricingPage.status === 200) {
    const prices = parsePricingPrices(pricingPage.text);
    emit(prices.pass ? "PASS" : "FAIL", "pricing-prices", prices.value);
    const opening = parsePricingOpeningSoon(pricingPage.text);
    emit(opening.pass ? "PASS" : "FAIL", "pricing-opening-soon", opening.value);
  } else {
    const reason = pricingPage ? `reason=/pricing status=${pricingPage.status || "network"}` : "reason=/pricing not loaded";
    skip("pricing-prices", reason);
    skip("pricing-opening-soon", reason);
  }

  // 4. Result page elements.
  if (!resultPage || resultPage.status === 0) {
    fail("result-elements", `error=${resultPage?.error || "network"} url=${resultUrl}`);
  } else if (resultPage.status !== 200) {
    fail("result-elements", `status=${resultPage.status} url=${resultUrl}`);
  } else {
    const result = parseResultElements(resultPage.text);
    emit(result.pass ? "PASS" : "FAIL", "result-elements", result.value);
  }

  // 5. Real build and publish with ?details=1. This creates one real test site.
  let buildPayload = null;
  let buildKey = "";
  const buildUrl = `${buildApi}?action=build&details=1`;
  try {
    const { response, text } = await requestText(
      buildUrl,
      {
        method: "POST",
        headers: { accept: "application/json", "content-type": "application/json" },
        body: JSON.stringify({ brief: TEST_BRIEF, style: "brand", language: "en" }),
      },
      120000,
    );
    buildKey = readBuildCookieKey(response);
    let payload = null;
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
    if (payload?.buildKey && !buildKey) buildKey = String(payload.buildKey);
    if (response.status !== 200 || !payload?.ok) {
      fail("build-details", `status=${response.status} error=${payload?.error?.code || "build failed"} url=${buildUrl}`);
      buildPayload = payload;
    } else {
      buildPayload = payload;
      const details = parseDetailsObject(payload.details, false);
      emit(details.pass ? "PASS" : "FAIL", "build-details", details.value);
    }
  } catch (error) {
    fail("build-details", `error=${error?.name || "network"} url=${buildUrl}`);
  }

  let siteAddress = "";
  const publishUrl = `${publishApi}?action=publish&details=1`;
  const buildId = buildPayload?.build?.id || "";
  const buildVersion = Number(buildPayload?.build?.version) || 1;
  if (!buildId) {
    skip("publish-details", "reason=build did not return a build id");
  } else {
    const slug = `live-check-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const headers = { accept: "application/json", "content-type": "application/json" };
    if (buildKey) {
      headers["x-uplift-build"] = buildKey;
      headers.cookie = `upl_build=${encodeURIComponent(buildKey)}`;
    }
    try {
      const { response, text } = await requestText(
        publishUrl,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ slug, buildId, version: buildVersion }),
        },
        120000,
      );
      let payload = null;
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
      if (response.status !== 200 || !payload?.ok) {
        fail("publish-details", `status=${response.status} error=${payload?.error?.code || "publish failed"} url=${publishUrl}`);
      } else {
        siteAddress = String(payload?.site?.address || payload?.address || "").replace(/\/+$/, "");
        const details = parseDetailsObject(payload.details, true);
        const value = `${details.value} site=${siteAddress || "missing"} note="this creates one real test site"`;
        const ok = details.pass && Boolean(siteAddress);
        emit(ok ? "PASS" : "FAIL", "publish-details", value);
      }
    } catch (error) {
      fail("publish-details", `error=${error?.name || "network"} url=${publishUrl}`);
    }
  }

  // 6. Forbidden compliance claims on every live page.
  for (const pagePath of [...LIVE_PAGES, RESULT_PAGE]) {
    const page = pagePath === RESULT_PAGE ? resultPage : live.get(pagePath);
    if (!page || page.status !== 200 || !page.text) {
      const status = page ? page.status || "network" : "missing";
      skip(`forbidden ${pagePath}`, `reason=page not loaded status=${status}`);
      continue;
    }
    const check = parseForbiddenStrings(pagePath, page.text);
    emit(check.pass ? "PASS" : "FAIL", `forbidden ${pagePath}`, check.value);
  }

  // 7 and 8. The built test site.
  const siteChecks = ["sitemap", "robots", "not-found", "canonical", "footer-impressum", "footer-datenschutz", "site-description"];
  if (!siteAddress) {
    for (const name of siteChecks) skip(name, "reason=no published test site address");
  } else {
    const siteRoot = `${siteAddress}/`;
    let sitemapUrls = [];

    // sitemap.xml
    const sitemapUrl = `${siteAddress}/sitemap.xml`;
    try {
      const { response, text } = await requestText(sitemapUrl, { headers: { accept: "application/xml,text/xml" } });
      if (response.status !== 200) {
        fail("sitemap", `status=${response.status} url=${sitemapUrl}`);
      } else {
        const parsed = parseSitemapXml(text);
        sitemapUrls = parsed.urls.map((item) => {
          try {
            return new URL(item, siteRoot).href;
          } catch {
            return item;
          }
        });
        emit(parsed.pass ? "PASS" : "FAIL", "sitemap", `url=${sitemapUrl} status=200 ${parsed.value}`);
      }
    } catch (error) {
      fail("sitemap", `error=${error?.name || "network"} url=${sitemapUrl}`);
    }

    // robots.txt
    const robotsUrl = `${siteAddress}/robots.txt`;
    try {
      const { response, text } = await requestText(robotsUrl, { headers: { accept: "text/plain" } });
      if (response.status !== 200) {
        fail("robots", `status=${response.status} url=${robotsUrl}`);
      } else {
        const parsed = parseRobotsTxt(text, siteAddress);
        emit(parsed.pass ? "PASS" : "FAIL", "robots", `url=${robotsUrl} status=200 ${parsed.value}`);
      }
    } catch (error) {
      fail("robots", `error=${error?.name || "network"} url=${robotsUrl}`);
    }

    // real 404 page
    const missingUrl = `${siteAddress}/live-check-missing-page-${Date.now().toString(36)}`;
    try {
      const { response, text } = await requestText(missingUrl, { headers: { accept: "text/html" } });
      const contentType = response.headers.get("content-type") || "";
      const parsed = parseNotFoundPage(response.status, text, contentType);
      emit(parsed.pass ? "PASS" : "FAIL", "not-found", `url=${missingUrl} ${parsed.value}`);
    } catch (error) {
      fail("not-found", `error=${error?.name || "network"} url=${missingUrl}`);
    }

    // canonical on every page listed in the sitemap
    if (!sitemapUrls.length) {
      skip("canonical", "reason=no pages in sitemap");
    } else {
      const missing = [];
      for (const pageUrl of sitemapUrls) {
        try {
          const { response, text } = await requestText(pageUrl, { headers: { accept: "text/html" } });
          if (response.status !== 200) {
            missing.push(`${pageUrl} (status=${response.status})`);
            continue;
          }
          const parsed = parseCanonicalHtml(text);
          if (!parsed.pass) missing.push(`${pageUrl} (${parsed.value})`);
        } catch (error) {
          missing.push(`${pageUrl} (error=${error?.name || "network"})`);
        }
      }
      if (missing.length) {
        fail("canonical", `missing=${missing.join(" | ")}`);
      } else {
        pass("canonical", `pages=${sitemapUrls.length}/${sitemapUrls.length} all have one canonical`);
      }
    }

    // footer links open this site's own impressum and datenschutz
    let homeHtml = "";
    const homeUrl = `${siteAddress}/`;
    try {
      const { response, text } = await requestText(homeUrl, { headers: { accept: "text/html" } });
      if (response.status === 200) homeHtml = text;
    } catch {
      homeHtml = "";
    }
    const footerLinks = parseFooterLinks(homeHtml, siteAddress);
    for (const kind of ["impressum", "datenschutz"]) {
      const name = `footer-${kind}`;
      const link = footerLinks[kind];
      if (!link.url) {
        fail(name, `footer link=${link.href || "missing"} url=${homeUrl}`);
        continue;
      }
      try {
        const { response, text } = await requestText(link.url, { headers: { accept: "text/html" } });
        const parsed = parseFooterTargetPage(kind, response.status, text);
        emit(parsed.pass ? "PASS" : "FAIL", name, `url=${link.url} ${parsed.value}`);
      } catch (error) {
        fail(name, `error=${error?.name || "network"} url=${link.url}`);
      }
    }

    // 8. page description carries the brief's hours and street
    if (!homeHtml) {
      skip("site-description", `reason=${homeUrl} did not load with status 200`);
    } else {
      const description = parseSiteDescription(homeHtml, { hours: TEST_HOURS, street: TEST_STREET });
      emit(description.pass ? "PASS" : "FAIL", "site-description", description.value);
    }
  }

  return { lines, exitCode: failures > 0 ? 1 : skips > 0 ? 2 : 0, failures, skips };
}

const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  const baseArg = process.argv[2] || "";
  if (!baseArg) {
    console.error("Usage: tools/check-uplift-live.sh <live-base-url>");
    process.exitCode = 2;
  } else {
    runLiveChecks(baseArg)
      .then((result) => {
        process.exitCode = result.exitCode;
      })
      .catch((error) => {
        console.error(`FAIL run-live-checks error=${error?.name || "unknown"}`);
        process.exitCode = 1;
      });
  }
}
