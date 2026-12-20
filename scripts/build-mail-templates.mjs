// Put the files in mail/ into one module, so the edge function ships them.
// Run: npm run bundle:mail
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const FILES = {
  magiclink: "mail/magic-link.html",
  recovery: "mail/password-recovery.html",
  invite: "mail/invite.html",
  waitlist: "mail/waitlist.html",
  build: "mail/build-complete.html",
};

const parts = [
  "// GENERATED FILE — do not edit by hand.",
  `// Source: ${Object.values(FILES).join(", ")}`,
  "// Rebuild with: npm run bundle:mail",
  "",
  "export const MAIL_TEMPLATES = {",
];
for (const [kind, file] of Object.entries(FILES)) {
  const html = await readFile(path.join(root, file), "utf8");
  parts.push(`  ${kind}: ${JSON.stringify(html)},`);
}
parts.push("};", "");

const out = path.join(root, "shared/mail-templates.js");
await writeFile(out, parts.join("\n"), "utf8");
console.log(`Wrote shared/mail-templates.js (${new TextEncoder().encode(parts.join("\n")).length} bytes)`);
