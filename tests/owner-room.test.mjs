// Uplift — the owner room: the last-week change and the phone stack.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { barHeight, dayLabel, kpiList, weekChange } from "../docs/lib/owner-room.js";

const root = process.cwd();

test("the change against last week is a signed count", () => {
  assert.deepEqual(weekChange(12, 8), { delta: 4, text: "+4", dir: "up" });
  assert.deepEqual(weekChange(3, 8), { delta: -5, text: "-5", dir: "down" });
  assert.deepEqual(weekChange(5, 5), { delta: 0, text: "0", dir: "flat" });
});

test("no last week means a dash, not a made-up zero", () => {
  assert.equal(weekChange(9, null).text, "-");
  assert.equal(weekChange(9, undefined).text, "-");
  assert.equal(weekChange(9, "").text, "-");
  assert.equal(weekChange(9, Number.NaN).text, "-");
});

test("a quiet day keeps a zero-height bar", () => {
  assert.equal(barHeight(0, 5, 100), 0);
  assert.equal(barHeight(5, 5, 100), 100);
  assert.equal(barHeight(2, 0, 100), 0);
  assert.equal(barHeight(2, 8, 100), 25);
});

test("the four numbers keep their order and their previous week", () => {
  const rows = kpiList({
    publishedAll: 20,
    publishedWeek: 3,
    publishedPrev: 1,
    upgradesWeek: 7,
    upgradesPrev: 9,
    signupsWeek: 4,
    signupsPrev: null,
    freeUsed: 2,
    freeWeek: 1,
    freePrev: 2,
  });
  assert.deepEqual(rows.map((row) => row.key), ["published", "upgrades", "signups", "free"]);
  assert.equal(rows[0].value, 20);
  assert.equal(weekChange(rows[0].period, rows[0].previous).text, "+2");
  assert.equal(weekChange(rows[2].period ?? 0, rows[2].previous).text, "-");
});

test("the day label is short and stable", () => {
  assert.equal(dayLabel("2026-12-10"), "Thu 10");
  assert.equal(dayLabel(""), "");
});

test("the room stacks two by two on a phone and scrolls only the chart", async () => {
  const css = await readFile(path.join(root, "docs/assets/css/owner.css"), "utf8");
  const html = await readFile(path.join(root, "docs/owner.html"), "utf8");
  assert.match(css, /\.owner-kpis\s*\{[^}]*grid-template-columns:\s*repeat\(2,/);
  assert.match(css, /@media \(min-width: 760px\)\s*\{[^}]*\.owner-kpis\s*\{[^}]*repeat\(4,/);
  assert.match(css, /\.owner-room-chart__scroll\s*\{[^}]*overflow-x:\s*auto/);
  assert.match(css, /\.owner-room-chart__svg\s*\{[^}]*min-width:\s*560px/);
  assert.equal((html.match(/data-kpi="/g) || []).length, 4);
  assert.match(html, /data-recent-list/);
  assert.match(html, /data-best-build/);
  assert.match(html, /data-check-site/);
  assert.match(html, /data-waitlist-copy/);
});
