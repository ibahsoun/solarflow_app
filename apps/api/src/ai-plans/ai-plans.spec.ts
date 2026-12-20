import { UnprocessableEntityException } from "@nestjs/common";
import { aiPlansResponseSchema } from "./ai-plan.schema";
import { AiPlansService } from "./ai-plans.service";
import { mergeTuning, type AiPlanInput } from "./ai-plan.types";
import type { AiGenerateOptions } from "./providers/ai-provider";

const VALID_PAYLOAD = {
  plans: (["ECONOMY", "BALANCED", "PREMIUM"] as const).map((tier) => ({
    tier,
    systemSizeKw: 5,
    panelCount: 11,
    inverterSizeKw: 5.5,
    batteryKwh: 8,
    estTotalCost: 10000,
    estMonthlySavings: 150,
    paybackYears: 5.5,
    installationNotes: "Standard install.",
    features: ["feature"],
    warnings: [],
  })),
};
const VALID_JSON = JSON.stringify(VALID_PAYLOAD);
const BROKEN_JSON = "Sure! here are the plans: {plans: not valid]";

const INPUT: AiPlanInput = {
  propertyType: "RESIDENTIAL",
  budgetUsd: 20000,
  monthlyBillUsd: 150,
  dailyUsageKwh: 20,
  roofAreaM2: 50,
  irradiance: 5,
  backupHours: 8,
  generatorHoursPerDay: 5,
  gridAvailabilityHours: 12,
  appliances: [],
  batteryBackupPref: null,
  inverterPref: null,
  tuning: mergeTuning({}),
};

// Minimal provider stubs (cast to the abstract type when injected).
const validProvider = { name: "stub", generate: () => Promise.resolve(VALID_JSON) };
const alwaysInvalidProvider = { name: "stub", generate: () => Promise.resolve(BROKEN_JSON) };
const recoversOnRetryProvider = {
  name: "stub",
  generate: (_input: AiPlanInput, opts: AiGenerateOptions) =>
    Promise.resolve(opts.strict ? VALID_JSON : BROKEN_JSON),
};

// requestPlans only touches the provider + schema + logger, not Prisma.
function makeService(provider: unknown): AiPlansService {
  return new AiPlansService({} as never, provider as never);
}
function requestPlans(service: AiPlansService) {
  return (service as unknown as { requestPlans: (i: AiPlanInput) => Promise<unknown[]> }).requestPlans(
    INPUT,
  );
}

describe("AI plan JSON validation", () => {
  it("accepts a well-formed three-tier payload", () => {
    const parsed = aiPlansResponseSchema.safeParse(VALID_PAYLOAD);
    expect(parsed.success).toBe(true);
  });

  it("rejects payloads missing a tier or with the wrong count", () => {
    expect(aiPlansResponseSchema.safeParse({ plans: VALID_PAYLOAD.plans.slice(0, 2) }).success).toBe(false);
    const dupe = { plans: [VALID_PAYLOAD.plans[0], VALID_PAYLOAD.plans[0], VALID_PAYLOAD.plans[0]] };
    expect(aiPlansResponseSchema.safeParse(dupe).success).toBe(false); // not three distinct tiers
  });

  it("rejects negative / non-numeric fields", () => {
    const bad = { plans: VALID_PAYLOAD.plans.map((p) => ({ ...p, systemSizeKw: -1 })) };
    expect(aiPlansResponseSchema.safeParse(bad).success).toBe(false);
  });

  it("returns plans on the first valid response (no retry needed)", async () => {
    const plans = await requestPlans(makeService(validProvider));
    expect(plans).toHaveLength(3);
  });

  it("retries once with a stricter instruction and recovers", async () => {
    const plans = await requestPlans(makeService(recoversOnRetryProvider));
    expect(plans).toHaveLength(3);
  });

  it("surfaces a clean 422 (never raw output) when both attempts fail", async () => {
    await expect(requestPlans(makeService(alwaysInvalidProvider))).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
  });
});
