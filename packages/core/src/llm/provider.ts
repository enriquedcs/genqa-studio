/**
 * A vendor-neutral model layer.
 *
 * Every agent in GenQA Studio talks to a model through this one interface,
 * so the same agent runs on Claude, GPT, a local Ollama model, or the
 * deterministic mock used in tests and in the book's exercises.
 */

export interface CompletionRequest {
  /** Which agent is asking. Providers use it for logging; the mock uses it to pick a fixture. */
  agentId: string;
  system: string;
  prompt: string;
  /** Ask the model to answer with JSON only. */
  json?: boolean;
  temperature?: number;
  maxTokens?: number;
  /** Use this model instead of the provider's default (set per agent by ModelRouter). */
  model?: string;
}

export interface CompletionResponse {
  text: string;
  model: string;
  usage?: { inputTokens: number; outputTokens: number };
  /** True when the answer came from the cache and cost nothing. */
  cached?: boolean;
}

export interface LLMProvider {
  readonly name: string;
  complete(request: CompletionRequest): Promise<CompletionResponse>;
}

export class ProviderError extends Error {
  constructor(
    public readonly provider: string,
    message: string,
    public readonly status?: number,
  ) {
    super(`[${provider}] ${message}`);
    this.name = "ProviderError";
  }
}

export async function postJson(
  provider: string,
  url: string,
  body: unknown,
  headers: Record<string, string>,
): Promise<any> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new ProviderError(provider, `HTTP ${res.status}: ${detail.slice(0, 500)}`, res.status);
  }
  return res.json();
}
