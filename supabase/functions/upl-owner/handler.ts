// Uplift — upl-owner. The private owner API and the public demo copy.
// OWNER_KEY and SUPABASE_SERVICE_ROLE_KEY come from Supabase secrets.
// Build with: npm run bundle

import { handleOwner } from "../../../shared/owner.js";

Deno.serve((request: Request) =>
  handleOwner(request, {
    env: { get: (name: string) => Deno.env.get(name) },
    fetch,
  }),
);
