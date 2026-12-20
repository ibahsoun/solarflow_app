import { z } from "zod";

/** Strict schema the provider's JSON must satisfy (§7). */
const tierSchema = z.object({
  tier: z.enum(["ECONOMY", "BALANCED", "PREMIUM"]),
  systemSizeKw: z.number().positive(),
  panelCount: z.number().int().positive(),
  inverterSizeKw: z.number().positive(),
  batteryKwh: z.number().nonnegative(),
  estTotalCost: z.number().nonnegative(),
  estMonthlySavings: z.number().nonnegative(),
  paybackYears: z.number().nonnegative(),
  installationNotes: z.string(),
  features: z.array(z.string()),
  warnings: z.array(z.string()),
});

export const aiPlansResponseSchema = z
  .object({ plans: z.array(tierSchema).length(3) })
  .refine((d) => new Set(d.plans.map((p) => p.tier)).size === 3, {
    message: "plans must contain all three distinct tiers",
  });

export type AiPlansResponse = z.infer<typeof aiPlansResponseSchema>;
export type AiPlanTierResult = z.infer<typeof tierSchema>;
