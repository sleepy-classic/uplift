// Uplift — one minified bundle per page.
// The readable modules in assets/js stay the source of truth: the tests read
// them. Every page then loads a single small bundle instead of a dozen files.
//
//   node scripts/minify-js.mjs
//
// A language pack is still fetched on demand by the bundle, under /assets/js/.
import { access, copyFile, readdir, readFile, writeFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = process.cwd();
const docs = path.join(root, "docs");
const build = path.join(root, ".build/js");
const outDir = path.join(docs, "assets/js/pages");
const VERSION = /export const VERSION = "([^"]+)"/.exec(await readFile(path.join(docs, "assets/js/config.js"), "utf8"))?.[1];

/** Copy the module tree, so the bundler sees plain paths without ?v= */
async function copyTree(from, to) {
  await mkdir(to, { recursive: true });
  for (const entry of await readdir(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name);
    if (entry.isDirectory()) await copyTree(source, target);
    else if (entry.name.endsWith(".js")) {
      const code = await readFile(source, "utf8");
      const clean = code
        .replace(/(from\s+["'][^"']+?)\.js\?v=[\d.]+(["'])/g, "$1.js$2")
        // A side-effect import: import "./support.js?v=1.48.2";
        .replace(/(import\s+["'][^"']+?)\.js\?v=[\d.]+(["'])/g, "$1.js$2")
        .replace(/(import\(\s*[`"'][^`"']+?)\.js\?v=[\d.]+([`"']\s*\))/g, "$1.js$2")
        // The bundle lives in assets/js/pages/, so the language packs need a
        // path from the site root.
        .replace(/import\(`\.\/i18n-/g, "import(`/assets/js/i18n-");
      await writeFile(target, clean);
    }
  }
}

async function htmlFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await htmlFiles(full)));
    else if (entry.name.endsWith(".html")) out.push(full);
  }
  return out;
}

await rm(build, { recursive: true, force: true });
await copyTree(docs, build);
// Browser modules may import the shared plain modules from the repo root.
await mkdir(path.join(root, ".build/shared"), { recursive: true });
for (const name of ["facts.js", "facts-check.js", "legal-pages.js"]) {
  await copyFile(path.join(root, "shared", name), path.join(root, ".build/shared", name));
}
await mkdir(outDir, { recursive: true });

// A second run reads the entry list from the manifest, so the page HTML (which
// now points at the bundle) is not taken as a source.
const manifestPath = path.join(outDir, "manifest.json");
const previous = await readFile(manifestPath, "utf8").then(JSON.parse).catch(() => ({}));
const manifest = {};
const pages = await htmlFiles(docs);
for (const file of pages) {
  const html = await readFile(file, "utf8");
  const tag = /([ \t]*)<script\s+type="module"\s+src="([^"]+)"\s*><\/script>[ \t]*\n/g;
  const rel = path.relative(docs, file).replaceAll("\\", "/").replace(/\.html$/, "");
  // A page that already points at its bundle keeps that list in the manifest.
  // Read the first version of the page from git to find the modules again.
  const first = [...html.matchAll(/<script\s+type="module"\s+src="([^"]+)"\s*><\/script>/g)];
  let source = html;
  if (first.length === 1 && first[0][1].includes("/pages/")) {
    // Walk back to the last version of the page that still named its modules.
    for (const rev of ["HEAD", "HEAD~1", "HEAD~2", "HEAD~3", "HEAD~4", "HEAD~5", "HEAD~6"]) {
      try {
        const older = execFileSync("git", ["show", `${rev}:docs/${rel}.html`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
        if (!/src="[^"]*pages\//.test(older)) { source = older; break; }
      } catch {
        /* no such revision: keep looking */
      }
    }
  }
  const scripts = [...source.matchAll(/<script\s+type="module"\s+src="([^"]+)"\s*><\/script>/g)];
  if (!scripts.length) continue;
  const slug = rel === "index" ? "home" : rel.replace(/\/index$/, "").replaceAll("/", "-");
  const already = previous[rel]?.sources;
  const entries = already
    ? already.map((name) => path.join(docs, name))
    : scripts.map((match) => {
        const src = match[1].split("?")[0];
        // "/assets/js/x.js" starts at the site root, not at the disk root.
        return src.startsWith("/") ? path.join(docs, src.slice(1)) : path.resolve(path.dirname(file), src);
      });
  const sources = entries.map((entry) => path.relative(docs, entry).replaceAll("\\", "/"));
  // The entry imports the real modules, in the order the page had them.
  const entryFile = path.join(build, `entry-${slug}.js`);
  // A page may point at a file that is not there (the /ai page does). Keep it
  // that way: bundle what exists and say what was skipped.
  const copied = [];
  let missing = false;
  for (const entry of entries) {
    const copy = path.join(build, path.relative(docs, entry));
    if (await access(copy).then(() => true, () => false)) copied.push(copy);
    else {
      console.warn(`skip missing ${path.relative(docs, entry)} on ${rel}`);
      missing = true;
    }
  }
  // A page with a path that does not resolve today keeps its tags. A change of
  // behaviour is not part of this build.
  if (!copied.length || missing) continue;
  await writeFile(entryFile, copied.map((entry) => `import ${JSON.stringify(`./${path.relative(build, entry).replaceAll("\\", "/")}`)};`).join("\n") + "\n");
  const out = path.join(outDir, `${slug}.min.js`);
  execFileSync("npx", ["--yes", "esbuild", entryFile, "--bundle", "--minify", "--format=esm", "--platform=browser", "--target=es2022", `--outfile=${out}`, "--log-level=error"], { stdio: "inherit" });
  // One script for the whole page.
  const scriptPath = path.relative(path.dirname(file), out).replaceAll("\\", "/");
  let replaced = false;
  const nextHtml = html.replace(tag, (line, indent) => {
    if (replaced) return "";
    replaced = true;
    return `${indent}<script type="module" src="${scriptPath}?v=${VERSION}"></script>\n`;
  });
  await writeFile(file, nextHtml);
  manifest[rel] = { bundle: `assets/js/pages/${slug}.min.js`, sources };
  await writeFile(manifestPath, JSON.stringify({ ...previous, ...manifest }, null, 2) + "\n");
  console.log(`${rel}: ${sources.length} modules → pages/${slug}.min.js`);
}
console.log("pages:", Object.keys(manifest).length);

// The two extra blocks on the result page are their own file, loaded late.
execFileSync(
  "npx",
  ["--yes", "esbuild", "docs/assets/js/checks-block.js", "--bundle", "--minify", "--format=esm", "--platform=browser", "--target=es2022", "--outfile=docs/assets/js/checks-block.min.js", "--log-level=error"],
  { stdio: "inherit" },
);
console.log("late blocks → assets/js/checks-block.min.js");
