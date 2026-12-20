// Uplift — faster builds. These checks hold the parallel waits, the stable
// prompt cache prefix, the smaller repair payload and byte-identical output.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { upgradeWithAi, clearUpgradeCache, buildWritePrompt, buildRepairPrompt, extractFacts } from "../shared/ai.js";
import { buildSectionsPrompt } from "../shared/sections.js";
import { MODEL_PROMPT_PREFIX } from "../shared/design-system.js";
import { handleBuild } from "../shared/build.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const sha = (value) => createHash("sha256").update(String(value)).digest("hex");
const commonPrefix = (a, b) => {
  let index = 0;
  while (index < a.length && index < b.length && a[index] === b[index]) index += 1;
  return index;
};

const SOURCE = `<!doctype html><html lang="de"><head><title>Bäckerei Sommer in Leipzig — frisches Brot</title><meta name="description" content="Frische Brötchen, Kuchen und Brot aus der eigenen Backstube in Leipzig. Kommen Sie vorbei, wir freuen uns auf Sie."><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><header><a href="/"><img src="https://baeckerei-sommer.de/bilder/logo.png" alt="Bäckerei Sommer Logo" width="180" height="60"></a><nav><a href="/sortiment">Sortiment</a><a href="/kontakt">Kontakt</a></nav></header><main><h1>Bäckerei Sommer</h1><p>Seit 1987 backen wir jeden Morgen frisches Brot und Brötchen in unserer eigenen Backstube in Leipzig. Wir arbeiten mit Mehl aus der Region, ohne Zusatzstoffe und mit viel Zeit für den Teig.</p><h2>Unser Sortiment</h2><p>Jeden Tag frisch: Sauerteigbrot, Körnerbrötchen, Croissants, Streuselkuchen und Saisontorten.</p><ul><li>Sauerteigbrot 4,50 €</li><li>Nusskuchen 12,00 €</li></ul><h2>Öffnungszeiten</h2><p>Mo–Fr 9:00–18:00</p><p>Sa 9:00–13:00</p><h2>So finden Sie uns</h2><p>Lindenstraße 14, 04105 Leipzig</p><img src="https://baeckerei-sommer.de/bilder/backstube.jpg" alt="Unsere Backstube" width="800" height="600"><h2>Kontakt</h2><p>Rufen Sie uns an unter +49 341 555 1234 oder schreiben Sie an hallo@baeckerei-sommer.de.</p><a href="tel:+493415551234">+49 341 555 1234</a><a href="mailto:hallo@baeckerei-sommer.de">hallo@baeckerei-sommer.de</a></main></body></html>`;
const URL_BASE = "https://baeckerei-sommer.de/";

