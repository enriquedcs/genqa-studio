import { CompletionRequest, CompletionResponse, LLMProvider, postJson } from "./provider";

export interface OpenAIOptions {
  apiKey: string;
  model?: string;
  /** Any OpenAI-compatible endpoint (Azure, Groq, LM Studio, vLLM...). */
  baseUrl?: string;
}

export class OpenAIProvider implements LLMProvider {
  readonly name = "openai";
  private readonly model: string;
  private readonly baseUrl: string;

  constructor(private readonly options: OpenAIOptions) {
    this.model = options.model ?? "gpt-4.1-mini";
    this.baseUrl = options.baseUrl ?? "https://api.openai.com/v1";
  }

  async complete(req: CompletionRequest): Promise<CompletionResponse> {
    const data = await postJson(
      this.name,
      `${this.baseUrl}/chat/completions`,
      {
        model: req.model ?? this.model,
        temperature: req.temperature ?? 0.2,
        max_tokens: req.maxTokens ?? 4096,
        response_format: req.json ? { type: "json_object" } : undefined,
        messages: [
          { role: "system", content: req.system },
          { role: "user", content: req.prompt },
        ],
      },
      { authorization: `Bearer ${this.options.apiKey}` },
    );
    return {
      text: data.choices?.[0]?.message?.content ?? "",
      model: data.model ?? req.model ?? this.model,
      usage: data.usage
        ? { inputTokens: data.usage.prompt_tokens, outputTokens: data.usage.completion_tokens }
        : undefined,
    };
  }
}
