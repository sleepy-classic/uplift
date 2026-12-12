// Uplift — upl-wall. The public wall list, without emails, IPs or private rows.
import { handleWall } from "../../../shared/wall.js";

Deno.serve((request: Request) =>
  handleWall(request, {
    env: Deno.env,
    fetch,
  }),
);
