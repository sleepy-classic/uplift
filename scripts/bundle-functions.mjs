// Build the single-file edge function from shared rule modules.
// The edge runtime ships one file, so the shared pure-JS rules are inlined.
// Run: npm run bundle
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const sharedFiles = ["shared/urlguard.js", "shared/audit.js"];
const target = path.join(root, "supabase/functions/upl-analyze/index.ts");

function stripExports(source) {
  return source
    .replace(/^export\s+(async\s+function|function|const|let|class)\s/gm, "$1 ")
    .replace(/^export\s*\{[^}]*\};?\s*$/gm, "");
}

const parts = [
  "// GENERATED FILE — do not edit by hand.",
  "// Source: shared/urlguard.js + shared/audit.js + supabase/functions/upl-analyze/handler.ts",
  "// Rebuild with: npm run bundle",
  "",
];

for (const file of sharedFiles) {
  const source = await readFile(path.join(root, file), "utf8");
  parts.push(`// ---- ${file} ----`, stripExports(source).trim(), "");
}

const handler = await readFile(path.join(root, "supabase/functions/upl-analyze/handler.ts"), "utf8");
parts.push("// ---- handler ----", handler.trim(), "");

await mkdir(path.dirname(target), { recursive: true });
const output = parts.join("\n");
await writeFile(target, output, "utf8");
console.log(`Wrote ${path.relative(root, target)} (${new TextEncoder().encode(output).length} bytes)`);
