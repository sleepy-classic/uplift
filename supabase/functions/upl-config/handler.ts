// Uplift — upl-config. Public, safe settings for every page.
import { handleConfig } from "../../../shared/settings.js";

Deno.serve((request: Request) =>
  handleConfig(request, {
    env: Deno.env,
    fetch,
  }),
);
