// Uplift — the 2026-12-20 database deploy file.
// No Postgres server is available in the test environment, so these tests
// parse the SQL structure instead of executing it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const file = "supabase/deploy-2026-12-20.sql";
const sql = await readFile(path.join(root, file), "utf8");

// Remove line comments only, so structural scans see SQL, not prose.
const withoutComments = sql.replace(/--[^\n]*/g, "");
const sections = [
  ["0026_upl_mail_day", "table public.upl_mail_day"],
  ["0027_upl_build_facts", "column public.upl_builds.facts"],
  ["0028_upl_build_legal", "column public.upl_builds.legal"],
  ["0029_upl_build_rhythm", "column public.upl_builds.rhythm"],
  ["0030_upl_build_third_party", "column public.upl_builds.third_party"],
];

function sectionMarkers() {
  const markers = [];
  for (const match of sql.matchAll(/^-- ((?:0026|0027|0028|0029|0030)_[a-z_]+):/gm)) {
    markers.push({ name: match[1], index: match.index });
  }
  return markers;
}

test("the deploy file runs migrations 0026 to 0030 in order in one transaction", () => {
  const markers = sectionMarkers();
  assert.deepEqual(
    markers.map((marker) => marker.name),
    sections.map(([name]) => name),
    "sections must be the five migrations in code order",
  );

  for (let i = 1; i < markers.length; i += 1) {
    assert.ok(markers[i - 1].index < markers[i].index, "sections must appear in ascending order");
  }

  const begin = withoutComments.search(/\bbegin\s*;/i);
  const commit = withoutComments.search(/\bcommit\s*;/i);
  const verify = sql.indexOf("-- Verify:");
  assert.ok(begin >= 0, "the file must open a transaction");
  assert.ok(commit > begin, "the file must close the transaction after it opens");
  assert.ok(verify > commit, "the verify query must run after commit");
  assert.ok(
    (withoutComments.match(/\bbegin\s*;/gi) || []).length === 1,
    "there must be one transaction begin",
  );
  assert.ok(
    (withoutComments.match(/\bcommit\s*;/gi) || []).length === 1,
    "there must be one transaction commit",
  );
  assert.ok(
    withoutComments.indexOf("begin") < markers[0].index,
    "the transaction must start before the first migration",
  );
});

test("every table, column, index and policy create is guarded", () => {
  const unguardedTable = /\bcreate\s+table\b(?!\s+if\s+not\s+exists\b)/i;
  const unguardedColumn = /\badd\s+column\b(?!\s+if\s+not\s+exists\b)/i;
  const unguardedIndex = /\bcreate\s+(?:unique\s+)?index\b(?!\s+if\s+not\s+exists\b)/i;
  const unguardedPolicy = /\bcreate\s+policy\b/i;
  const unguardedFunction = /\bcreate\s+function\b/i;

  assert.equal(unguardedTable.test(withoutComments), false, "every CREATE TABLE needs IF NOT EXISTS");
  assert.equal(unguardedColumn.test(withoutComments), false, "every ADD COLUMN needs IF NOT EXISTS");
  assert.equal(unguardedIndex.test(withoutComments), false, "every CREATE INDEX needs IF NOT EXISTS");
  assert.equal(unguardedPolicy.test(withoutComments), false, "these migrations must not create an unguarded policy");
  assert.equal(unguardedFunction.test(withoutComments), false, "the function must use CREATE OR REPLACE FUNCTION");

  assert.equal(
    (withoutComments.match(/\bcreate\s+table\s+if\s+not\s+exists\b/gi) || []).length,
    1,
    "one guarded table",
  );
  assert.equal(
    (withoutComments.match(/\badd\s+column\s+if\s+not\s+exists\b/gi) || []).length,
    4,
    "four guarded columns",
  );
  assert.equal(
    (withoutComments.match(/\bcreate\s+or\s+replace\s+function\b/gi) || []).length,
    1,
    "one replaceable function",
  );
});

test("the verify section names all five migrations and their objects in order", () => {
  const verify = sql.slice(sql.indexOf("-- Verify:"));
  assert.ok(verify.length > 0, "the file must have a verify section");

  let previous = -1;
  for (const [migration, object] of sections) {
    const at = verify.indexOf(`'${migration}'`);
    assert.ok(at > previous, `verify must name ${migration} in order`);
    assert.ok(verify.includes(object), `verify must name ${object}`);
    previous = at;
  }

  assert.match(verify, /'OK'/, "verify must report OK");
  assert.match(verify, /MISSING/i, "verify must report what is missing");
  assert.match(verify, /order by ord/i, "verify must keep the migration order");
  assert.equal(
    (verify.match(/union all/gi) || []).length,
    4,
    "five verify rows need four UNION ALL joins",
  );
});
