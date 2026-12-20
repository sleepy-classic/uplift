// Uplift — element maps in page scripts must not repeat a key.
// A repeated key silently replaces the earlier element and shows the wrong value.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const jsRoot = path.join(root, "docs/assets/js");

function jsFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...jsFiles(full));
    else if (entry.name.endsWith(".js") && !entry.name.endsWith(".min.js")) out.push(full);
  }
  return out;
}

function topLevelEntries(source, open) {
  const entries = [];
  let i = open + 1;
  let depth = 0;
  let start = i;
  let state = "code";
  const push = (end) => {
    const raw = source.slice(start, end).trim();
    if (!raw || raw.startsWith("...")) return;
    const match = /^(?:(["'])(.*?)\1|([A-Za-z_$][\w$]*)|([0-9]+))/.exec(raw);
    if (!match) return;
    const key = match[2] ?? match[3] ?? match[4];
    entries.push({ key, line: source.slice(0, start).split("\n").length });
  };
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (state === "line") {
      if (ch === "\n") state = "code";
      i += 1;
      continue;
    }
    if (state === "block") {
      if (ch === "*" && next === "/") {
        state = "code";
        i += 2;
      } else {
        i += 1;
      }
      continue;
    }
    if (state === "single" || state === "double" || state === "template") {
      if (ch === "\\") {
        i += 2;
        continue;
      }
      if ((state === "single" && ch === "'") || (state === "double" && ch === '"') || (state === "template" && ch === "`")) {
        state = "code";
      }
      i += 1;
      continue;
    }
    if (ch === "/" && next === "/") {
      state = "line";
      i += 2;
      continue;
    }
    if (ch === "/" && next === "*") {
      state = "block";
      i += 2;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      state = ch === "'" ? "single" : ch === '"' ? "double" : "template";
      i += 1;
      continue;
    }
    if (ch === "{" || ch === "[" || ch === "(") {
      depth += 1;
      i += 1;
      continue;
    }
    if (ch === "}" || ch === "]" || ch === ")") {
      if (ch === "}" && depth === 0) {
        push(i);
        return entries;
      }
      depth -= 1;
      i += 1;
      continue;
    }
    if (ch === "," && depth === 0) {
      push(i);
      start = i + 1;
    }
    i += 1;
  }
  return entries;
}

function elementMaps(source) {
  const maps = [];
  const re = /\b(?:const|let|var)\s+(els|el)\s*=\s*\{/g;
  for (const match of source.matchAll(re)) {
    const open = source.indexOf("{", match.index);
    maps.push({ name: match[1], entries: topLevelEntries(source, open) });
  }
  return maps;
}

test("every element map in the page scripts has unique keys", () => {
  const files = jsFiles(jsRoot);
  let mapsChecked = 0;
  const problems = [];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const map of elementMaps(source)) {
      mapsChecked += 1;
      const seen = new Map();
      for (const entry of map.entries) {
        if (seen.has(entry.key)) {
          problems.push(`${path.relative(root, file)}: ${map.name}.${entry.key} is repeated (lines ${seen.get(entry.key)} and ${entry.line})`);
        } else {
          seen.set(entry.key, entry.line);
        }
      }
    }
  }
  assert.ok(mapsChecked >= 10, `expected every page element map, found ${mapsChecked}`);
  assert.deepEqual(problems, []);
});

test("the result page keeps the ring element separate from the score card button", () => {
  const source = readFileSync(path.join(jsRoot, "result.js"), "utf8");
  assert.match(source, /score:\s*q\("\[data-score\]"\)/);
  assert.match(source, /scoreCard:\s*q\("\[data-score-card\]"\)/);
  assert.match(source, /els\.score\.textContent = String\(score\)/);
  assert.match(source, /els\.scoreCard\.href = url/);
});
