// Uplift — piece 95: the audit reads like a verdict, not a wall of faults.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  EN_AUDIT_WORDS,
  PHONE_PROBLEM_CAP,
  PASS_LIMIT,
  categoryOf,
  notCheckedText,
  passFindings,
  passesHeading,
  problemCapInfo,
  problemItems,
  setAuditWords,
  showAllText,
  visibleProblemLimit,
  verdictLabel,
  verdictDetails,
  verdictText,
} from "../docs/assets/js/verdict.js";

const LANGS = ["en", "de", "es", "fr", "tr"];
const AUDIT_PACKS = { en: EN_AUDIT_WORDS };
for (const lang of ["de", "es", "fr", "tr"]) {
  const part = await import(`../docs/assets/js/i18n-findings-${lang}.js`);
  AUDIT_PACKS[lang] = part.AUDIT_MORE[lang];
  setAuditWords(lang, AUDIT_PACKS[lang]);
}

function action(id, status) {
  return {
    id,
    status,
    title: id,
    why: status === "pass" ? `${id} passes on this page.` : `${id} fails on this page.`,
    ...(status === "pass" ? {} : { fix: "Fix it." }),
  };
}

function actions(price, book, phone) {
  const findings = [
    action("action-price", price),
    action("action-book", book),
    action("action-phone", phone),
  ];
  return { passed: findings.filter((item) => item.status === "pass").length, mask: 0, summary: "Summary.", findings };
}

test("verdict text keys off the pass count and the biggest failing item", () => {
  const none = verdictText({ score: 89, actions: actions("fail", "fail", "fail") });
  const one = verdictText({ score: 94, actions: actions("fail", "pass", "fail") });
  const two = verdictText({ score: 97, actions: actions("pass", "fail", "pass") });
  const all = verdictText({ score: 100, actions: actions("pass", "pass", "pass") });

  assert.match(none, /none of these three things/);
  assert.match(one, /one of these three things/);
  assert.match(two, /two of these three things/);
  assert.match(all, /all three of these things/);
  assert.match(none, /89 out of 100/);
  assert.match(one, /94 out of 100/);
  assert.match(two, /97 out of 100/);

  assert.match(none, /missing price is the biggest thing/);
  assert.match(verdictText({ score: 90, actions: actions("pass", "fail", "pass") }), /missing way to book or order/);
  assert.match(verdictText({ score: 90, actions: actions("pass", "pass", "fail") }), /missing phone link/);
  assert.equal(verdictDetails({ actions: actions("pass", "fail", "pass") }).biggest.id, "action-book");
  assert.equal(verdictDetails({ actions: actions("pass", "pass", "fail") }).biggest.id, "action-phone");
});

test("an all-passing action set names the first other problem or stops after the score", () => {
  const justScore = verdictText({ score: 100, actions: actions("pass", "pass", "pass"), findings: [] });
  assert.doesNotMatch(justScore, /biggest thing/);
  const withOther = verdictText(
    { score: 88, actions: actions("pass", "pass", "pass"), findings: [{ id: "html-large", title: "Large HTML page" }] },
    "en",
    () => "Large HTML page",
  );
  assert.match(withOther, /Large HTML page is the biggest thing/);
});

test("passes come from real passing findings and are limited to three", () => {
  const passing = passFindings({
    findings: [
      action("action-price", "pass"),
      action("action-book", "pass"),
      action("action-phone", "pass"),
      action("action-extra", "pass"),
      action("action-fail", "fail"),
    ],
  });
  assert.equal(PASS_LIMIT, 3);
  assert.equal(passing.length, 3);
  assert.ok(passing.every((item) => item.status === "pass"));
  assert.equal(passFindings({ findings: [action("action-price", "fail")] }).length, 0);
  assert.equal(passFindings(actions("pass", "fail", "fail")).length, 1);
});

