// Uplift 1.48.5 — the /bot page. The command list is the bot's own definition
// set, the search is local, and a missing table says so instead of showing 0.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { BOT_GROUPS, BOT_COMMANDS } from "../docs/assets/data/bot-commands.js";
import {
  BOT_CHECKS_EMPTY,
  BOT_SEARCH_EMPTY,
  BOT_WALL_EMPTY,
  allMetricsEmpty,
  botMetrics,
  countCommands,
  filterGroups,
} from "../docs/assets/js/bot-model.js";
import { BOT_INVITE_URL } from "../docs/assets/js/config.js";
import { hasKeyIn } from "../docs/assets/js/i18n.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

// The dictionary is split per language now. These checks want all five.
{ const i18nAll = await import("../docs/assets/js/i18n.js"); if (i18nAll.loadAllLanguages) await i18nAll.loadAllLanguages(); if (i18nAll.loadAllHomeCopy) await i18nAll.loadAllHomeCopy(); }

test("the bot definition set has all 87 commands in four groups", () => {
  assert.equal(countCommands(BOT_GROUPS), 87);
  assert.equal(BOT_COMMANDS.length, 87);
  assert.deepEqual(BOT_GROUPS.map((group) => group.key), ["Support", "Uplift", "Community", "Staff"]);
  assert.deepEqual(BOT_GROUPS.map((group) => group.commands.length), [21, 13, 29, 24]);
  assert.equal(new Set(BOT_COMMANDS.map((command) => command.name)).size, 87);
  for (const name of ["answers", "faq", "recap", "knowledge", "start", "answer", "unanswered"]) {
    assert.ok(BOT_COMMANDS.some((command) => command.name === name), `${name} is missing`);
  }
  for (const command of BOT_COMMANDS) {
    assert.match(command.name, /^[a-z][a-z0-9-]*$/);
    assert.ok(command.en.length > 3, `${command.name} has no English line`);
    assert.ok(command.de.length > 3, `${command.name} has no German line`);
    assert.notEqual(command.en, command.de, `${command.name} German is a copy of English`);
  }
});

test("the search filters on the command, English and German text", () => {
  const ticket = filterGroups(BOT_GROUPS, "ticket");
  const names = ticket.flatMap((group) => group.commands.map((command) => command.name));
  assert.ok(names.includes("ticket"));
  assert.ok(names.includes("ticket-stats"));
  assert.ok(ticket.every((group) => group.commands.length > 0));

  const german = filterGroups(BOT_GROUPS, "Invite-Link");
  assert.ok(german.flatMap((group) => group.commands).some((command) => command.name === "invite"));

  assert.deepEqual(filterGroups(BOT_GROUPS, "no-such-command"), []);
  assert.equal(filterGroups(BOT_GROUPS, "").length, 4);
});

test("an empty table gives its empty line, not a zero", () => {
  assert.deepEqual(botMetrics({ wall: 12, checks: { total: 43 } }), [
    { key: "wall", value: 12, empty: BOT_WALL_EMPTY },
    { key: "checks", value: 43, empty: BOT_CHECKS_EMPTY },
  ]);
  const empty = botMetrics({ wall: 0, checks: { total: 0 } });
  assert.deepEqual(empty.map((metric) => metric.value), [null, null]);
  assert.deepEqual(empty.map((metric) => metric.empty), ["No pages on the wall yet.", "No checks yet."]);
  assert.equal(allMetricsEmpty(empty), true);
  assert.equal(BOT_SEARCH_EMPTY, "No commands match that search.");
});

test("the page has one hero, both languages and no dead invite button", async () => {
  const html = await read("docs/bot.html");
  assert.match(html, /Your site, and the bot, on one team\./);
  assert.match(html, /data-bot-search/);
  assert.match(html, /data-bot-numbers/);
  assert.match(html, /data-bot-groups/);
  assert.match(html, /assets\/media\/uplift-bot-hero\.png/);
  assert.match(html, /class="btn bot-invite__button"/);
  assert.match(html, /href="https:\/\/discord\.gg\/7sDdntCJ5"/);
  assert.match(html, /target="_blank"/);
  assert.doesNotMatch(html, /comes soon/i);
  assert.doesNotMatch(html, /href="#"/);
  assert.equal(String(BOT_INVITE_URL), "https://discord.gg/7sDdntCJ5");
});

test("the worker serves /bot and both bot languages exist", async () => {
  const worker = await read("worker/index.js");
  assert.match(worker, /url\.pathname === "\/bot"/);
  assert.match(worker, /serveCleanPage\(env, url, "\/bot\.html"\)/);
  for (const key of ["bot.metaTitle", "bot.line", "bot.inviteButton", "bot.searchLabel", "bot.numbersError", "bot.step1"]) {
    for (const lang of ["en", "de"]) assert.ok(hasKeyIn(key, lang), `${lang}:${key}`);
  }
});
