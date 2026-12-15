import { chromium } from "playwright";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const SITES = [
  { slug: "plain", url: "https://buxtonplumbers.co.uk/" },
  { slug: "template", url: "https://advancedplumbingca.com/" },
  { slug: "good", url: "https://bakeryonthewater.co.uk/" },
];
const dir = path.resolve("docs/proof13");
await mkdir(dir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });

for (const site of SITES) {
  await page.goto(site.url, { waitUntil: "load", timeout: 45000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(dir, `${site.slug}-before.png`) });
  await page.goto("file://" + path.join(dir, `${site.slug}-after.html`), { waitUntil: "load", timeout: 45000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(dir, `${site.slug}-after.png`) });

  const pair = path.join(dir, `${site.slug}.html`);
  await writeFile(pair, `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;background:#f2efe9;font:13px/1.4 system-ui}
  .row{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:8px 8px 0}
  figure{margin:0;background:#fff;border:1px solid #d8d2c6}
  figcaption{padding:5px 8px;background:#eae5db;font-weight:600}
  img{display:block;width:100%;height:auto}
  </style></head><body><div class="row">
  <figure><figcaption>Before — ${site.url}</figcaption><img src="${site.slug}-before.png"></figure>
  <figure><figcaption>After — Uplift rules engine</figcaption><img src="${site.slug}-after.png"></figure>
  </div></body></html>`);
  await page.goto("file://" + pair, { waitUntil: "load" });
  await page.screenshot({ path: path.join(dir, `${site.slug}-pair.png`) });
  console.log(site.slug, "ok");
}
await browser.close();
