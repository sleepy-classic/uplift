// Uplift — third-party guard tests.
// A built site must not load anything from another company before a click.
import test from "node:test";
import assert from "node:assert/strict";
import { handleBuild, createSite } from "../shared/build.js";
import {
  guardThirdParty,
  addThirdPartyPrivacyLine,
  scanThirdParty,
  ThirdPartyError,
  PRIVACY_LINE,
  PLAIN_LINE,
} from "../shared/third-party-guard.js";

const ENV = {
  SUPABASE_URL: "https://project.test",
  SUPABASE_SERVICE_ROLE_KEY: "service",
  SUPABASE_ANON_KEY: "anon",
};

function backend() {
  const store = { rows: [] };
  let sequence = 0;
  const json = (payload, status = 200) => new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
  const fetchImpl = async (url, init = {}) => {
    const target = new URL(url);
    const method = (init.method || "GET").toUpperCase();
    const body = init.body ? JSON.parse(init.body) : null;
    if (target.pathname.endsWith("/auth/v1/user")) return json({ id: "owner-1" });
    if (target.pathname.endsWith("/rest/v1/upl_waitlist")) return new Response("", { status: 200 });
    if (target.pathname.endsWith("/rest/v1/upl_builds")) {
      if (method === "POST") {
        sequence += 1;
        const row = { id: `build-${sequence}`, created_at: new Date().toISOString(), ...body };
        store.rows.push(row);
        return json([row], 201);
      }
      if (method === "DELETE") return new Response("", { status: 200 });
      return json(store.rows);
    }
    return new Response("not found", { status: 404 });
  };
  return { store, fetchImpl };
}

function buildRequest(body = {}) {
  return new Request("https://project.test/functions/v1/upl-build?action=build", {
    method: "POST",
    headers: { origin: "https://uplift-nro00c.freebuff.site", "x-forwarded-for": "203.0.113.9", "content-type": "application/json" },
    body: JSON.stringify({ style: "brand", language: "en", ...body }),
  });
}

function fixture(files) {
  return {
    "index.html": `<!doctype html><html lang="en"><head><title>Test</title></head><body>${files.html || "<p>Hello</p>"}</body></html>`,
    "datenschutz.html": `<!doctype html><html lang="en"><head><title>Privacy</title></head><body><main><section class="legal-card"><p>Privacy text.</p><p class="legal-note small muted">Generated note.</p></section></main></body></html>`,
    ...(files.css ? { "assets/style.css": files.css } : {}),
  };
}

test("a clean page with a clickable external link passes unchanged", () => {
  const files = fixture({ html: '<p><a href="https://www.google.com/maps/place/Leipzig">Open route</a></p>' });
  const before = JSON.stringify(files);
  const result = guardThirdParty(files, { lang: "en" });
  assert.equal(JSON.stringify(result.files), before, "clean files stay byte-for-byte unchanged");
  assert.deepEqual(result.report.findings, []);
  assert.equal(result.report.clean, true);
  assert.equal(result.report.plain.en, "Nothing loads from another company.");
  assert.equal(result.report.plain.de, "Nichts wird von einem anderen Unternehmen geladen.");
  assert.deepEqual(scanThirdParty(files).findings, []);
});

test("third-party fonts and CSS url() are detected and removed", () => {
  const files = fixture({
    css: '@font-face{font-family:"Remote";src:url(https://fonts.gstatic.com/s/remote.woff2) format("woff2")} body{background:url("https://cdn.example.com/paper.png")} a{color:red}',
  });
  const result = guardThirdParty(files, { lang: "en" });
  const css = result.files["assets/style.css"];
  assert.doesNotMatch(css, /fonts\.gstatic\.com|cdn\.example\.com/);
  assert.match(css, /a\{color:red\}/);
  assert.ok(result.report.hosts.includes("fonts.gstatic.com"));
  assert.ok(result.report.hosts.includes("cdn.example.com"));
  assert.equal(result.report.findings.find((item) => item.host === "fonts.gstatic.com").kind, "font");
  assert.equal(result.report.findings.find((item) => item.host === "cdn.example.com").kind, "css-url");
});

