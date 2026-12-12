// Uplift — publish, serve and share. The site key and the service role stay
// here; the browser only gets a public address and a claim key.
import { handlePublish } from "../../../shared/publish.js";

Deno.serve((request: Request) =>
  handlePublish(request, {
    env: { get: (name: string) => Deno.env.get(name) },
    fetch,
  }),
);
