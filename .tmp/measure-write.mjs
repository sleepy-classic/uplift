import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const source = await readFile("supabase/functions/upl-upgrade-job/index.ts", "utf8");
const dir = await mkdtemp(join(tmpdir(), "upl-measure-"));
const copy = join(dir, "job.mjs");
await writeFile(copy, source);
const job = await import(copy);

const page = await fetch("https://uplift-nro00c.freebuff.site/", { headers: { "user-agent": "Uplift/1.47.1" } });
const raw = await page.text();
const trimmed = job.trimHtml(raw);
console.log(`raw ${raw.length} chars, trimmed ${trimmed.length} chars, limit ${job.TRIM_LIMIT}`);

for (let run = 1; run <= 3; run += 1) {
  const started = Date.now();
  let line = "";
  try {
    const response = await fetch("https://lwxtgbleoysggleccprd.supabase.co/functions/v1/upl-upgrade", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ html: trimmed, url: "https://uplift-nro00c.freebuff.site/", style: "brand" }),
    });
    const text = await response.text();
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    let ok = "";
    try {
      const payload = JSON.parse(text);
      ok = `ok=${payload.ok} html=${payload.html?.length ?? 0} ${payload.error?.message || ""}`;
    } catch {
      ok = text.slice(0, 120);
    }
    line = `run ${run}: ${seconds}s status ${response.status} ${ok}`;
  } catch (error) {
    line = `run ${run}: ${((Date.now() - started) / 1000).toFixed(1)}s FAILED ${error?.message || error}`;
  }
  console.log(line);
}
