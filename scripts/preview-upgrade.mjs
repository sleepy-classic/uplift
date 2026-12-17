// Build three real preview pages from the upgrade builder, plus the payloads
// the result page needs for a form run with mocked endpoints.
import { mkdir, writeFile } from "node:fs/promises";
import { analyzeHtml } from "../shared/audit.js";
import { buildBeforePreview, buildUpgradeReport } from "../shared/upgrade.js";
import { detectFeatures } from "../shared/features.js";

const BASE = "/preview/";
const URL = "https://baeckerei-sommer.de/";
const SOURCE = `<!doctype html>
<html lang="de">
<head>
  <title>Bäckerei Sommer in Leipzig — frisches Brot</title>
  <meta name="description" content="Frische Brötchen, Kuchen und Brot aus der eigenen Backstube in Leipzig. Kommen Sie vorbei, wir freuen uns auf Sie.">
  <meta name="theme-color" content="#8a4b2a">
</head>
<body>
  <header>
    <img src="${BASE}logo.svg" alt="Bäckerei Sommer Logo" width="180" height="60">
    <nav><a href="/sortiment">Sortiment</a><a href="/kontakt">Kontakt</a><a href="https://example.org">Partner</a></nav>
  </header>
  <main>
    <h1>Bäckerei Sommer</h1>
    <p>Seit 1987 backen wir jeden Morgen frisches Brot und Brötchen in unserer eigenen Backstube in Leipzig. Wir arbeiten mit Mehl aus der Region, ohne Zusatzstoffe und mit viel Zeit für den Teig.</p>
    <h2>Unser Sortiment</h2>
    <p>Jeden Tag frisch: Sauerteigbrot, Körnerbrötchen, Croissants, Streuselkuchen und Saisontorten. Im Shop können Sie Brot vorbestellen.</p>
    <ul><li>Sauerteigbrot 4,50 €</li><li>Nusskuchen 12,00 €</li><li>Körnerbrötchen 0,80 €</li></ul>
    <h2>Öffnungszeiten</h2>
    <p>Mo–Fr 9:00–18:00</p>
    <p>Sa 9:00–13:00</p>
    <h2>So finden Sie uns</h2>
    <p>Lindenstraße 14, 04105 Leipzig</p>
    <img src="${BASE}bread.svg" alt="Frisches Brot auf dem Tisch" width="800" height="600">
    <img src="${BASE}shop.svg" alt="Unser Laden von innen" width="800" height="600">
    <div class="gallery"><img src="${BASE}team.svg" alt="Unser Team in der Backstube" width="600" height="400"></div>
    <h2>Termin und Kontakt</h2>
    <p>Buchen Sie einen Termin für Ihre Torte oder schreiben Sie uns. Rufen Sie uns an unter +49 341 555 1234 oder schreiben Sie an hallo@baeckerei-sommer.de.</p>
    <a href="tel:+493415551234">+49 341 555 1234</a>
    <a href="mailto:hallo@baeckerei-sommer.de">hallo@baeckerei-sommer.de</a>
    <div class="tabs" role="tablist"><button role="tab">Angebot</button></div>
    <div class="settings">Einstellungen</div>
    <div class="blog">News aus der Backstube</div>
    <audio controls src="${BASE}musik.wav"></audio>
    <form action="/kontakt" method="post">
      <label for="mail">E-Mail</label><input id="mail" type="email" name="email">
      <label for="search">Suche</label><input id="search" type="search" name="q">
      <label for="filter">Filter</label><select id="filter" name="filter"><option>Brot</option></select>
    </form>
  </main>
</body>
</html>`;

const VARIANTS = {
  keep: {
    colours: "keep",
    visuals: "keep",
    features: ["contact", "prices", "hours", "gallery"],
    tone: "calm",
    lang: "de",
    brief: "",
  },
  "new-shop": {
    colours: "new",
    visuals: "keep",
    features: ["contact", "prices", "shop", "hours", "gallery", "settings"],
    tone: "bold",
    lang: "de",
    brief: "Ein moderner Shop mit klaren Preisen, großen Bildern und einem einfachen Bestellweg.",
  },
  free: {
    colours: "keep",
    visuals: "keep",
    features: [],
    tone: "playful",
    lang: "de",
    brief: "Eine warme Bäckerseite mit großen Bildern, klaren Preisen und einem einfachen Kontaktweg.",
  },
};

