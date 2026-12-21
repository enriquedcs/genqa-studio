import { LLMProvider } from "./llm/provider";
import { AgentId } from "./types";
import { ValidationError, extractJson } from "./validate";

/** A deterministic rule that code runs on the agent's output. */
export interface Check {
  id: string;
  passed: boolean;
  severity: "error" | "warning";
  message: string;
}

/**
 * The five building blocks of a GenQA agent:
 *  1. a role and instructions (the system prompt),
 *  2. a prompt built from the previous artifacts,
 *  3. a parser that turns JSON into a typed artifact,
 *  4. code checks that the model cannot talk its way around,
 *  5. an optional finalize step where code adds what code does best.
 */
export interface AgentDefinition<I, O> {
  id: AgentId;
  name: string;
  role: string;
  description: string;
  instructions: string;
  buildPrompt(input: I): string;
  parse(data: unknown): O;
  check?(output: O, input: I): Check[];
  finalize?(output: O, input: I): O;
}

export interface AgentRun<O> {
  agentId: AgentId;
  output: O;
  checks: Check[];
  attempts: number;
  model: string;
  durationMs: number;
  usage?: { inputTokens: number; outputTokens: number };
  /** True when every model answer for this run came from the cache. */
  cached?: boolean;
}

export interface RunOptions {
  /** How many times to ask again when the output fails validation. */
  maxAttempts?: number;
  temperature?: number;
}

export class AgentFailedError extends Error {
  constructor(public readonly agentId: AgentId, public readonly cause: unknown) {
    super(`${agentId} failed: ${(cause as Error)?.message ?? String(cause)}`);
    this.name = "AgentFailedError";
  }
}

export async function runAgent<I, O>(
  agent: AgentDefinition<I, O>,
  input: I,
  llm: LLMProvider,
  options: RunOptions = {},
): Promise<AgentRun<O>> {
  const maxAttempts = options.maxAttempts ?? 2;
  const started = Date.now();
  const basePrompt = agent.buildPrompt(input);
  let prompt = basePrompt;
  let lastError: unknown;
  const usage = { inputTokens: 0, outputTokens: 0 };
  let allCached = true;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const response = await llm.complete({
      agentId: agent.id,
      system: `You are the ${agent.name}, ${agent.role}.\n\n${agent.instructions}`,
      prompt,
      json: true,
      temperature: options.temperature,
    });
    if (!response.cached) allCached = false;
    if (response.usage) {
      usage.inputTokens += response.usage.inputTokens;
      usage.outputTokens += response.usage.outputTokens;
    }

    try {
      let output = agent.parse(extractJson(response.text));
      if (agent.finalize) output = agent.finalize(output, input);
      const checks = agent.check ? agent.check(output, input) : [];
      return {
        agentId: agent.id,
        output,
        checks,
        attempts: attempt,
        model: response.model,
        durationMs: Date.now() - started,
        usage: usage.inputTokens || usage.outputTokens ? usage : undefined,
        cached: allCached || undefined,
      };
    } catch (err) {
      lastError = err;
      if (!(err instanceof ValidationError)) break;
      // Self-correction: show the model exactly what code rejected.
      prompt =
        `${basePrompt}\n\nYour previous answer was rejected by validation:\n` +
        err.issues.map((i) => `- ${i}`).join("\n") +
        `\nAnswer again with the corrected JSON only.`;
    }
  }
  throw new AgentFailedError(agent.id, lastError);
}

/** Helpers to build readable prompts from earlier artifacts. */
export function section(title: string, value: unknown): string {
  // Compact JSON: models read it just as well, and indentation costs tokens.
  const body = typeof value === "string" ? value : JSON.stringify(value);
  return `## ${title}\n${body}`;
}

export function check(id: string, passed: boolean, message: string, severity: Check["severity"] = "error"): Check {
  return { id, passed, message, severity };
}
