import { handleBotLink } from "../../../shared/link.js";

Deno.serve((request: Request) => handleBotLink(request, { env: Deno.env, fetch }));
