import { CompletionRequest, CompletionResponse, LLMProvider, postJson } from "./provider";

export interface AnthropicOptions {
  apiKey: string;
  model?: string;
  baseUrl?: string;
}

export class AnthropicProvider implements LLMProvider {
  readonly name = "anthropic";
  private readonly model: string;
  private readonly baseUrl: string;

  constructor(private readonly options: AnthropicOptions) {
    this.model = options.model ?? "claude-sonnet-5-5";
    this.baseUrl = options.baseUrl ?? "https://api.anthropic.com";
  }

  async complete(req: CompletionRequest): Promise<CompletionResponse> {
    const system = req.json
      ? `${req.system}\n\nAnswer with a single JSON object and nothing else.`
      : req.system;
    const data = await postJson(
      this.name,
      `${this.baseUrl}/v1/messages`,
      {
        model: req.model ?? this.model,
        max_tokens: req.maxTokens ?? 4096,
        temperature: req.temperature ?? 0.2,
        system,
        messages: [{ role: "user", content: req.prompt }],
      },
      { "x-api-key": this.options.apiKey, "anthropic-version": "2023-06-01" },
    );
    const text = (data.content ?? [])
      .filter((block: any) => block.type === "text")
      .map((block: any) => block.text)
      .join("");
    return {
      text,
      model: data.model ?? req.model ?? this.model,
      usage: data.usage
        ? { inputTokens: data.usage.input_tokens, outputTokens: data.usage.output_tokens }
        : undefined,
    };
  }
}
