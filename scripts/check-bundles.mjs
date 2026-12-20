// Uplift — compare committed bundles with a fresh build of their sources.
//
//   node scripts/check-bundles.mjs
//
// The build runs in a temporary directory and never changes the working tree.
// Exit status 0 means every page, late block and edge function bundle matches
// its sources; exit status 1 lists the stale or missing files.
import { access, copyFile, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const root = process.cwd();
const docs = path.join(root, "docs");
const outDir = path.join(docs, "assets/js/pages");
const temp = await mkdtemp(path.join(os.tmpdir(), "uplift-bundle-check-"));
const stale = [];
const missing = [];
const missingSources = [];

// The edge function builder lists shared modules by hand. Check that every
// shared module the listed sources import is on the list too.
function checkFunctionSources() {
  const source = readFileSync(path.join(root, "scripts/bundle-functions.mjs"), "utf8");
  const targetPattern = /\{\s*name:\s*"([^"]+)",[\s\S]*?shared:\s*\[([^\]]*)\],[\s\S]*?handler:\s*"([^"]+)"/g;
  for (const match of source.matchAll(targetPattern)) {
    const [, name, listed, handler] = match;
    const shared = [...listed.matchAll(/"([^"]+)"/g)].map((item) => item[1]);
    const seen = new Set(shared);
    const queue = [...shared, handler];
    while (queue.length) {
      const file = queue.shift();
      if (!file || !path.extname(file)) continue;
      let code;
      try {
        code = readFileSync(path.join(root, file), "utf8");
      } catch {
        missingSources.push(`${name}: missing file ${file}`);
        continue;
      }
      for (const item of code.matchAll(/from\s+["'](\.\.?\/[^"']+?)(?:\?[^"']*)?["']/g)) {
        const target = path.relative(root, path.resolve(path.dirname(path.join(root, file)), item[1])).split(path.sep).join("/");
        if (!target.startsWith("shared/") || seen.has(target)) continue;
        seen.add(target);
        missingSources.push(`${name}: ${file} imports ${target} but it is not in the bundle list`);
        queue.push(target);
      }
    }
  }
}

async function copyTree(from, to, filter = () => true) {
  await mkdir(to, { recursive: true });
  for (const entry of await readdir(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name);
    if (entry.isDirectory()) await copyTree(source, target, filter);
    else if (filter(entry.name)) {
      const code = await readFile(source, "utf8");
      const clean = code
        .replace(/(from\s+["'][^"']+?)\.js\?v=[\d.]+(["'])/g, "$1.js$2")
        .replace(/(import\s+["'][^"']+?)\.js\?v=[\d.]+(["'])/g, "$1.js$2")
        .replace(/(import\(\s*[`"'][^`"']+?)\.js\?v=[\d.]+([`"']\s*\))/g, "$1.js$2")
        .replace(/import\(`\.\/i18n-/g, "import(`/assets/js/i18n-");
      await writeFile(target, clean);
    }
  }
}

async function compare(rel, freshPath) {
  const committed = path.join(root, rel);
  const there = await access(committed).then(() => true, () => false);
  if (!there) {
    missing.push(rel);
    return;
  }
  const [a, b] = await Promise.all([readFile(committed), readFile(freshPath)]);
  if (!a.equals(b)) stale.push(rel);
}

try {
  checkFunctionSources();
  // Edge functions: copy the script and its inputs, then run the same builder.
  await mkdir(path.join(temp, "scripts"), { recursive: true });
  await copyFile(path.join(root, "scripts/bundle-functions.mjs"), path.join(temp, "scripts/bundle-functions.mjs"));
  await copyTree(path.join(root, "shared"), path.join(temp, "shared"));
  await copyTree(path.join(root, "supabase/functions"), path.join(temp, "supabase/functions"));
  await writeFile(path.join(temp, "package.json"), await readFile(path.join(root, "package.json"), "utf8"));
  execFileSync(process.execPath, ["scripts/bundle-functions.mjs"], { cwd: temp, stdio: "ignore" });
  const names = await readdir(path.join(root, "supabase/functions"), { withFileTypes: true });
  for (const name of names) {
    if (!name.isDirectory()) continue;
    const rel = `supabase/functions/${name.name}/index.ts`;
    const freshPath = path.join(temp, rel);
    await compare(rel, freshPath);
    // Parse the fresh bundle too: duplicate exports or dropped syntax must fail.
    try {
      execFileSync(
        "npx",
        ["--yes", "esbuild", freshPath, "--bundle", "--format=esm", "--platform=neutral", "--outfile=" + path.join(temp, "parsed.js"), "--log-level=error"],
        { cwd: root, stdio: ["ignore", "ignore", "pipe"] },
      );
    } catch (error) {
      missing.push(`${rel} does not parse: ${String(error.stderr || error.message).trim().split("\n")[0]}`);
    }
  }

  // Page bundles: rebuild each manifest entry from its readable modules.
  const manifest = JSON.parse(await readFile(path.join(outDir, "manifest.json"), "utf8"));
  const build = path.join(temp, "build");
  await copyTree(docs, build, (name) => name.endsWith(".js"));
  await mkdir(path.join(temp, "shared"), { recursive: true });
  for (const name of ["facts.js", "facts-check.js", "legal-pages.js"]) {
    await copyFile(path.join(root, "shared", name), path.join(temp, "shared", name));
  }
  const freshOut = path.join(temp, "pages");
  await mkdir(freshOut, { recursive: true });
  for (const [slug, entry] of Object.entries(manifest)) {
    const copied = [];
    let skip = false;
    for (const source of entry.sources) {
      const copy = path.join(build, source);
      if (await access(copy).then(() => true, () => false)) copied.push(copy);
      else skip = true;
    }
    if (!copied.length || skip) continue;
    const safeSlug = slug.replaceAll("/", "-");
    const entryFile = path.join(build, `entry-${safeSlug}.js`);
    await writeFile(
      entryFile,
      copied.map((file) => `import ${JSON.stringify(`./${path.relative(build, file).replaceAll("\\", "/")}`)};`).join("\n") + "\n",
    );
    const out = path.join(freshOut, `${safeSlug}.min.js`);
    execFileSync(
      "npx",
      ["--yes", "esbuild", entryFile, "--bundle", "--minify", "--format=esm", "--platform=browser", "--target=es2022", `--outfile=${out}`, "--log-level=error"],
      { cwd: root, stdio: "inherit" },
    );
    await compare(`docs/${entry.bundle}`, out);
  }

  // The late result blocks are a separate bundle.
  const blocksOut = path.join(temp, "checks-block.min.js");
  execFileSync(
    "npx",
    ["--yes", "esbuild", "docs/assets/js/checks-block.js", "--bundle", "--minify", "--format=esm", "--platform=browser", "--target=es2022", `--outfile=${blocksOut}`, "--log-level=error"],
    { cwd: root, stdio: "inherit" },
  );
  await compare("docs/assets/js/checks-block.min.js", blocksOut);

  const uniqueStale = [...new Set(stale)].sort();
  const uniqueMissing = [...new Set(missing)].sort();
  const uniqueMissingSources = [...new Set(missingSources)].sort();
  if (uniqueMissingSources.length) console.log(`MISSING SOURCES (${uniqueMissingSources.length}):\n  ${uniqueMissingSources.join("\n  ")}`);
  if (uniqueMissing.length) console.log(`MISSING (${uniqueMissing.length}):\n  ${uniqueMissing.join("\n  ")}`);
  if (uniqueStale.length) console.log(`STALE (${uniqueStale.length}):\n  ${uniqueStale.join("\n  ")}`);
  if (!uniqueStale.length && !uniqueMissing.length && !uniqueMissingSources.length) console.log("All page and function bundles match a fresh build.");
  process.exitCode = uniqueStale.length || uniqueMissing.length || uniqueMissingSources.length ? 1 : 0;
} finally {
  await rm(temp, { recursive: true, force: true });
}
