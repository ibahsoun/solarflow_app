import {
  Injectable,
  InternalServerErrorException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AiPlanInput } from "../ai-plan.types";
import { AiProviderService, type AiGenerateOptions } from "./ai-provider";
import { buildPrompt } from "./prompt";

interface OpenAiResponse {
  choices: Array<{ message: { content: string } }>;
}

/** OpenAI provider (Chat Completions via fetch — no SDK dependency). */
@Injectable()
export class OpenAiProvider extends AiProviderService {
  readonly name = "openai";

  constructor(private readonly config: ConfigService) {
    super();
  }

  async generate(input: AiPlanInput, opts: AiGenerateOptions): Promise<string> {
    const apiKey = this.config.get<string>("OPENAI_API_KEY");
    if (!apiKey) {
      throw new ServiceUnavailableException("OPENAI_API_KEY is not configured");
    }
    const model = this.config.get<string>("AI_MODEL") ?? "gpt-4o-mini";
    const { system, user } = buildPrompt(input, opts.strict);

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new InternalServerErrorException(`OpenAI request failed: ${res.status} ${detail}`);
    }
    const body = (await res.json()) as OpenAiResponse;
    return body.choices?.[0]?.message?.content ?? "";
  }
}
