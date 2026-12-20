// Build the single-file edge functions from the shared rule modules.
// The edge runtime ships one file, so the shared pure-JS rules are inlined and
// their import lines are dropped (order matters: urlguard, audit, fetchpage,
// upgrade, then the handler).
// Run: npm run bundle
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const packageVersion = JSON.parse(await readFile(path.join(root, "package.json"), "utf8")).version;

const TARGETS = [
  {
    name: "upl-analyze",
    shared: ["shared/urlguard.js", "shared/audit.js", "shared/fetchpage.js", "shared/cssfetch.js", "shared/features.js"],
    handler: "supabase/functions/upl-analyze/handler.ts",
  },
  {
    name: "upl-upgrade",
    shared: ["shared/version.js", "shared/urlguard.js", "shared/audit.js", "shared/accessibility-check.js", "shared/fetchpage.js", "shared/design-system.js", "shared/answers.js", "shared/features.js", "shared/model-providers.js", "shared/schema.js", "shared/meta.js", "shared/page.js", "shared/copy-guard.js", "shared/upgrade-images.js", "shared/upgrade.js", "shared/sections.js", "shared/identity.js", "shared/life.js", "shared/widgets.js", "shared/template-fixes.js", "shared/site-details.js", "shared/ai.js"],
    handler: "supabase/functions/upl-upgrade/handler.ts",
  },
  {
    name: "upl-assistant",
    shared: ["shared/urlguard.js", "shared/audit.js", "shared/fetchpage.js", "shared/assistant.js"],
    handler: "supabase/functions/upl-assistant/handler.ts",
  },
  {
    name: "upl-owner",
    shared: ["shared/version.js", "shared/owner.js"],
    handler: "supabase/functions/upl-owner/handler.ts",
  },
  {
    name: "upl-share",
    shared: ["shared/share.js"],
    handler: "supabase/functions/upl-share/handler.ts",
  },
  {
    name: "upl-stats",
    shared: ["shared/stats.js"],
    handler: "supabase/functions/upl-stats/handler.ts",
  },
  {
    name: "upl-card",
    shared: ["shared/png.js", "shared/qr.js", "shared/card.js", "shared/card-server.js"],
    handler: "supabase/functions/upl-card/handler.ts",
  },
  {
    name: "upl-config",
    shared: ["shared/settings.js"],
    handler: "supabase/functions/upl-config/handler.ts",
  },
  {
    name: "upl-wall",
    shared: ["shared/wall.js"],
    handler: "supabase/functions/upl-wall/handler.ts",
  },
  {
    name: "upl-build",
    shared: ["shared/version.js", "shared/urlguard.js", "shared/upgrade-images.js", "shared/audit.js", "shared/facts.js", "shared/facts-check.js", "shared/build-facts.js", "shared/legal-pages.js", "shared/design.js", "shared/rhythm.js", "shared/schema.js", "shared/meta.js", "shared/template-fixes.js", "shared/opening-hours.js", "shared/home-shape.js", "shared/third-party-guard.js", "shared/site-details.js", "shared/build.js"],
    handler: "supabase/functions/upl-build/handler.ts",
  },
  {
    name: "upl-link",
    shared: ["shared/link.js"],
    handler: "supabase/functions/upl-link/handler.ts",
  },
  {
    name: "upl-mail",
    shared: ["shared/mail-templates.js", "shared/mail.js"],
    handler: "supabase/functions/upl-mail/handler.ts",
  },
  {
    name: "upl-publish",
    shared: ["shared/version.js", "shared/urlguard.js", "shared/upgrade-images.js", "shared/audit.js", "shared/facts.js", "shared/facts-check.js", "shared/build-facts.js", "shared/legal-pages.js", "shared/design.js", "shared/rhythm.js", "shared/schema.js", "shared/meta.js", "shared/template-fixes.js", "shared/opening-hours.js", "shared/home-shape.js", "shared/third-party-guard.js", "shared/site-details.js", "shared/build.js", "shared/qr.js", "shared/png.js", "shared/link.js", "shared/search-pack.js", "shared/publish.js"],
    handler: "supabase/functions/upl-publish/handler.ts",
  },
];

function stripModuleSyntax(source) {
  return source
    .replace(/^import\s+[^;]+;?\s*$/gm, "")
    .replace(/^export\s+(async\s+function|function|const|let|class)\s/gm, "$1 ")
    .replace(/^export\s+default\s+[^;]*;?\s*$/gm, "")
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
    // The version module reads package.json in tests; the single-file edge
    // bundle cannot import JSON, so inline the same source value here.
    const source = file === "shared/version.js"
      ? `export const UPLIFT_VERSION = ${JSON.stringify(packageVersion)};\n`
      : await readFile(path.join(root, file), "utf8");
    parts.push(`// ---- ${file} ----`, stripModuleSyntax(source).trim(), "");
  }

  const handler = await readFile(path.join(root, target.handler), "utf8");
  parts.push("// ---- handler ----", stripModuleSyntax(handler).trim(), "");

  let output = parts.join("\n");
  // The build function is deployed through a text upload path that can read
  // source as Latin-1. Keep its source ASCII-only so German umlauts and
  // typographic marks arrive as the intended characters at runtime.
  if (target.name === "upl-build") {
    output = output.replace(/[^\x00-\x7f]/g, (char) => {
      const code = char.codePointAt(0);
      return code > 0xffff ? `\\u{${code.toString(16)}}` : `\\u${code.toString(16).padStart(4, "0")}`;
    });
  }
  const outPath = path.join(root, `supabase/functions/${target.name}/index.ts`);
  await mkdir(path.dirname(outPath), { recursive: true });
  await writeFile(outPath, output, "utf8");
  console.log(`Wrote ${path.relative(root, outPath)} (${new TextEncoder().encode(output).length} bytes)`);
}
