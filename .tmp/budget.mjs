import { readFile } from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";
const root = process.cwd(), docs = path.join(root, "docs");
const gz = (buf) => gzipSync(buf, { level: 9 }).length;
async function walkModules(files, seen = new Set()) {
  const out = [];
  for (const f of files) {
    if (seen.has(f)) continue;
    seen.add(f);
    out.push(f);
    const src = await readFile(f, "utf8");
    const imports = [...src.matchAll(/from\s+["'](\.{1,2}\/[^"']+)["']/g)].map((m) => m[1].split("?")[0]);
    const next = imports.map((i) => path.resolve(path.dirname(f), i)).filter((p) => p.endsWith(".js"));
    out.push(...(await walkModules(next, seen)));
  }
  return out;
}
const pages = process.argv.slice(2).length ? process.argv.slice(2) : ["index.html", "pricing.html", "account.html", "result.html"];
for (const page of pages) {
  const file = path.join(docs, page);
  const html = await readFile(file, "utf8");
  const refs = [...html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]).filter((r) => /\.(css|js)(\?|$)/.test(r) && !/^https?:/.test(r));
  const css = refs.filter((r) => /\.css/.test(r)).map((r) => path.join(docs, r.split("?")[0]));
  const js = refs.filter((r) => /\.js/.test(r)).map((r) => path.join(docs, r.split("?")[0]));
  const allJs = [...new Set(await walkModules(js))];
  let jsBytes = 0, jsRaw = 0;
  for (const f of allJs) { const b = await readFile(f); jsBytes += gz(b); jsRaw += b.length; }
  let cssBytes = 0, cssRaw = 0;
  for (const f of css) { const b = await readFile(f); cssBytes += gz(b); cssRaw += b.length; }
  const imgs = [...html.matchAll(/src\s*=\s*["']([^"']+\.(?:webp|png|jpg|svg))["']/gi)].map((m) => m[1]).filter((r) => !/^https?:/.test(r));
  let imgBytes = 0;
  for (const r of imgs) { try { imgBytes += (await readFile(path.join(docs, r))).length; } catch {} }
  const htmlBytes = gz(html);
  console.log(page.padEnd(14), `js=${jsBytes} (${allJs.length} files, raw ${jsRaw})`, `css=${cssBytes} (${css.length} files)`, `html=${htmlBytes}`, `img=${imgBytes}`, `total=${jsBytes + cssBytes + htmlBytes + imgBytes}`);
}
