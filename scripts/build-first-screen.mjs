// Build the static first screen into the served HTML for /pricing and /build.
// The source markup lives in scripts/first-screen/<page>.html and is written
// between the first-screen markers in docs/<page>.html.
// Run: npm run build:first-screen
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const START = "<!-- first-screen:start -->";
export const END = "<!-- first-screen:end -->";
export const PAGES = ["pricing", "build"];

export function renderFirstScreen(html, block, label = "page") {
  const start = html.indexOf(START);
  const end = html.indexOf(END, start + START.length);
  if (start < 0 || end < 0) throw new Error(`${label}: missing first-screen markers`);
  if (html.indexOf(START, start + START.length) >= 0) throw new Error(`${label}: more than one first-screen block`);
  const source = block.trimEnd();
  if (!source.trim()) throw new Error(`${label}: first-screen source is empty`);
  const endLine = html.lastIndexOf("\n", end) + 1;
  return html.slice(0, start + START.length) + "\n" + source + "\n" + html.slice(endLine);
}

export async function buildFirstScreens({ root = process.cwd(), write = true } = {}) {
  const built = [];
  for (const name of PAGES) {
    const block = await readFile(path.join(root, `scripts/first-screen/${name}.html`), "utf8");
    const htmlPath = path.join(root, `docs/${name}.html`);
    const html = await readFile(htmlPath, "utf8");
    const next = renderFirstScreen(html, block, name);
    built.push({ name, changed: next !== html });
    if (write && next !== html) await writeFile(htmlPath, next, "utf8");
  }
  return built;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const built = await buildFirstScreens();
  for (const item of built) console.log(`${item.name}.html: first screen ${item.changed ? "written" : "up to date"}`);
}
