import type { AiPlanInput } from "../ai-plan.types";

export interface AiGenerateOptions {
  /** True on the retry — providers should add a stricter "JSON only" instruction. */
  strict: boolean;
}

/**
 * Provider abstraction (§7). Returns the RAW text from the model; parsing and
 * Zod validation live in the service so every provider is treated identically.
 * Swappable via the AI_PROVIDER env var (mock | anthropic | openai).
 */
export abstract class AiProviderService {
  abstract readonly name: string;
  abstract generate(input: AiPlanInput, opts: AiGenerateOptions): Promise<string>;
}
