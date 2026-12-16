// Uplift — upl-waitlist. Validates an email and writes one row.
// The service role key comes from the Supabase runtime. It is never in the browser.
// A duplicate email is a calm success, never an error.

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization, apikey, x-client-info",
  "access-control-max-age": "86400",
};

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i;

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function failure(status: number, code: string, message: string) {
  return json({ ok: false, error: { code, message } }, status);
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "POST") return failure(405, "METHOD", "Use POST with an email.");

  let body: Record<string, unknown> = {};
  try {
    body = await request.json();
  } catch {
    return failure(400, "BAD_BODY", "Send a JSON body like { \"email\": \"you@shop.de\" }.");
  }

  const raw = String(body.email ?? "").trim();
  const email = raw.toLowerCase();
  if (!email || email.length < 6 || email.length > 254 || !EMAIL_RE.test(email)) {
    return failure(400, "BAD_EMAIL", "That email address looks off. Check it and try again.");
  }

  const sourceRaw = String(body.source ?? "landing").trim().toLowerCase();
  const source = (sourceRaw.replace(/[^a-z0-9_-]/g, "").slice(0, 40) || "landing");
  const note = String(body.note ?? "").replace(/\s+/g, " ").trim().slice(0, 500) || null;
  const rawHost = String(body.host ?? "").trim().toLowerCase().replace(/^www\./, "");
  const host = /^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?$/.test(rawHost) ? rawHost : null;

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!url || !key) {
    console.error("upl-waitlist: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing");
    return failure(500, "NOT_CONFIGURED", "The waitlist is not set up on the server yet.");
  }

  let response: Response;
  try {
    response = await fetch(`${url}/rest/v1/upl_waitlist`, {
      method: "POST",
      headers: {
        apikey: key,
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
        // Duplicate emails are ignored: no error for the visitor, no second row.
        prefer: "return=minimal,resolution=ignore-duplicates",
      },
      body: JSON.stringify({ email, source, ...(note ? { note } : {}), ...(host ? { host } : {}) }),
    });
  } catch (error) {
    console.error("upl-waitlist: insert failed", error);
    return failure(502, "UPSTREAM", "We could not save that just now. Try again in a minute.");
  }

  if (response.ok || response.status === 409) {
    // One event, one table, one recorder. The stats function hashes the address;
    // it is never stored raw and never returned.
    try {
      const forwarded = request.headers.get("x-forwarded-for") || request.headers.get("cf-connecting-ip") || "";
      await fetch(`${url}/functions/v1/upl-stats`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(forwarded ? { "x-forwarded-for": forwarded } : {}),
        },
        body: JSON.stringify({ kind: "waitlist" }),
      });
    } catch {
      // The person is on the list even if the counter is down.
    }
    // Best effort confirmation. A mail fault must never lose the waitlist row.
    try {
      const rawLang = String(body.lang ?? "").trim().toLowerCase().slice(0, 2);
      const lang = rawLang === "de" ? "de" : "en";
      await fetch(`${url}/functions/v1/upl-mail`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, kind: "waitlist", lang }),
      });
    } catch {
      // The address is saved; the confirmation can fail without blocking it.
    }
    return json({ ok: true, duplicate: response.status === 409 });
  }

  const detail = await response.text().catch(() => "");
  console.error("upl-waitlist: insert rejected", response.status, detail);
  if (response.status === 400 && /check|constraint|shape/i.test(detail)) {
    return failure(400, "BAD_EMAIL", "That email address looks off. Check it and try again.");
  }
  return failure(502, "UPSTREAM", "We could not save that just now. Try again in a minute.");
});
