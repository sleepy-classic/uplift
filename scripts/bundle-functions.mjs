// Build the single-file edge functions from the shared rule modules.
// The edge runtime ships one file, so the shared pure-JS rules are inlined and
// their import lines are dropped (order matters: urlguard, audit, fetchpage,
// upgrade, then the handler).
// Run: npm run bundle
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();

const TARGETS = [
  {
    name: "upl-analyze",
    shared: ["shared/urlguard.js", "shared/audit.js", "shared/fetchpage.js"],
    handler: "supabase/functions/upl-analyze/handler.ts",
  },
  {
    name: "upl-upgrade",
    shared: ["shared/urlguard.js", "shared/audit.js", "shared/fetchpage.js", "shared/upgrade.js"],
    handler: "supabase/functions/upl-upgrade/handler.ts",
  },
];

function stripModuleSyntax(source) {
  return source
    .replace(/^import\s+[^;]+;?\s*$/gm, "")
    .replace(/^export\s+(async\s+function|function|const|let|class)\s/gm, "$1 ")
    .replace(/^export\s*\{[^}]*\};?\s*$/gm, "");
}

for (const target of TARGETS) {
  const parts = [
    "// GENERATED FILE — do not edit by hand.",
    `// Source: ${target.shared.join(" + ")} + ${target.handler}`,
    "// Rebuild with: npm run bundle",
    "",
  ];

  for (const file of target.shared) {
    const source = await readFile(path.join(root, file), "utf8");
    parts.push(`// ---- ${file} ----`, stripModuleSyntax(source).trim(), "");
  }

  const handler = await readFile(path.join(root, target.handler), "utf8");
  parts.push("// ---- handler ----", handler.trim(), "");

  const output = parts.join("\n");
  const outPath = path.join(root, `supabase/functions/${target.name}/index.ts`);
  await mkdir(path.dirname(outPath), { recursive: true });
  await writeFile(outPath, output, "utf8");
  console.log(`Wrote ${path.relative(root, outPath)} (${new TextEncoder().encode(output).length} bytes)`);
}
