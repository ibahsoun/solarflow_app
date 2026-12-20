import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AiPlansController } from "./ai-plans.controller";
import { AiPlansService } from "./ai-plans.service";
import { AiProviderService } from "./providers/ai-provider";
import { MockAiProvider } from "./providers/mock-ai.provider";
import { ClaudeAiProvider } from "./providers/claude-ai.provider";
import { OpenAiProvider } from "./providers/openai-ai.provider";

@Module({
  controllers: [AiPlansController],
  providers: [
    AiPlansService,
    {
      // Pick the implementation from AI_PROVIDER (defaults to the mock).
      provide: AiProviderService,
      inject: [ConfigService],
      useFactory: (config: ConfigService): AiProviderService => {
        switch (config.get<string>("AI_PROVIDER")) {
          case "anthropic":
            return new ClaudeAiProvider(config);
          case "openai":
            return new OpenAiProvider(config);
          default:
            return new MockAiProvider(config);
        }
      },
    },
  ],
})
export class AiPlansModule {}
