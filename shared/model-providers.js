// Uplift — model providers, in the order the owner asked for.
// NVIDIA first, then Gemini, then OpenRouter. OpenAI stays as a last resort
// for older deployments. Every call is capped at 60 seconds and every failure
// is silent: the rule builder still returns a complete page.

export const MODEL_TIMEOUT_MS = 60_000;
export const NVIDIA_BASE = "https://integrate.api.nvidia.com/v1";
export const NVIDIA_MODELS = ["nvidia/nemotron-3-ultra-550b-a55b", "z-ai/glm-5.3-flash"];
export const OPENROUTER_BASE = "https://openrouter.ai/api/v1";

/** The providers that have a key, in the owner's order. */
export function providerPlan(keys = {}) {
  const plan = [];
  if (keys.nvidia) plan.push({ id: "nvidia", label: "NVIDIA", key: keys.nvidia, models: NVIDIA_MODELS });
  if (keys.gemini) plan.push({ id: "gemini", label: "Gemini", key: keys.gemini, models: [] });
  if (keys.openrouter) plan.push({ id: "openrouter", label: "OpenRouter", key: keys.openrouter, models: [keys.openrouterModel || "openrouter/auto"] });
  if (keys.openai) plan.push({ id: "openai", label: "OpenAI", key: keys.openai, models: [keys.openaiModel || "gpt-4o-mini"] });
  return plan;
}

/** The chat body both NVIDIA and OpenRouter accept. */
export function chatBody(model, prompt, maxTokens = 8192) {
  return {
    model,
    temperature: 0.55,
    max_tokens: maxTokens,
    messages: [
      { role: "system", content: "You write complete web pages. Answer with raw HTML only." },
      { role: "user", content: prompt },
    ],
  };
}
