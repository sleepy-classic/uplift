// Uplift — upl-mail handler. Sends the sign-in code, recovery, invite and
// waitlist mail from our own code. BREVO_API_KEY (Resend is the fallback),
// SUPABASE_URL and the service role key are read on the server. Neither the
// key nor the link is ever logged.
import { handleMail } from "../../../shared/mail.js";

Deno.serve(async (request: Request) => {
  try {
    return await handleMail(request, { env: Deno.env, fetch });
  } catch (error) {
    console.error("upl-mail failed", error instanceof Error ? error.message : "unknown");
    return new Response(
      JSON.stringify({ error: "failed" }),
      { status: 500, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } },
    );
  }
});
