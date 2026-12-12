// Uplift — upl-share handler. This part is appended to shared/share.js by
// scripts/bundle-functions.mjs. The service role key stays on the server.
Deno.serve(async (request: Request) => {
  try {
    return await handleShare(request, {
      env: Deno.env,
      fetch,
      logger: console,
    });
  } catch (error) {
    console.error("upl-share failed", error);
    return new Response(
      JSON.stringify({ ok: false, error: { code: "INTERNAL", message: "Sharing failed. Try again." } }),
      { status: 500, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } },
    );
  }
});
