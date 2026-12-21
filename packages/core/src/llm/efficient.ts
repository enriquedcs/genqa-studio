/**
 * Cost controls that wrap any provider. Agents do not change.
 *
 * - ModelRouter: a different model per agent (GENQA_MODEL_<AGENT>), so simple,
 *   structured agents can use a cheaper model and the hard ones a stronger one.
 * - CachedProvider: the same question to the same model is answered from memory,
 *   at no cost. Re-running a module, or a stage you already ran, is free.
 */
import type { CompletionRequest, CompletionResponse, LLMProvider } from "./provider";

/** Environment key for an agent's model, e.g. "static-tester" -> GENQA_MODEL_STATIC_TESTER. */
export const modelEnvKey = (agentId: string) => `GENQA_MODEL_${agentId.toUpperCase().replace(/-/g, "_")}`;

export class ModelRouter implements LLMProvider {
  readonly name: string;
  constructor(
    private readonly inner: LLMProvider,
    private readonly models: Record<string, string>,
  ) {
    this.name = inner.name;
  }
  complete(req: CompletionRequest): Promise<CompletionResponse> {
    const model = req.model ?? this.models[req.agentId];
    return this.inner.complete(model ? { ...req, model } : req);
  }
}

/** Reads GENQA_MODEL_<AGENT> variables into { agentId: model }. */
export function modelsFromEnv(env: Record<string, string | undefined>, agentIds: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of agentIds) {
    const value = env[modelEnvKey(id)];
    if (value) out[id] = value;
  }
  return out;
}

/** Small, dependency-free string hash (FNV-1a, 32-bit), enough for cache keys. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16) + ":" + text.length;
}

type Store = Map<string, CompletionResponse>;
// One store per server process, kept across requests (and across hot reloads in development).
const globalStore: Store = ((globalThis as any).__genqaCache ??= new Map()) as Store;

export class CachedProvider implements LLMProvider {
  readonly name: string;
  constructor(
    private readonly inner: LLMProvider,
    private readonly store: Store = globalStore,
    private readonly maxEntries = 500,
  ) {
    this.name = inner.name;
  }

  async complete(req: CompletionRequest): Promise<CompletionResponse> {
    const key = hash(
      [this.inner.name, req.model ?? "", req.system, req.prompt, req.json ? "json" : "", String(req.temperature ?? "")].join("\u0000"),
    );
    const hit = this.store.get(key);
    if (hit) return { ...hit, usage: { inputTokens: 0, outputTokens: 0 }, cached: true };
    const res = await this.inner.complete(req);
    if (this.store.size >= this.maxEntries) this.store.delete(this.store.keys().next().value as string);
    this.store.set(key, res);
    return res;
  }
}
