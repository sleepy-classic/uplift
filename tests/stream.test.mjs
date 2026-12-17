// Uplift — streamed progress, the result font preload fix and the worker's
// build cookie handoff. The old JSON answers keep working through every path.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { readNdjson } from "../docs/lib/ndjson.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

const encode = (text) => new TextEncoder().encode(text);
function ndjsonResponse(chunks) {
  const body = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encode(chunk));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { "content-type": "application/x-ndjson; charset=utf-8" } });
}

test("the NDJSON reader delivers each progress line before the final payload", async () => {
  const events = [];
  const payload = await readNdjson(
    ndjsonResponse([
      '{"type":"progress","stage":"read","status":"start"}\n{"type":"prog',
      'ress","stage":"write","status":"start"}\n{"type":"progress","stage":"write","status":"done"}\n',
      '{"type":"done","payload":{"ok":true,"html":"<html></html>"}}\n',
    ]),
    (event) => events.push(`${event.stage}:${event.status}`),
  );
  assert.equal(payload.html, "<html></html>");
  assert.deepEqual(events, ["read:start", "write:start", "write:done"]);
});

test("an error line rejects with the server status and code, and plain JSON returns null", async () => {
  await assert.rejects(
    readNdjson(
      ndjsonResponse([
        '{"type":"progress","stage":"read","status":"start"}\n',
        '{"type":"error","status":413,"error":{"code":"TOO_LARGE","message":"Too big."}}\n',
      ]),
    ),
    (error) => error.stream === true && error.status === 413 && error.code === "TOO_LARGE" && /Too big/.test(error.message),
  );
  const json = new Response('{"ok":true}', { headers: { "content-type": "application/json" } });
  assert.equal(await readNdjson(json), null, "older JSON answers are left for response.json()");
});

test("generateUpgrade asks for the stream and still accepts the old JSON answer", async () => {
  const originalFetch = globalThis.fetch;
  try {
    const seen = [];
    let calls = 0;
    globalThis.fetch = async (url, init) => {
      calls += 1;
      seen.push(JSON.parse(init.body));
      if (calls === 1) {
        return ndjsonResponse([
          '{"type":"progress","stage":"read","status":"start"}\n',
          '{"type":"done","payload":{"ok":true,"html":"<html>new</html>","scoreBefore":40,"scoreAfter":90,"changes":[],"style":"brand"}}\n',
        ]);
      }
      return new Response(JSON.stringify({ ok: true, html: "<html>old path</html>", scoreBefore: 40, scoreAfter: 88, changes: [] }), {
        headers: { "content-type": "application/json" },
      });
    };
    const { generateUpgrade } = await import("../docs/lib/upgrade.js");
    const progress = [];
    const first = await generateUpgrade({
      url: "https://bakery.example/",
      style: "brand",
      onProgress: (event) => progress.push(`${event.stage}:${event.status}`),
    });
    assert.equal(first.html, "<html>new</html>");
    assert.equal(first.scoreAfter, 90);
    assert.deepEqual(progress, ["read:start"]);
    assert.equal(seen[0].stream, true);
    const second = await generateUpgrade({ url: "https://bakery.example/", style: "brand" });
    assert.equal(second.html, "<html>old path</html>");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("the result page no longer preloads the missing latin font", async () => {
  const worker = await read("worker/index.js");
  const result = await read("docs/result.html");
  assert.doesNotMatch(result, /fraunces-latin\.woff2/);
  assert.match(result, /rel="preload" href="\/assets\/fonts\/fraunces-en\.woff2"/);
  assert.doesNotMatch(worker, /const FONT_PRELOAD/);
  assert.doesNotMatch(worker, /headers\.set\("link", FONT_PRELOAD\)/);
  assert.doesNotMatch(worker, /headers\.set\("link",\s*"<\/assets\/fonts/);
  // The font files that are referenced really exist.
  const { stat } = await import("node:fs/promises");
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    const file = path.join(root, `docs/assets/fonts/fraunces-${lang}.woff2`);
    assert.ok((await stat(file)).size > 0, `${lang} font must exist`);
  }
});

test("the build stream hands the key to the cookie and hides it from the done line", async () => {
  const worker = await read("worker/index.js");
  const shared = await read("shared/build.js");
  const build = await read("docs/assets/js/build.js");
  const built = await read("supabase/functions/upl-build/index.ts");
  assert.match(shared, /x-uplift-build-key/);
  assert.match(shared, /streamKey \|\| undefined/);
  assert.match(built, /x-uplift-build-key/);
  assert.match(worker, /content\.includes\("application\/x-ndjson"\)/);
  assert.match(worker, /const streamKey = upstream\.headers\.get\("x-uplift-build-key"\)/);
  assert.match(worker, /delete event\.payload\.buildKey/);
  assert.match(worker, /response\.headers\.append\("set-cookie", buildCookie\(streamKey\)\)/);
  assert.match(build, /stream: true/);
  assert.match(build, /readNdjson\(response, options\.onProgress\)/);
  assert.match(build, /wait\.step\(progressStep\(event\)\)/);
});
