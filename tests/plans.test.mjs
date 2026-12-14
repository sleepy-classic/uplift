// Uplift 1.47.0 — plans, monthly limits, the pricing page and the badge.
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
  assert.match(js, /\n  de: \{/);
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
