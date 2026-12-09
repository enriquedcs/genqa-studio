import { AnthropicProvider } from "./anthropic";
import { MockProvider } from "./mock";
import { OllamaProvider } from "./ollama";
import { OpenAIProvider } from "./openai";
import { LLMProvider } from "./provider";

export * from "./provider";
export { AnthropicProvider, MockProvider, OllamaProvider, OpenAIProvider };
export { MOCK_FIXTURES } from "./fixtures";

export type ProviderName = "mock" | "anthropic" | "openai" | "ollama";

/**
 * Pick a provider from environment variables:
 *   GENQA_PROVIDER = mock | anthropic | openai | ollama   (default: mock)
 *   GENQA_MODEL    = model name (optional)
 *   ANTHROPIC_API_KEY, OPENAI_API_KEY, OPENAI_BASE_URL, OLLAMA_BASE_URL
 */
export function createProvider(env: Record<string, string | undefined> = process.env): LLMProvider {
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