test("problems are ordered act, find, trust, speed with actability first", () => {
  const findings = [
    { id: "html-large", severity: "medium", title: "Large HTML page" },
    { id: "thin-content", severity: "medium", title: "Thin content" },
    { id: "title-missing", severity: "high", title: "No page title" },
    { id: "phone-not-linked", severity: "medium", title: "Phone not linked" },
  ];
  const ordered = problemItems(actions("fail", "pass", "pass"), findings);
  assert.deepEqual(ordered.map((item) => item.id), [
    "action-price",
    "phone-not-linked",
    "title-missing",
    "thin-content",
    "html-large",
  ]);
  assert.deepEqual(ordered.map((item) => item.category), ["act", "act", "find", "trust", "speed"]);
  assert.equal(categoryOf("action-book"), "act");
  assert.equal(categoryOf("description-long"), "find");
  assert.equal(categoryOf("real-photo"), "trust");
  assert.equal(categoryOf("html-very-large"), "speed");
});

test("a phone shows five problems and the button carries the full count", () => {
  assert.equal(PHONE_PROBLEM_CAP, 5);
  assert.equal(visibleProblemLimit(9, { phone: true }), 5);
  assert.equal(visibleProblemLimit(9, { phone: false }), 9);
  assert.equal(visibleProblemLimit(9, { phone: true, expanded: true }), 9);
  assert.equal(visibleProblemLimit(4, { phone: true }), 4);
  assert.deepEqual(problemCapInfo(9, "en"), { total: 9, cap: 5, hidden: 4, button: "Show all 9 problems" });
  assert.equal(problemCapInfo(5, "en").button, "");
  assert.equal(showAllText(9, "de"), "Alle 9 Probleme anzeigen");
  assert.equal(showAllText(9, "es"), "Mostrar los 9 problemas");
  assert.equal(showAllText(9, "fr"), "Afficher les 9 problèmes");
  assert.equal(showAllText(9, "tr"), "9 sorunun tümünü göster");
});

test("the not-checked line, verdict and pass headings exist in all five languages", async () => {
  const packs = AUDIT_PACKS;
  const lines = new Set();
  for (const lang of LANGS) {
    const line = notCheckedText(lang);
    assert.ok(line.length > 70, `${lang}: not-checked line is missing or too short`);
    assert.equal(line, packs[lang].notChecked);
    assert.ok(verdictLabel(lang).length > 3, `${lang}: verdict label`);
    assert.ok(passesHeading(lang).length > 5, `${lang}: passes heading`);
    assert.equal(packs[lang].verdictCounts.length, 4, `${lang}: pass count variants`);
    for (const count of packs[lang].verdictCounts) assert.match(count, /\{score\}/, `${lang}: score placeholder`);
    for (const id of ["action-price", "action-book", "action-phone"]) {
      assert.ok(packs[lang].biggest[id], `${lang}: biggest ${id}`);
    }
    lines.add(line);
  }
  assert.equal(lines.size, 5, "each language has its own not-checked line");
  const en = notCheckedText("en");
  assert.match(en, /reads the page/);
  assert.match(en, /price is correct/);
  assert.match(en, /sign-in/);
  assert.match(en, /own customers/);
});

test("the result page places the verdict and passes first and wires the phone button", async () => {
  const html = await readFile("docs/result.html", "utf8");
  const verdictAt = html.indexOf("data-verdict");
  const passesAt = html.indexOf("data-passes");
  const scoreAt = html.indexOf("score-block");
  const findingsAt = html.indexOf("data-findings");
  assert.ok(verdictAt > 0 && passesAt > verdictAt && scoreAt > passesAt && findingsAt > scoreAt, "verdict, then passes, then score, then findings");
  assert.match(html, /data-not-checked/);
  assert.ok(html.indexOf("data-not-checked") > findingsAt, "the not-checked line closes the findings");

  const source = await readFile("docs/assets/js/result.js", "utf8");
  assert.match(source, /renderVerdict\(data\)/);
  assert.match(source, /renderPasses\(data\.actions\)/);
  assert.match(source, /renderNotChecked\(\)/);
  assert.match(source, /problem-extra/);
  assert.match(source, /PHONE_PROBLEM_CAP/);
  assert.match(source, /showAllText\(items\.length, getLang\(\)\)/);
  assert.match(source, /more\.addEventListener\("click"/);
  assert.ok(source.indexOf("action-summary") < source.indexOf("severity-group"), "the action summary still comes before the problem groups");
  assert.match(source, /loadWords/);
  assert.match(source, /setAuditWords/);
});
