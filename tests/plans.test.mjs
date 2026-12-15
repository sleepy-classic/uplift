// Uplift 1.49.0 — plans, monthly limits, the pricing page and the badge.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  CODE_PRICE,
  PLANS,
  canUse,
  limitReached,
  monthKey,
  normalizePlan,
  planLimit,
  researchChecklist,
  researchLinks,
  usageLine,
} from "../shared/plans.js";
import { credit } from "../shared/publish.js";
import { COPY as PRICING_COPY, LANGS as PRICING_LANGS } from "../docs/assets/js/pricing-copy.js";

const root = process.cwd();

async function read(file) {
  return readFile(path.join(root, file), "utf8");
}

test("the owner's prices and monthly limits are exact", () => {
  assert.equal(PLANS.free.price, 0);
  assert.equal(PLANS.premium.price, 24.99);
  assert.equal(PLANS.max.price, 49.99);
  assert.equal(CODE_PRICE, 19);
  assert.equal(planLimit("free"), 1);
  assert.equal(planLimit("premium"), 5);
  assert.equal(planLimit("max"), null);
  assert.equal(PLANS.premium.badge, false);
  assert.equal(PLANS.premium.code, true);
  assert.equal(PLANS.free.badge, true);
  assert.equal(PLANS.free.code, false);
  assert.equal(PLANS.max.research, true);
  assert.equal(PLANS.max.autoRebuild, true);
  assert.equal(PLANS.max.seats, 3);
});

test("an unknown plan is Free, never a higher plan by accident", () => {
  assert.equal(normalizePlan("MAX"), "max");
  assert.equal(normalizePlan("Premium"), "premium");
  assert.equal(normalizePlan("owner"), "free");
  assert.equal(normalizePlan(""), "free");
  assert.equal(normalizePlan(null), "free");
});

test("the limit line is one clear sentence with the way up", () => {
  assert.match(usageLine("free", 0, "en"), /Free: 0 of 1 upgrade/);
  assert.match(usageLine("free", 1, "en"), /1 of 1 upgrade used.*Premium gives you 5/);
  assert.match(usageLine("premium", 2, "en"), /2 of 5 upgrades/);
  assert.match(usageLine("premium", 5, "en"), /Max removes the limit/);
  assert.match(usageLine("max", 99, "en"), /unlimited/);
  assert.match(usageLine("free", 1, "de"), /Premium gibt Ihnen 5/);
  assert.equal(limitReached("free", 1), true);
  assert.equal(limitReached("free", 0), false);
  assert.equal(limitReached("premium", 5), true);
  assert.equal(limitReached("max", 500), false);
  assert.equal(canUse("free", "code"), false);
  assert.equal(canUse("premium", "code"), true);
  assert.equal(canUse("premium", "research"), false);
  assert.equal(canUse("max", "research"), true);
  assert.equal(canUse("max", "seats"), 3);
});

test("the month key is UTC and stable", () => {
  assert.equal(monthKey(new Date("2026-01-31T23:59:59Z")), "2026-01");
  assert.equal(monthKey("2026-12-01T00:00:00Z"), "2026-12");
});