test("third-party preload and image tags are removed, and external stylesheet fails naming the host", () => {
  const preload = fixture({
    html: '<link rel="preload" href="https://fonts.example.com/font.woff2" as="font"><img src="https://images.example.com/a.jpg" alt="A"><p>Still here</p>',
  });
  const result = guardThirdParty(preload, { lang: "en" });
  assert.doesNotMatch(result.files["index.html"], /fonts\.example\.com|images\.example\.com/);
  assert.match(result.files["index.html"], /Still here/);
  assert.deepEqual(result.report.hosts.sort(), ["fonts.example.com", "images.example.com"]);

  assert.throws(
    () => guardThirdParty(fixture({ html: '<link rel="stylesheet" href="https://cdn.example.net/site.css">' })),
    (error) => error instanceof ThirdPartyError && error.host === "cdn.example.net" && /cdn\.example\.net/.test(error.message),
  );
});

test("external scripts, inline fetch and unknown iframes fail the build with the host named", () => {
  assert.throws(
    () => guardThirdParty(fixture({ html: '<script src="https://cdn.jsdelivr.net/npm/x.js"></script>' })),
    (error) => error instanceof ThirdPartyError && /cdn\.jsdelivr\.net/.test(error.message),
  );
  assert.throws(
    () => guardThirdParty(fixture({ html: '<script>fetch("https://api.example.org/collect")</script>' })),
    (error) => error instanceof ThirdPartyError && /api\.example\.org/.test(error.message),
  );
  assert.throws(
    () => guardThirdParty(fixture({ html: '<iframe src="https://booking.example.com/widget"></iframe>' })),
    (error) => error instanceof ThirdPartyError && /booking\.example\.com/.test(error.message),
  );
});

