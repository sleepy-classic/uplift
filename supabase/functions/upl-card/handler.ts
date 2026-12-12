// Uplift — upl-card. Public GET for one 1200x630 score card.
// The service role key stays in the Supabase runtime. The card is rendered once
// per site and card version, then read from upl_cards.

import { handleBadge, handleCard } from "../../../shared/card-server.js";

Deno.serve((request: Request) => {
  const kind = new URL(request.url).searchParams.get("kind");
  return kind === "badge"
    ? handleBadge(request, { env: Deno.env, fetch })
    : handleCard(request, { env: Deno.env, fetch });
});