function goodPage() {
  return `<!doctype html>
<html lang="de">
<head>
<title>Bäckerei Sommer — frisches Brot aus Leipzig</title>
<meta name="description" content="Frische Brötchen, Kuchen und Brot aus der eigenen Backstube in Leipzig. Kommen Sie vorbei, wir freuen uns auf Sie.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
:root{--bg:#fbf6ec;--ink:#241a12;--accent:#a4531f}
body{margin:0;background:var(--bg);color:var(--ink);font-family:system-ui,sans-serif;line-height:1.6}
.wrap{max-width:1080px;margin:auto;padding:0 20px}
img{max-width:100%;height:auto}
h1{font-size:clamp(2.6rem,8vw,5rem);letter-spacing:-.03em;line-height:1;margin:0 0 18px}
h2{font-size:clamp(1.5rem,4vw,2.3rem);margin:0 0 10px}
.btn{display:inline-block;min-height:52px;padding:14px 24px;background:var(--accent);color:#fff;border-radius:999px;text-decoration:none;font-weight:700}
</style>
</head>
<body>
<header class="wrap"><img src="https://baeckerei-sommer.de/bilder/logo.png" alt="Bäckerei Sommer Logo" width="180" height="60"><nav><a href="https://baeckerei-sommer.de/sortiment">Sortiment</a><a href="https://baeckerei-sommer.de/kontakt">Kontakt</a></nav></header>
<main class="wrap">
<h1>Bäckerei Sommer</h1>
<p>Seit 1987 backen wir jeden Morgen frisches Brot und Brötchen in unserer eigenen Backstube in Leipzig. Wir arbeiten mit Mehl aus der Region, ohne Zusatzstoffe und mit viel Zeit für den Teig.</p>
<p>Unser Sortiment reicht vom klassischen Sauerteigbrot über Körnerbrötchen bis zu Kuchen und Torten für Geburtstage und Feiern. Auf Wunsch backen wir auch nach Ihrem Rezept.</p>
<h2>Unser Sortiment</h2>
<p>Jeden Tag frisch: Sauerteigbrot, Körnerbrötchen, Croissants, Streuselkuchen und Saisontorten. Für Feiern nehmen wir gern Ihre Bestellung an, bitte zwei Tage vorher.</p>
<ul><li>Sauerteigbrot 4,50 €</li><li>Nusskuchen 12,00 €</li></ul>
<h2>So finden Sie uns</h2>
<p>Lindenstraße 14, 04105 Leipzig</p>
<img src="https://baeckerei-sommer.de/bilder/backstube.jpg" alt="Unsere Backstube" width="800" height="600">
<h2>Kontakt</h2>
<p>Rufen Sie uns an unter +49 341 555 1234 oder schreiben Sie an hallo@baeckerei-sommer.de. Wir antworten meist am selben Tag.</p>
<p>Ob Geburtstag, Hochzeit oder Firmenfeier: Wir beraten Sie gern und finden die passende Torte für Ihren Anlass.</p>
<a class="btn" href="tel:+493415551234">+49 341 555 1234</a>
<a href="mailto:hallo@baeckerei-sommer.de">hallo@baeckerei-sommer.de</a>
</main>
<footer class="wrap"><p>Bäckerei Sommer, Lindenstraße 14, 04105 Leipzig.</p></footer>
</body>
</html>`;
}

test("the upgrade fixture keeps byte-identical output and skips known image fetches", async () => {
  clearUpgradeCache();
  const prompts = [];
  const kinds = [];
  let imageFetches = 0;
  const result = await upgradeWithAi({
    html: SOURCE,
    url: URL_BASE,
    finalUrl: URL_BASE,
    fetchImpl: async () => {
      imageFetches += 1;
      await sleep(10);
      return new Response("no", { status: 404 });
    },
    callModel: async (prompt, meta) => {
      prompts.push({ kind: meta.kind, prompt });
      kinds.push(meta.kind);
      if (meta.kind === "sections") return JSON.stringify({ sections: [] });
      if (meta.kind === "write") {
        return goodPage()
          .replace("<h2>Unser Sortiment</h2>", "")
          .replace("Unser Sortiment reicht vom klassischen Sauerteigbrot über Körnerbrötchen bis zu Kuchen und Torten für Geburtstage und Feiern. Auf Wunsch backen wir auch nach Ihrem Rezept.", "");
      }
      return JSON.stringify({ html: "<section><h2>Unser Sortiment</h2><p>Unser Sortiment reicht vom klassischen Sauerteigbrot über Körnerbrötchen bis zu Kuchen und Torten für Geburtstage und Feiern. Auf Wunsch backen wir auch nach Ihrem Rezept.</p></section>" });
    },
  });
  assert.equal(result.mode, "ai");
  assert.equal(result.repairs, 1);
  assert.deepEqual(kinds, ["sections", "write", "repair"]);
  assert.equal(imageFetches, 0, "known width and height need no image fetch");
  assert.equal(sha(result.html), "faa05e0c0dc5d59c1cfa9015a75f54508fde00221982dc22b005d84a0b53cc20");
  const repairPrompt = prompts.find((item) => item.kind === "repair")?.prompt || "";
  assert.ok(repairPrompt.length < 5000, `repair prompt is ${repairPrompt.length} bytes`);
  assert.match(repairPrompt, /Existing classes:/);
  assert.match(repairPrompt, /Unser Sortiment/);
});