test("a Google Maps embed is replaced with a local static map and a clickable route link", () => {
  const files = fixture({
    html: '<iframe src="https://www.google.com/maps?q=Lindenstra%C3%9Fe%2014%2C%20Leipzig&amp;output=embed" title="Map"></iframe>',
  });
  const result = guardThirdParty(files, { lang: "en" });
  const html = result.files["index.html"];
  assert.doesNotMatch(html, /<iframe/);
  assert.doesNotMatch(html, /src="https:\/\//);
  assert.match(html, /class="static-embed static-embed--map"/);
  assert.match(html, /src="assets\/static-map\.svg"/);
  assert.match(html, /<a href="https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=Lindenstra%C3%9Fe%2014%2C%20Leipzig"/);
  assert.ok(result.files["assets/static-map.svg"].startsWith("<svg"));
  assert.doesNotMatch(result.files["assets/static-map.svg"], /<image|href="http/);
  assert.equal(result.report.findings[0].kind, "map");
  assert.equal(result.report.findings[0].action, "replaced");
  assert.match(result.report.plain.en, /static map/);
  assert.match(result.report.plain.en, /Nothing loads from another company/);
});

test("a YouTube embed is replaced with a local poster and a clickable watch link", () => {
  const files = fixture({
    html: '<iframe src="https://www.youtube.com/embed/aqz-KE-bpKQ" title="Video"></iframe>',
  });
  const result = guardThirdParty(files, { lang: "en" });
  const html = result.files["index.html"];
  assert.doesNotMatch(html, /<iframe/);
  assert.doesNotMatch(html, /src="https:\/\//);
  assert.match(html, /class="static-embed static-embed--video"/);
  assert.match(html, /src="assets\/video-poster\.svg"/);
  assert.match(html, /<a href="https:\/\/www\.youtube\.com\/watch\?v=aqz-KE-bpKQ"/);
  assert.ok(result.files["assets/video-poster.svg"].startsWith("<svg"));
  assert.equal(result.report.findings[0].kind, "video");
  assert.equal(result.report.findings[0].action, "replaced");
  assert.match(result.report.plain.en, /local poster/);
});

test("the privacy line is added only when the site is clean, in the site language", () => {
  const clean = fixture({ html: "<p>Hello</p>" });
  const cleanReport = guardThirdParty(clean, { lang: "en" }).report;
  const withLine = addThirdPartyPrivacyLine(clean, "en", cleanReport);
  assert.match(withLine["datenschutz.html"], /data-third-party-line/);
  assert.ok(withLine["datenschutz.html"].includes(PRIVACY_LINE.en));
  assert.equal((withLine["datenschutz.html"].match(/data-third-party-line/g) || []).length, 1);
  const again = addThirdPartyPrivacyLine(withLine, "en", cleanReport);
  assert.equal(again["datenschutz.html"], withLine["datenschutz.html"], "the line is never duplicated");

  const german = addThirdPartyPrivacyLine(clean, "de", cleanReport);
  assert.ok(german["datenschutz.html"].includes(PRIVACY_LINE.de));

  const dirtyReport = { ...cleanReport, clean: false };
  const untouched = addThirdPartyPrivacyLine(clean, "en", dirtyReport);
  assert.equal(untouched["datenschutz.html"], clean["datenschutz.html"]);
  assert.equal(untouched, clean);
  assert.equal(PLAIN_LINE.en, "Nothing loads from another company.");
});

test("map and video briefs build clean, record the report and show the plain result", async () => {
  const mapBrief = "A bakery in Leipzig with dark bread, open 6:30 to 18:00, show a map to Lindenstraße 14, 04105 Leipzig.";
  const videoBrief = "A bakery in Leipzig with dark bread, open 6:30 to 18:00, include a YouTube video https://www.youtube.com/watch?v=aqz-KE-bpKQ.";

  for (const [brief, kind] of [[mapBrief, "map"], [videoBrief, "video"]]) {
    const db = backend();
    const response = await handleBuild(buildRequest({ brief }), { env: ENV, fetch: db.fetchImpl });
    assert.equal(response.status, 200);
    const payload = await response.json();
    const row = db.store.rows[0];
    assert.ok(row.third_party, "the third-party report is stored with the build");
    assert.equal(row.third_party.clean, true);
    assert.equal(row.third_party.findings[0].kind, kind);
    assert.equal(payload.build.thirdParty.findings[0].kind, kind);
    assert.match(payload.build.thirdParty.plain.en, /Nothing loads from another company/);

    const html = payload.build.files["index.html"];
    assert.doesNotMatch(html, /<iframe/);
    assert.doesNotMatch(html, /src="https:\/\//);
    assert.doesNotMatch(payload.build.files["assets/style.css"], /url\(\s*["']?https?:/);
    assert.match(payload.build.files["datenschutz.html"], new RegExp(PRIVACY_LINE.en.replace(/[.]/g, "\\.")));
    if (kind === "map") {
      assert.match(html, /static-embed--map/);
      assert.match(html, /<a href="https:\/\/www\.google\.com\/maps\/search/);
      assert.ok(payload.build.files["assets/static-map.svg"]);
    } else {
      assert.match(html, /static-embed--video/);
      assert.match(html, /<a href="https:\/\/www\.youtube\.com\/watch\?v=aqz-KE-bpKQ"/);
      assert.ok(payload.build.files["assets/video-poster.svg"]);
    }
  }
});

test("a normal brief with no map or video also gets the clean line and privacy line", async () => {
  const db = backend();
  const response = await handleBuild(buildRequest({ brief: "A bakery in Leipzig with dark bread, open 6:30 to 18:00." }), { env: ENV, fetch: db.fetchImpl });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.build.thirdParty.clean, true);
  assert.deepEqual(payload.build.thirdParty.findings, []);
  assert.equal(payload.build.thirdParty.plain.en, "Nothing loads from another company.");
  assert.match(payload.build.files["datenschutz.html"], /data-third-party-line/);
  const fresh = createSite({ brief: "A bakery in Leipzig with dark bread, open 6:30 to 18:00.", style: "brand", language: "en" });
  assert.equal(fresh.score, 100);
});
