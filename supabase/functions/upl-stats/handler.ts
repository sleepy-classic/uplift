// Uplift — upl-stats. Public GET for the numbers, public POST for one event.
// The service role key stays in the Supabase runtime. Responses never include
// an email, a raw IP or a user id.

import { handleStats } from "../../../shared/stats.js";

async function hashIp(ip: string): Promise<string> {
  const data = new TextEncoder().encode(`uplift-stats-v1:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve((request: Request) =>
  handleStats(request, {
    env: Deno.env,
    fetch,
    now: Date.now(),
    hashIp,
  })
);
