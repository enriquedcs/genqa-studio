import { AnthropicProvider } from "./anthropic";
import { MockProvider } from "./mock";
import { OllamaProvider } from "./ollama";
import { OpenAIProvider } from "./openai";
import { CachedProvider, ModelRouter, modelsFromEnv } from "./efficient";
import { LLMProvider } from "./provider";

export * from "./provider";
export { AnthropicProvider, MockProvider, OllamaProvider, OpenAIProvider };
export { MOCK_FIXTURES } from "./fixtures";
export { CachedProvider, ModelRouter, modelEnvKey, modelsFromEnv } from "./efficient";

const AGENT_IDS = [
  "requirements-analyst",
  "static-tester",
  "test-architect",
  "test-planner",
  "test-designer",
  "automation-engineer",
  "peer-reviewer",
  "bug-reporter",
] as const;

export type ProviderName = "mock" | "anthropic" | "openai" | "ollama";

/**
 * Pick a provider from environment variables:
 *   GENQA_PROVIDER = mock | anthropic | openai | ollama   (default: mock)
 *   GENQA_MODEL    = model name (optional)
 *   GENQA_MODEL_<AGENT> = model for one agent, e.g. GENQA_MODEL_STATIC_TESTER (optional)
 *   GENQA_CACHE    = on | off (default: on) — answer repeated questions from memory, at no cost
 *   ANTHROPIC_API_KEY, OPENAI_API_KEY, OPENAI_BASE_URL, OLLAMA_BASE_URL
 */
export function createProvider(env: Record<string, string | undefined> = process.env): LLMProvider {
  const base = createBaseProvider(env);
  if (base.name === "mock") return base; // fixed answers: nothing to save
  const routed = new ModelRouter(base, modelsFromEnv(env, AGENT_IDS));
  return (env.GENQA_CACHE ?? "on").toLowerCase() === "off" ? routed : new CachedProvider(routed);
}

function createBaseProvider(env: Record<string, string | undefined>): LLMProvider {
  const name = (env.GENQA_PROVIDER ?? "mock").toLowerCase() as ProviderName;
  const model = env.GENQA_MODEL || undefined;
  switch (name) {
    case "anthropic":
      if (!env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is required when GENQA_PROVIDER=anthropic");
      return new AnthropicProvider({ apiKey: env.ANTHROPIC_API_KEY, model });
    case "openai":
      if (!env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is required when GENQA_PROVIDER=openai");
      return new OpenAIProvider({ apiKey: env.OPENAI_API_KEY, model, baseUrl: env.OPENAI_BASE_URL || undefined });
    case "ollama":
      return new OllamaProvider({ model, baseUrl: env.OLLAMA_BASE_URL || undefined });
    case "mock":
      return new MockProvider({ delayMs: Number(env.GENQA_MOCK_DELAY_MS ?? 0) });
    default:
      throw new Error(`Unknown GENQA_PROVIDER "${name}". Use mock, anthropic, openai or ollama.`);
  }
}
