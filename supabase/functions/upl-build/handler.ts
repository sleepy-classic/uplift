// Uplift — the site builder. The browser calls this function through the
// same-origin /build/api door. The site key and the service role stay here.
import { handleBuild } from "../../../shared/build.js";

Deno.serve((request: Request) =>
  handleBuild(request, {
    env: { get: (name: string) => Deno.env.get(name) },
    fetch,
  }),
);
