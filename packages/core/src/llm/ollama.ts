import { CompletionRequest, CompletionResponse, LLMProvider, postJson } from "./provider";

export interface OllamaOptions {
  model?: string;
  baseUrl?: string;
}

/** A local model: no API key, no data leaves your machine. */
export class OllamaProvider implements LLMProvider {
  readonly name = "ollama";
  private readonly model: string;
  private readonly baseUrl: string;

  constructor(options: OllamaOptions = {}) {
    this.model = options.model ?? "qwen2.5-coder:7b";
    this.baseUrl = options.baseUrl ?? "http://localhost:11434";
  }

  async complete(req: CompletionRequest): Promise<CompletionResponse> {
    const data = await postJson(
      this.name,
      `${this.baseUrl}/api/chat`,
      {
        model: req.model ?? this.model,
        stream: false,
        format: req.json ? "json" : undefined,
        options: { temperature: req.temperature ?? 0.2 },
        messages: [
          { role: "system", content: req.system },
          { role: "user", content: req.prompt },
        ],
      },
      {},
    );
    return {
      text: data.message?.content ?? "",
      model: data.model ?? req.model ?? this.model,
      usage:
        data.prompt_eval_count !== undefined
          ? { inputTokens: data.prompt_eval_count, outputTokens: data.eval_count ?? 0 }
          : undefined,
    };
  }
}
