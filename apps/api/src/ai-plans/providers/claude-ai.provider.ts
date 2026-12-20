import {
  Injectable,
  InternalServerErrorException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AiPlanInput } from "../ai-plan.types";
import { AiProviderService, type AiGenerateOptions } from "./ai-provider";
import { buildPrompt } from "./prompt";

interface AnthropicResponse {
  content: Array<{ type: string; text?: string }>;
}

/** Anthropic Claude provider (Messages API via fetch — no SDK dependency). */
@Injectable()
export class ClaudeAiProvider extends AiProviderService {
  readonly name = "anthropic";

  constructor(private readonly config: ConfigService) {
    super();
  }

  async generate(input: AiPlanInput, opts: AiGenerateOptions): Promise<string> {
    const apiKey = this.config.get<string>("ANTHROPIC_API_KEY");
    if (!apiKey) {
      throw new ServiceUnavailableException("ANTHROPIC_API_KEY is not configured");
    }
    const model = this.config.get<string>("AI_MODEL") ?? "claude-sonnet-4-6";
    const { system, user } = buildPrompt(input, opts.strict);

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model,
        max_tokens: 1500,
        system,
        messages: [{ role: "user", content: user }],
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new InternalServerErrorException(`Claude request failed: ${res.status} ${detail}`);
    }
    const body = (await res.json()) as AnthropicResponse;
    return body.content?.map((c) => c.text ?? "").join("") ?? "";
  }
}
