// Uplift — the AI assistant. The browser calls this function; the key is read
// from the Supabase runtime and never leaves the server.
import { handleAssistant } from "../../../shared/assistant.js";

Deno.serve((request: Request) =>
  handleAssistant(request, {
    env: { get: (name: string) => Deno.env.get(name) },
    fetch,
    logger: (...args: unknown[]) => console.error(...args),
  }),
);
