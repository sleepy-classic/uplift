// Local preview only: serves docs/ and a fake /owner/api with known rows, so
// the owner room can be checked without the production owner key.
// Run: OWNER_PREVIEW_KEY=preview-key node scripts/owner-preview.mjs
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { badgePng } from "../shared/card.js";

const root = path.join(process.cwd(), "docs");
const port = Number(process.env.PORT) || 3020;
const key = process.env.OWNER_PREVIEW_KEY || "preview-key";
const cookie = "upl_owner=preview-session";

const styles = ["brand", "editorial", "studio", "warm", "clean"];
const recent = Array.from({ length: 10 }, (_, i) => ({
  host: `${["baeckerei-sommer", "dachdecker-innung", "elektro-meyer", "studio-feld", "cafe-nord", "atelier-licht", "hof-gruen", "werkstatt-ost", "salon-mitte", "druckerei-west"][i]}.de`,
  slug: `site-${i + 1}`,
  style: styles[i % styles.length],
  before: 60 + i,
  after: 88 + (i % 7),
  publishedAt: new Date(Date.UTC(2026, 11, 10 - i, 9, 0, 0)).toISOString(),
}));
const daily = [
  { date: "2026-12-04", upgrades: 2, publishes: 1 },
  { date: "2026-12-05", upgrades: 0, publishes: 0 },
  { date: "2026-12-06", upgrades: 3, publishes: 2 },
  { date: "2026-12-07", upgrades: 1, publishes: 0 },
  { date: "2026-12-08", upgrades: 4, publishes: 3 },
  { date: "2026-12-09", upgrades: 0, publishes: 1 },
  { date: "2026-12-10", upgrades: 1, publishes: 2 },
];
const room = {
  publishedAll: 42,
  publishedWeek: 6,
  publishedPrev: 2,
  upgradesWeek: 11,
  upgradesPrev: 7,
  signupsWeek: 9,
  signupsPrev: 12,
  freeUsed: 6,
  freeWeek: 2,
  freePrev: null,
  daily,
  recent,
};

function send(response, status, body, headers = {}) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers });
  response.end(JSON.stringify(body));
}

const badgeScores = {
  "baeckerei-sommer.de": 82,
  "dachdecker-innung.de": 67,
  "elektro-meyer.de": 41,
};

const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://127.0.0.1:${port}`);
  if (url.pathname === "/badge") {
    const host = (url.searchParams.get("host") || "").toLowerCase();
    const score = badgeScores[host];
    if (score === undefined) {
      response.writeHead(404, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
      response.end("No badge for that site.");
      return;
    }
    const png = badgePng(score);
    response.writeHead(200, {
      "content-type": "image/png",
      "content-length": String(png.length),
      "cache-control": "no-store",
      "x-uplift-card": "preview",
    });
    response.end(request.method === "HEAD" ? undefined : png);
    return;
  }
  if (url.pathname === "/owner/api") {
    const action = url.searchParams.get("action") || "";
    const signed = (request.headers.cookie || "").includes(cookie);
    if (action === "login" && request.method === "POST") {
      let body = {};
      try {
        body = JSON.parse(await new Promise((resolve) => {
          let data = "";
          request.on("data", (chunk) => (data += chunk));
          request.on("end", () => resolve(data));
        }));
      } catch {
        body = {};
      }
      if (body.key !== key) return send(response, 401, { ok: false, error: { code: "KEY", message: "That key is not right." } });
      return send(response, 200, { ok: true }, { "set-cookie": `${cookie}; HttpOnly; Path=/; SameSite=Lax` });
    }
    if (action === "session") {
      return signed ? send(response, 200, { ok: true }) : send(response, 401, { ok: false, error: { code: "SESSION", message: "Sign in first." } });
    }
    if (!signed) return send(response, 401, { ok: false, error: { code: "SESSION", message: "Sign in first." } });
    if (action === "dashboard") {
      return send(response, 200, {
        ok: true,
        stats: {},
        series: { checks: [], upgrades: [] },
        room,
        settings: { priceLine: "x", freeSiteLimit: 10, dailyCheckCap: 600, wallHeadline: "x" },
        generatedAt: "2026-12-10T12:00:00.000Z",
      });
    }
    if (action === "waitlist") {
      const rows = Array.from({ length: 25 }, (_, i) => ({
        email: `person${i + 1}@shop.de`,
        host: i % 3 ? `shop${i}.de` : null,
        source: i % 2 ? "result" : "landing",
        date: `2026-12-${String(10 - (i % 9)).padStart(2, "0")}T09:00:00.000Z`,
        contacted: false,
      }));
      return send(response, 200, { ok: true, rows, total: 137, page: 1, pages: 3 });
    }
    if (action === "best-build") {
      return send(response, 200, { ok: true, count: 8, top: { host: "baeckerei-sommer.de", before: 74, after: 97, gain: 23 }, builtAt: "2026-12-10T12:00:00.000Z" });
    }
    return send(response, 200, { ok: true, sites: [], links: [], taken: 0, freeSites: [] });
  }

  let file = url.pathname === "/" ? "/index.html" : url.pathname;
  if (!path.extname(file)) file += ".html";
  try {
    const body = await readFile(path.join(root, file));
    const type = file.endsWith(".css")
      ? "text/css"
      : file.endsWith(".js")
        ? "text/javascript"
        : file.endsWith(".svg")
          ? "image/svg+xml"
          : "text/html";
    response.writeHead(200, { "content-type": `${type}; charset=utf-8`, "cache-control": "no-store" });
    response.end(body);
  } catch {
    response.writeHead(404, { "content-type": "text/plain" });
    response.end("not found");
  }
});

server.listen(port, "0.0.0.0", () => console.log(`owner preview on ${port}`));