test("build checks overlap and the copy system prompt is identical across languages", async (t) => {
  // The generated accessibility statement carries today's date; freeze it so
  // the byte-identical hashes do not change when the clock passes midnight.
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-19T12:00:00.000Z") });
  let active = 0;
  let maxActive = 0;
  let settingsCalls = 0;
  const modelBodies = [];
  const response = (payload, status = 200) => new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });
  const work = async (ms, fn) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    try {
      await sleep(ms);
      return fn();
    } finally {
      active -= 1;
    }
  };
  const fetchImpl = async (input, init = {}) => {
    const url = new URL(String(input));
    const method = (init.method || "GET").toUpperCase();
    if (url.pathname.endsWith("/auth/v1/user")) return work(60, () => response({ id: "owner-1" }));
    if (url.pathname.endsWith("/rest/v1/upl_settings")) {
      settingsCalls += 1;
      return work(45, () => response([{ free_site_limit: 5 }]));
    }
    if (url.hostname.includes("generativelanguage.googleapis.com")) {
      modelBodies.push(JSON.parse(init.body));
      return work(40, () => response({
        candidates: [{ content: { parts: [{ text: JSON.stringify({ headline: "Frisches Brot in Leipzig", lede: "Frische Brötchen und Brot aus der eigenen Backstube in Leipzig, jeden Morgen." }) }] } }],
      }));
    }
    if (url.pathname.endsWith("/rest/v1/upl_builds")) {
      if (method === "POST") {
        return work(30, () => response([{ id: "build-1", created_at: new Date().toISOString(), ...JSON.parse(init.body || "{}") }], 201));
      }
      if (url.search.includes("select=id")) return work(45, () => response([]));
      if (url.search.includes("select=build_key")) return work(45, () => response([]));
      if (url.search.includes("order=created_at.desc")) return work(45, () => response([]));
      return work(20, () => response([]));
    }
    return response("not found", 404);
  };
  const ENV = { SUPABASE_URL: "https://project.test", SUPABASE_SERVICE_ROLE_KEY: "service", SUPABASE_ANON_KEY: "anon", GEMINI_API_KEY: "test-key" };
  const request = (lang) => new Request("https://project.test/functions/v1/upl-build?action=build", {
    method: "POST",
    headers: { origin: "https://uplift-nro00c.freebuff.site", "x-forwarded-for": "203.0.113.7", "content-type": "application/json", authorization: "Bearer good" },
    body: JSON.stringify({
      brief: lang === "de" ? "eine Bäckerei in Leipzig, dunkles Brot, geöffnet 6:30 bis 18:00" : "a bakery in Leipzig, dark bread, open 6:30 to 18:00",
      style: "brand",
      language: lang,
      seed: "#9a6828",
      salt: "piece37-fixture",
    }),
  });
  const [first, second] = await Promise.all([
    handleBuild(request("de"), { env: ENV, fetch: fetchImpl }),
    handleBuild(request("en"), { env: ENV, fetch: fetchImpl }),
  ]);
  const firstPayload = await first.json();
  const secondPayload = await second.json();
  assert.equal(firstPayload.ok, true);
  assert.equal(secondPayload.ok, true);
  assert.ok(maxActive >= 3, `expected parallel lookups, max active was ${maxActive}`);
  assert.equal(settingsCalls, 2, "one settings read per owner build");
  assert.equal(modelBodies.length, 2);
  const systems = modelBodies.map((body) => body.systemInstruction?.parts?.[0]?.text || "");
  assert.equal(systems[0], systems[1]);
  assert.equal(commonPrefix(systems[0], systems[1]), Buffer.byteLength(systems[0]));
  assert.ok(Buffer.byteLength(systems[0]) > 400);
  const users = modelBodies.map((body) => body.contents?.[0]?.parts?.[0]?.text || "");
  assert.match(users[0], /^Write in German\./);
  assert.match(users[1], /^Write in English\./);
  assert.equal(sha(JSON.stringify([firstPayload.build.files, secondPayload.build.files])), "e8f670d2d020b17199f74c414cc7b746f57fbdbfb889ca6ba35e300f38b5a978");
  assert.equal(sha(firstPayload.build.files["index.html"]), "d8e65272d006f8a076394daf4acfa348924b180d6c2013d5ce0012cf003b4855");
});

