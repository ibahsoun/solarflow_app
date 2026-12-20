import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AiPlanInput } from "../ai-plan.types";
import { AiProviderService, type AiGenerateOptions } from "./ai-provider";

interface TierSpec {
  tier: "ECONOMY" | "BALANCED" | "PREMIUM";
  sizeFactor: number;
  batteryFactor: number;
  marginKey: "economy" | "balanced" | "premium";
  features: string[];
  notes: string;
}

const TIERS: TierSpec[] = [
  {
    tier: "ECONOMY",
    sizeFactor: 0.8,
    batteryFactor: 0.4,
    marginKey: "economy",
    features: ["Grid-tie with minimal battery backup", "Covers ~80% of daily usage", "Fastest payback"],
    notes: "Entry-level grid-tie system with essential-loads backup.",
  },
  {
    tier: "BALANCED",
    sizeFactor: 1.0,
    batteryFactor: 0.8,
    marginKey: "balanced",
    features: ["Hybrid inverter, day + night coverage", "Right-sized for full daily usage", "Best value/performance balance"],
    notes: "Hybrid system sized to cover typical daily consumption.",
  },
  {
    tier: "PREMIUM",
    sizeFactor: 1.25,
    batteryFactor: 1.2,
    marginKey: "premium",
    features: ["Whole-home backup capacity", "Headroom for EV / future expansion", "Premium-tier panels and inverter"],
    notes: "Oversized premium system with whole-home backup.",
  },
];

const round1 = (n: number) => Math.round(n * 10) / 10;
const round0 = (n: number) => Math.round(n);

/**
 * Deterministic local provider — no API credits. Given the same inputs it
 * always returns the same plans, so it's reproducible in tests. Honours
 * AI_MOCK_FORCE_INVALID to exercise the validation/retry/error paths.
 */
@Injectable()
export class MockAiProvider extends AiProviderService {
  readonly name = "mock";

  constructor(private readonly config: ConfigService) {
    super();
  }

  generate(input: AiPlanInput, opts: AiGenerateOptions): Promise<string> {
    const force = this.config.get<string>("AI_MOCK_FORCE_INVALID") ?? "off";
    if (force === "always" || (force === "once" && !opts.strict)) {
      return Promise.resolve("Sure! Here are the plans: {plans: broken json, not valid]");
    }

    const { tuning } = input;
    const daily =
      input.dailyUsageKwh ??
      (input.monthlyBillUsd ? input.monthlyBillUsd / tuning.tariffUsdPerKwh / 30 : 12);
    const irr = (input.irradiance ?? 5) * tuning.irradianceAdj;
    const pr = tuning.efficiencyThreshold;
    const baseKw = daily / (irr * pr);

    const plans = TIERS.map((spec) => {
      const systemSizeKw = round1(baseKw * spec.sizeFactor);
      const panelCount = Math.max(1, Math.ceil((systemSizeKw * 1000) / tuning.panelWatt));
      const inverterSizeKw = round1(systemSizeKw * 1.1);
      const batteryKwh = round1(daily * spec.batteryFactor);

      const hardware =
        systemSizeKw * tuning.costs.panelPerKw +
        systemSizeKw * tuning.costs.inverterPerKw +
        batteryKwh * tuning.costs.batteryPerKwh +
        tuning.costs.baseInstall;
      const estTotalCost = round0(hardware * (1 + tuning.margins[spec.marginKey]));

      const monthlyGenKwh = systemSizeKw * irr * pr * 30;
      const grossSavings = monthlyGenKwh * tuning.tariffUsdPerKwh;
      const estMonthlySavings = round0(
        input.monthlyBillUsd ? Math.min(grossSavings, input.monthlyBillUsd) : grossSavings,
      );
      const paybackYears =
        estMonthlySavings > 0 ? round1(estTotalCost / (estMonthlySavings * 12)) : 0;

      return {
        tier: spec.tier,
        systemSizeKw,
        panelCount,
        inverterSizeKw,
        batteryKwh,
        estTotalCost,
        estMonthlySavings,
        paybackYears,
        installationNotes: spec.notes,
        features: spec.features,
        warnings: [] as string[],
      };
    });

    return Promise.resolve(JSON.stringify({ plans }));
  }
}