await mkdir("docs/preview", { recursive: true });
const payloads = {};
const localize = (html) => String(html).replaceAll("https://baeckerei-sommer.de/preview/", "/preview/");
const PREVIEW_HEAD = `<script type="speculationrules">
{
  "prefetch": [
    {
      "where": {
        "and": [
          {
            "selector_matches": "a:not([data-no-prefetch]):not([download]):not([target=\"_blank\" i]), area:not([data-no-prefetch]):not([download]):not([target=\"_blank\" i])"
          },
          {
            "href_matches": "/*"
          },
          {
            "not": {
              "href_matches": [
                "/account*",
                "/owner*",
                "/signin*",
                "/logout*",
                "/api*",
                "/s",
                "/s/*",
                "/publish/api*",
                "/build/api*",
                "/wall/api*",
                "/numbers/api*",
                "/auth/*",
                "/*logout*",
                "/waitlist/confirm*",
                "/*confirm=*",
                "/share/*",
                "/edit/*",
                "/*token=*"
              ]
            }
          }
        ]
      },
      "eagerness": "conservative"
    },
    {
      "where": {
        "and": [
          {
            "selector_matches": "a:not([data-no-prefetch]):not([download]):not([target=\"_blank\" i]), area:not([data-no-prefetch]):not([download]):not([target=\"_blank\" i])"
          },
          {
            "href_matches": [
              "/",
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
              "/numbers"
            ]
          },
          {
            "not": {
              "href_matches": [
                "/account*",
                "/owner*",
                "/signin*",
                "/logout*",
                "/api*",
                "/s",
                "/s/*",
                "/publish/api*",
                "/build/api*",
                "/wall/api*",
                "/numbers/api*",
                "/auth/*",
                "/*logout*",
                "/waitlist/confirm*",
                "/*confirm=*",
                "/share/*",
                "/edit/*",
                "/*token=*"
              ]
            }
          }
        ]
      },
      "eagerness": "moderate"
    }
  ]
}
</script>
<meta property="og:image" content="https://uplift-nro00c.freebuff.site/assets/og/home.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Bäckerei Sommer in Leipzig — frisches Brot">
<meta name="twitter:card" content="summary_large_image">`;
const withPreviewHead = (html) => String(html).replace("</head>", `${PREVIEW_HEAD}\n</head>`);
for (const [name, answers] of Object.entries(VARIANTS)) {
  const report = buildUpgradeReport({ html: SOURCE, url: URL, answers });
  const html = withPreviewHead(localize(report.html));
  await writeFile(`docs/preview/${name}.html`, html, "utf8");
  payloads[name] = {
    ok: true,
    url: URL,
    finalUrl: URL,
    host: "baeckerei-sommer.de",
    engine: html.includes("data-style") ? "rules" : "rules",
    engineDetail: "rules",
    mode: "rules",
    version: "1.40.0",
    style: "brand",
    checkedAt: new Date().toISOString(),
    cached: false,
    html,
    beforeHtml: withPreviewHead(localize(buildBeforePreview(SOURCE, URL))),
    changes: report.changes,
    scoreBefore: report.scoreBefore,
    scoreAfter: report.scoreAfter,
    brand: report.brand,
    identity: null,
    answers: report.answers,
    features: report.features,
    widgets: [],
    kept: report.kept,
    keptText: report.keptText,
    imagesKept: report.imagesKept,
    imagesTotal: report.imagesTotal,
    note: "",
    caps: null,
    quality: { score: report.scoreAfter, fitsPhone: true, javascriptOff: true, fast: true, loadMs: 900 },
    repairs: 0,
    modelCalls: 0,
    takesMs: 0,
  };
  const bytes = new TextEncoder().encode(html).length;
  const sections = (html.match(/<section class="sec"/g) || []).length;
  console.log(`${name}: ${bytes} bytes, ${sections} sections, features ${report.features.kept}/${report.features.total}`);
  for (const check of report.features.checks.filter((item) => !item.ok)) console.log(`  missing: ${check.kind}`);
}

const report = analyzeHtml(SOURCE, { url: URL, finalUrl: URL });
const analyze = {
  ok: true,
  url: URL,
  finalUrl: URL,
  host: "baeckerei-sommer.de",
  checkedAt: new Date().toISOString(),
  cached: false,
  features: detectFeatures(SOURCE, URL),
  ...report,
};
await writeFile("docs/preview/payloads.json", JSON.stringify({ analyze, pages: payloads }, null, 2), "utf8");
console.log("wrote docs/preview/payloads.json");
