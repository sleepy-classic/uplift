import test from "node:test";
import assert from "node:assert/strict";
import {
  BEST_PAGE_SIZE,
  HOME_STRIP,
  emptyLine,
  rankBest,
  renderBestList,
  renderBestPage,
  renderHomeStrip,
  renderWeekStats,
  weekStats,
} from "../shared/best.js";

function row(host, before, after, visits, when, extra = {}) {
  return {
    host,
    slug: host.replace(/\./g, "-"),
    score_before: before,
    score_after: after,
    style: "brand",
    visits,
    created_at: when,
    ...extra,
  };
}

const WEEK = [
  row("small.de", 60, 70, 9, "2026-12-08T10:00:00Z"),
  row("big.de", 40, 62, 2, "2026-12-09T10:00:00Z"),
  row("tie.de", 50, 60, 14, "2026-12-10T10:00:00Z"),
  row("tie2.de", 70, 80, 3, "2026-12-07T10:00:00Z"),
];

test("the ranking puts gain first, then visits, then the newer row", () => {
  const ranked = rankBest(WEEK);
  assert.deepEqual(
    ranked.map((item) => item.host),
    ["big.de", "tie.de", "small.de", "tie2.de"],
  );
  assert.equal(ranked[0].gain, 22);
});

test("rows without a host, a slug or real scores are dropped", () => {
  const ranked = rankBest([
    ...WEEK,
    row("", 10, 20, 1, "2026-12-10T10:00:00Z"),
    { ...row("noslug.de", 10, 20, 1, "2026-12-10T10:00:00Z"), slug: "" },
    row("bad.de", 120, 130, 1, "2026-12-10T10:00:00Z"),
  ]);
  assert.equal(ranked.length, WEEK.length);
  assert.ok(ranked.every((item) => item.host && item.slug));
});

test("a week with no rows says so in one line and links to /build", () => {
  assert.equal(emptyLine(0), "No upgrades this week yet.");
  const html = renderBestList([]);
  assert.match(html, /No upgrades this week yet\./);
  assert.match(html, /href="\/build"/);
  assert.doesNotMatch(html, /best-item/);
});

test("a week with fewer than three rows says how many there are", () => {
  assert.equal(emptyLine(1), "Only one upgrade this week. Here it is.");
  assert.equal(emptyLine(2), "Only two upgrades this week. Here they are.");
  assert.equal(emptyLine(3), "");
  const one = renderBestList([WEEK[0]]);
  assert.match(one, /Only one upgrade this week\. Here it is\./);
  assert.match(one, /small\.de/);
});

test("the stats block shows a dash for every number without data", () => {
  const html = renderWeekStats(weekStats([]));
  assert.equal((html.match(/<dd>-<\/dd>/g) || []).length, 4);
  assert.match(html, /Upgrades this week/);
  assert.match(html, /Top style/);
});

test("the stats block counts the week, averages the gain and names the top style", () => {
  const stats = weekStats([
    WEEK[0],
    row("aurora.de", 10, 20, 1, "2026-12-10T10:00:00Z", { style: "aurora" }),
    row("aurora2.de", 10, 20, 1, "2026-12-10T10:00:00Z", { style: "aurora" }),
  ]);
  assert.equal(stats.count, 3);
  assert.equal(stats.bestGain, 10);
  assert.equal(stats.avgGain, 10);
  assert.equal(stats.topStyle, "aurora");
  const html = renderWeekStats(stats);
  assert.match(html, /\+10/);
  assert.match(html, /Aurora/);
});

test("the home strip shows six entries at most", () => {
  const many = Array.from({ length: 9 }, (_, index) =>
    row(`site${index}.de`, 10, 20 + index, index, `2026-12-0${(index % 7) + 1}T10:00:00Z`),
  );
  const html = renderHomeStrip(many);
  assert.equal((html.match(/class="best-item glass/g) || []).length, HOME_STRIP);
});

test("the full page shows 24 entries and hides the rest behind one button", () => {
  const many = Array.from({ length: 30 }, (_, index) =>
    row(`site${index}.de`, 10, 20 + index, index, `2026-12-01T10:00:00Z`),
  );
  const page = renderBestPage(many);
  assert.equal(page.count, 30);
  assert.equal((page.list.match(/class="best-item glass/g) || []).length, 30);
  assert.equal((page.list.match(/ hidden/g) || []).length, 30 - BEST_PAGE_SIZE);
  assert.match(page.more, /data-best-more/);
  assert.match(page.more, /6 more this week/);
});

test("each entry carries the host, both scores, the gain, the style, the date and two links", () => {
  const html = renderBestList([WEEK[0]]);
  assert.match(html, /small\.de/);
  assert.match(html, />60</);
  assert.match(html, />70</);
  assert.match(html, /\+10/);
  assert.match(html, /Brand/);
  assert.match(html, /8 Dec 2026/);
  assert.match(html, /href="https:\/\/small\.de"/);
  assert.match(html, /href="\/s\/small-de"/);
});