test("all model prompts share a stable prefix and the repair call sends only relevant fragments", () => {
  const facts = extractFacts(SOURCE, URL_BASE, URL_BASE);
  const writeA = buildWritePrompt(facts, { style: "brand", answers: { colours: "keep", tone: "calm", lang: "de" } });
  const writeB = buildWritePrompt(facts, { style: "neon", answers: { colours: "new", tone: "bold", lang: "de", brief: "Andere Richtung" } });
  const sections = buildSectionsPrompt(facts, { style: "brand" });
  assert.ok(writeA.startsWith(MODEL_PROMPT_PREFIX));
  assert.ok(writeB.startsWith(MODEL_PROMPT_PREFIX));
  assert.ok(sections.startsWith(MODEL_PROMPT_PREFIX));
  assert.ok(commonPrefix(writeA, writeB) >= Buffer.byteLength(MODEL_PROMPT_PREFIX));
  assert.doesNotMatch(writeA, /\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/);
  assert.doesNotMatch(writeA, /\b(?:Math\.random|[0-9a-f]{24,})\b/);

  const marker = "UNCHANGED-MIDDLE-" + "m".repeat(120);
  const huge = `<!doctype html><html><head><style>:root{--ink:#111}.wrap{max-width:1080px}.offer-grid{display:grid}.btn{min-height:52px}</style></head><body><header class="wrap"><h1>Bäckerei</h1></header><main class="wrap"><section class="offer-grid"><h2>Unser Sortiment</h2></section><p>${" filler".repeat(3000)}${marker}${" filler".repeat(4000)}</p></main><footer class="wrap">Kontakt</footer></body></html>`;
  const repair = buildRepairPrompt(facts, [{ kind: "heading", value: "Öffnungszeiten", label: 'heading "Öffnungszeiten"' }], { findings: [{ title: "Hero is short" }] }, huge, { style: "brand" });
  assert.ok(repair.startsWith(MODEL_PROMPT_PREFIX));
  assert.equal(repair.includes(marker), false, "the unchanged middle of the page is not resent");
  assert.ok(repair.length < 5000, `repair prompt is ${repair.length} bytes`);
  assert.match(repair, /heading "Öffnungszeiten"/);
  assert.match(repair, /Hero is short/);
  assert.match(repair, /offer-grid/);
  assert.match(repair, /Unser Sortiment/);
});

test("the job start and Gemini fallback are arranged to avoid serial waits", async () => {
  const jobSource = await readFile("supabase/functions/upl-upgrade-job/index.ts", "utf8");
  const start = jobSource.slice(jobSource.indexOf('if (action === "start")'), jobSource.indexOf("const id = typeof body?.jobId"));
  assert.match(start, /const pageTask = fetchPage\(checked\.url\);\s*pageTask\.catch\(\(\) => \{\}\);/);
  assert.ok(start.indexOf("fetchPage(checked.url)") < start.indexOf("await createJob"), "page fetch starts before the job insert is awaited");
  const handler = await readFile("supabase/functions/upl-upgrade/handler.ts", "utf8");
  const call = handler.slice(handler.indexOf("async function callGemini("), handler.indexOf("async function callOpenAi("));
  assert.ok(call.indexOf("for (const model of models)") < call.indexOf("discoverGeminiModels(key, signal)"), "known models run before model discovery");
  assert.match(handler, /if \(!discoveryPromise\)/);
});