test("the Max report has an industry checklist and three examples", async () => {
  for (const category of ["gastronomie", "handwerk", "friseur", "praxis", "shop"]) {
    assert.equal(researchChecklist(category, "en").length, 5);
    assert.equal(researchChecklist(category, "de").length, 5);
    const links = researchLinks(category, "en");
    assert.equal(links.length, 3);
    assert.ok(links.every((link) => /^https:\/\//.test(link.url)));
  }
  assert.match(await read("docs/design-library.md"), /## Gastronomie/);
  assert.match(await read("docs/design-library.md"), /## Shop/);
});

test("a Free page carries the badge and Premium and Max do not", () => {
  const page = "<!doctype html><html><body><footer><p>Small shop</p></footer></body></html>";
  const free = credit(page, "https://uplift.test", "en", "free");
  assert.match(free, /Made with Uplift/);
  const premium = credit(page, "https://uplift.test", "en", "premium");
  assert.doesNotMatch(premium, /Made with Uplift/);
  assert.match(premium, /Small shop/);
  const old = credit(page, "https://uplift.test", "de", "free");
  assert.match(old, /Gemacht mit Uplift/);
  const cleaned = credit(old, "https://uplift.test", "de", "premium");
  assert.doesNotMatch(cleaned, /Gemacht mit Uplift/);
});

test("the pricing page has three plans, the code line, the table and the FAQ", async () => {
  const html = await read("docs/pricing.html");
  assert.match(html, /24\.99/);
  assert.match(html, /49\.99/);
  assert.match(html, /19 €/);
  assert.match(html, /Best for a shop/);
  assert.match(html, /data-plan-card="free"/);
  assert.match(html, /data-plan-card="premium"/);
  assert.match(html, /data-plan-card="max"/);
  assert.match(html, /data-compare-table/);
  assert.match(html, /data-open-plan="premium"/);
  assert.match(html, /data-open-plan="max"/);
  assert.match(html, /data-plan-form/);
  for (const key of ["cancel", "refund", "site", "code", "hosting", "domain", "limit", "month"]) {
    assert.match(html, new RegExp(`faq\\.${key}\\.q`));
    assert.match(html, new RegExp(`faq\\.${key}\\.a`));
  }
  const css = await read("docs/assets/css/pricing.css");
  assert.match(css, /position:\s*sticky/);
  assert.match(css, /grid-template-columns:\s*1fr/);
  assert.match(css, /data-active-plan="premium"/);
  const js = await read("docs/assets/js/pricing.js");
  assert.match(js, /source:\s*"pricing"/);
  assert.match(js, /Plan: \$\{planName\}/);
  assert.match(js, /pricing-copy\.js\?v=/);
  const copyJs = await read("docs/assets/js/pricing-copy.js");
  for (const lang of ["de", "es", "fr", "tr"]) {
    assert.match(copyJs, new RegExp(`\\n  ${lang}: \\{`), `pricing copy has ${lang}`);
  }
  assert.equal((html.match(/data-lang-switch=/g) || []).length, 5, "pricing page has five language buttons");
});

test("the pricing page states the exact prices, limits and code ownership in all five languages", async () => {
  const html = await read("docs/pricing.html");
  assert.deepEqual(PRICING_LANGS, ["en", "de", "es", "fr", "tr"]);
  const keys = Object.keys(PRICING_COPY.en).sort();
  assert.equal(keys.length, 125);
  for (const lang of PRICING_LANGS) {
    assert.deepEqual(Object.keys(PRICING_COPY[lang]).sort(), keys, `${lang} has every pricing key`);
    assert.equal(PRICING_COPY[lang]["plan.free.name"], "Free");
    assert.equal(PRICING_COPY[lang]["plan.premium.name"], "Premium");
    assert.equal(PRICING_COPY[lang]["plan.max.name"], "Max");
    assert.equal(PRICING_COPY[lang]["plan.free.price"], "0 €");
    assert.equal(PRICING_COPY[lang]["code.title"].includes("19 €"), true, `${lang} keeps the 19 € code price`);
    assert.equal(PRICING_COPY[lang]["address.line"].includes("uplift-nro00c.freebuff.site/s/"), true, `${lang} names our real address`);
  }
  assert.equal(PRICING_COPY.en["plan.premium.price"], "24.99 €");
  assert.equal(PRICING_COPY.en["plan.max.price"], "49.99 €");
  assert.equal(PRICING_COPY.en["plan.free.cadence"], "forever");
  assert.equal(PRICING_COPY.en["plan.premium.cadence"], "a month");
  assert.equal(PRICING_COPY.en["plan.max.cadence"], "a month");
  assert.equal(PRICING_COPY.en["plan.free.under"], "Free forever, no card. The badge stays; the code comes with Premium.");
  assert.equal(PRICING_COPY.en["hero.title"], "Free to look.<br><em>19 EUR to keep the code.</em>");
  assert.equal(PRICING_COPY.en["code.title"], "The code for one site: 19 € once.");
  assert.equal(PRICING_COPY.en["code.lede"], "No subscription. You get the HTML file and keep it. The badge stays on this one.");
  assert.equal(PRICING_COPY.en["code.button"], "Ask for the code");
  assert.equal(PRICING_COPY.de["plan.premium.price"], "24,99 €");
  assert.equal(PRICING_COPY.de["plan.max.price"], "49,99 €");
  assert.equal(PRICING_COPY.de["plan.free.under"], "Dauerhaft kostenlos, keine Karte. Das Zeichen bleibt; den Code gibt es mit Premium.");
  assert.equal(PRICING_COPY.de["code.title"], "Der Code für eine Seite: einmalig 19 €.");
  const limits = {
    en: ["1 site a month", "5 sites a month", "Unlimited sites a month"],
    de: ["1 Website im Monat", "5 Websites im Monat", "Unbegrenzte Websites im Monat"],
    es: ["1 sitio al mes", "5 sitios al mes", "Sitios ilimitados al mes"],
    fr: ["1 site par mois", "5 sites par mois", "Sites illimités par mois"],
    tr: ["Ayda 1 site", "Ayda 5 site", "Ayda sınırsız site"],
  };
  for (const lang of PRICING_LANGS) {
    assert.deepEqual(
      [PRICING_COPY[lang]["plan.free.limit"], PRICING_COPY[lang]["plan.premium.limit"], PRICING_COPY[lang]["plan.max.limit"]],
      limits[lang],
      `${lang} limits match the plan numbers`,
    );
  }
  const keep = "You keep the code. The finished page is yours, as HTML and CSS you can host anywhere.";
  assert.equal(PRICING_COPY.en["plan.premium.keep"], keep);
  assert.equal(PRICING_COPY.en["plan.max.keep"], keep);
  assert.equal(PRICING_COPY.en["address.line"], "A free site lives on our own address at uplift-nro00c.freebuff.site/s/your-name. No plan adds a custom domain today.");
  assert.equal(PRICING_COPY.en["plan.max.5"], "Three team seats");
  assert.equal(PRICING_COPY.en["compare.domain"], "Custom domain");
  assert.equal(PRICING_COPY.en["faq.domain.q"], "Can I use my own domain?");
  assert.match(PRICING_COPY.en["faq.domain.a"], /uplift-nro00c\.freebuff\.site\/s\/your-name/);
  assert.match(PRICING_COPY.en["faq.domain.a"], /not built yet/);
  for (const lang of PRICING_LANGS) {
    assert.equal(PRICING_COPY[lang]["plan.premium.keep"].length > 20, true, `${lang} explains code ownership`);
    assert.equal(PRICING_COPY[lang]["plan.max.keep"].length > 20, true, `${lang} explains code ownership on Max`);
    assert.equal(PRICING_COPY[lang]["faq.domain.a"].includes("uplift-nro00c.freebuff.site/s/"), true, `${lang} FAQ names our address`);
  }
  assert.match(html, /data-copy="plan\.free\.limit">1 site a month</);
  assert.match(html, /data-copy="plan\.premium\.limit">5 sites a month</);
  assert.match(html, /data-copy="plan\.max\.limit">Unlimited sites a month</);
  assert.match(html, new RegExp(`data-copy="plan\\.premium\\.keep">${keep.replaceAll(".", "\\.")}<`));
  assert.match(html, new RegExp(`data-copy="plan\\.max\\.keep">${keep.replaceAll(".", "\\.")}<`));
  assert.match(html, /data-copy="address\.line">A free site lives on our own address at uplift-nro00c\.freebuff\.site\/s\/your-name\. No plan adds a custom domain today\.</);
  assert.doesNotMatch(html, /custom domain help|DNS records|point it at the page/i);
  assert.doesNotMatch(html, /data-copy="compare\.domain"[^\n]*data-copy="compare\.yes"/);
  assert.match(html, /data-copy="compare\.domain">Custom domain<.*data-plan-col="max" data-copy="compare\.no">No</);
});

test("the account and result pages show the plan and its limit", async () => {
  const account = await read("docs/account.html");
  const accountJs = await read("docs/assets/js/account.js");
  const result = await read("docs/result.html");
  const resultJs = await read("docs/assets/js/result.js");
  assert.match(account, /data-plan-card/);
  assert.match(account, /data-plan-line/);
  assert.match(accountJs, /upl_plan_usage/);
  assert.match(accountJs, /usageLine/);
  assert.match(result, /data-plan-line/);
  assert.match(result, /data-research/);
  assert.match(result, /data-code-note/);
  assert.match(resultJs, /researchChecklist/);
  assert.match(resultJs, /canUse\(state\.plan, "code"\)/);
  assert.match(resultJs, /plan_limit|upl_plan_usage/);
});

test("the worker serves /pricing and the migration counts the month", async () => {
  const worker = await read("worker/index.js");
  assert.match(worker, /url\.pathname === "\/pricing"/);
  assert.match(worker, /pricing\.html/);
  const sql = await read("supabase/migrations/0020_upl_plans.sql");
  assert.match(sql, /upgrade_count/);
  assert.match(sql, /upgrade_month/);
  assert.match(sql, /plan_limit/);
  assert.match(sql, /upl_plan_usage/);
  assert.match(sql, /upl_auto_rebuild_due/);
});
