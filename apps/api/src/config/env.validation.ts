import { z } from "zod";

/** Treats an unset OR blank ("") env var as absent. */
const emptyToUndefined = (v: unknown) => (v === "" ? undefined : v);

/**
 * Validated environment schema (see .env.example). `@nestjs/config` runs this at
 * boot, so a missing/malformed var fails fast instead of surfacing at runtime.
 * Only the vars Milestone 1 actually needs are required; integration keys
 * (Supabase storage, AI provider, WhatsApp) are added as their milestones land.
 */
const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  WEB_ORIGIN: z.string().url().default("http://localhost:5173"),

  // Database (Supabase Postgres). DATABASE_URL is the pooled connection used at
  // runtime; DIRECT_URL is the direct/session connection used by Prisma Migrate.
  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().min(1).optional(),

  // JWT auth. Access tokens are short-lived; refresh tokens longer. Secrets must
  // be set (the .env.example placeholders are fine for local dev only).
  JWT_ACCESS_SECRET: z.string().min(8),
  JWT_REFRESH_SECRET: z.string().min(8),
  JWT_ACCESS_TTL: z.string().min(1).default("15m"),
  JWT_REFRESH_TTL: z.string().min(1).default("7d"),

  // Supabase Storage (image uploads). Optional so the app boots without them;
  // upload endpoints fail with a clear error until they're set. Blank values in
  // .env are treated as unset.
  SUPABASE_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  SUPABASE_SERVICE_ROLE_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  SUPABASE_STORAGE_BUCKET: z.preprocess(
    emptyToUndefined,
    z.string().min(1).default("solarflow-uploads"),
  ),

  // AI provider (server-side only). Defaults to the deterministic mock so local
  // dev never burns API credits.
  AI_PROVIDER: z.preprocess(
    emptyToUndefined,
    z.enum(["mock", "anthropic", "openai"]).default("mock"),
  ),
  AI_MODEL: z.preprocess(emptyToUndefined, z.string().optional()),
  ANTHROPIC_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  OPENAI_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  // Test hook for the mock: "once" = invalid first attempt then valid on the
  // stricter retry; "always" = invalid both times (exercises the clean error).
  AI_MOCK_FORCE_INVALID: z.preprocess(
    emptyToUndefined,
    z.enum(["off", "once", "always"]).default("off"),
  ),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  return parsed.data;
}
