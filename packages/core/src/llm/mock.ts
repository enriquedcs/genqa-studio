import type { AgentId } from "../types";
import { MOCK_FIXTURES } from "./fixtures";
import { CompletionRequest, CompletionResponse, LLMProvider } from "./provider";

export interface MockOptions {
  /** Override or add answers per agent. A function receives the request. */
  responses?: Partial<Record<AgentId, unknown | ((req: CompletionRequest) => unknown)>>;
  /** Simulated latency, so the UI shows the pipeline progressing. */
  delayMs?: number;
}

/** A deterministic "model" for tests, demos and the book's first chapters. */
export class MockProvider implements LLMProvider {
  readonly name = "mock";
  readonly calls: CompletionRequest[] = [];

  constructor(private readonly options: MockOptions = {}) {}

  async complete(req: CompletionRequest): Promise<CompletionResponse> {
    this.calls.push(req);
    if (this.options.delayMs) await new Promise((r) => setTimeout(r, this.options.delayMs));
    const id = req.agentId as AgentId;
    const override = this.options.responses?.[id];
    const answer =
      typeof override === "function" ? (override as (r: CompletionRequest) => unknown)(req) : override ?? MOCK_FIXTURES[id];
    if (answer === undefined) throw new Error(`MockProvider has no answer for agent "${req.agentId}"`);
    const text = typeof answer === "string" ? answer : JSON.stringify(answer);
    return { text, model: "mock-1", usage: { inputTokens: Math.ceil(req.prompt.length / 4), outputTokens: Math.ceil(text.length / 4) } };
  }
}
