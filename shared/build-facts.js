// Uplift — the fact guard on a generated site.
// It compares the brief facts with the visible text of every generated page,
// names the exact problems for one model repair, and builds a small report
// that can be stored with the build. Pure JS: runs in Deno and in Node tests.

import { decodeEntities, stripTags } from "./audit.js";
import { extractFacts } from "./facts.js";
import { checkFacts } from "./facts-check.js";

const FACT_LABELS = {
  price: "price",
  hours: "hours",
  phone: "phone",
  email: "email",
  address: "address",
  city: "city",
  do_not: "do-not item",
};

/** Visible text of every generated HTML page, without head, script or style. */
export function buildFactVisibleText(files) {
  if (!files || typeof files !== "object") return "";
  return Object.keys(files)
    // The legal pages are fixed templates with operator fields, not copy from
    // the brief; "in Uplift" there is not an invented city from the model.
    .filter((name) => name.endsWith(".html") && name !== "impressum.html" && name !== "datenschutz.html")
    .sort()
    .map((name) => decodeEntities(stripTags(String(files[name] ?? ""))))
    .join("\n")
    .replace(/\s+/g, " ")
    .trim();
}

function buildFactProblemCount(rows, invented) {
  const rowProblems = rows.filter((row) => row.status !== "kept").length;
  return rowProblems + invented.length;
}

/** A plain JSON report for one build. No customer text goes into any log. */
export function buildFactReport(facts, results, options = {}) {
  const rows = (Array.isArray(results) ? results : []).map((row) => {
    const item = {
      kind: row.kind,
      text: row.text,
      source: row.source || "brief",
      status: row.status,
    };
    if (row.page) item.page = row.page;
    return item;
  });
  const invented = (Array.isArray(results?.invented) ? results.invented : []).map((item) => ({
    kind: item.kind,
    text: item.text,
    source: item.source || "page",
    status: item.status || "invented",
  }));
  const current = buildFactProblemCount(rows, invented);
  const total = Array.isArray(facts) ? facts.length : rows.length;
  const problemsBefore = Number.isFinite(options.problemsBefore) ? options.problemsBefore : current;
  const problemsAfter = Number.isFinite(options.problemsAfter) ? options.problemsAfter : current;
  return {
    total,
    kept: rows.filter((row) => row.status === "kept").length,
    problemsBefore,
    problemsAfter,
    allKept: current === 0 && rows.every((row) => row.status === "kept"),
    repair: options.repair || "none",
    repairRan: Boolean(options.repairRan),
    repairSkipped: Boolean(options.repairSkipped),
    repaired: Boolean(options.repaired),
    ran: Boolean(options.repairRan),
    skipped: Boolean(options.repairSkipped),
    results: rows,
    items: rows,
    facts: rows,
    invented,
  };
}

/** Only an invented city or address, or a broken do-not item, starts a repair. */
export function buildFactNeedsRepair(report) {
  if (!report) return false;
  const broken = (report.results || []).some((row) => row.status === "broken");
  const inventedPlace = (report.invented || []).some((item) => item.kind === "city" || item.kind === "address");
  return broken || inventedPlace;
}

/** Short repair instruction naming exactly the problems found on the page. */
export function buildFactRepairInstruction(report) {
  const lines = [];
  for (const row of report?.results || []) {
    if (row.status === "kept") continue;
    const label = FACT_LABELS[row.kind] || row.kind;
    if (row.status === "missing") lines.push(`- Missing ${label}: "${row.text}"`);
    else if (row.status === "changed") lines.push(`- Changed ${label}: brief says "${row.text}", page shows "${row.page || "something else"}"`);
    else if (row.status === "broken") lines.push(`- Broken ${label}: "${row.text}"${row.page ? ` (page shows "${row.page}")` : ""}`);
    else lines.push(`- Problem with ${label}: "${row.text}"`);
  }
  for (const item of report?.invented || []) {
    const label = FACT_LABELS[item.kind] || item.kind;
    lines.push(`- Invented ${label}: "${item.text}" (not in the brief)`);
  }
  return [
    "You wrote page copy that dropped or invented facts from the brief. This is not allowed.",
    "Fix exactly these problems:",
    ...lines,
    'Return only the same JSON object: {"headline":"...","lede":"..."}.',
    "Use only the facts in the brief. Do not invent an address, a phone number, opening hours, a price, a city or a claim.",
  ].join("\n");
}

/** Extract the brief facts and check them against generated page text. */
export function checkBuildFactPage(brief, files) {
  const facts = extractFacts(brief);
  if (!facts.length) return { skipped: true, facts, results: null, report: null };
  const results = checkFacts(facts, buildFactVisibleText(files));
  return { skipped: false, facts, results, report: buildFactReport(facts, results) };
}
