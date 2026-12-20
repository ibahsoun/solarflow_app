import type { AiTuningSettings } from "@solarflow/shared";

/** Everything the provider needs to size & price the three tiers. */
export interface AiPlanInput {
  propertyType: string;
  budgetUsd: number | null;
  monthlyBillUsd: number | null;
  dailyUsageKwh: number | null;
  roofAreaM2: number | null;
  irradiance: number | null;
  backupHours: number | null;
  generatorHoursPerDay: number | null;
  gridAvailabilityHours: number | null;
  appliances: string[];
  batteryBackupPref: string | null;
  inverterPref: string | null;
  tuning: AiTuningSettings;
}

/** Applied per-field when Company.aiSettings is null/partial (the fallback). */
export const DEFAULT_AI_TUNING: AiTuningSettings = {
  margins: { economy: 0.15, balanced: 0.22, premium: 0.3 },
  efficiencyThreshold: 0.78,
  irradianceAdj: 1.0,
  costs: { panelPerKw: 700, inverterPerKw: 250, batteryPerKwh: 400, baseInstall: 500 },
  panelWatt: 450,
  tariffUsdPerKwh: 0.15,
};

/**
 * Merge a (possibly partial) stored Company.aiSettings over DEFAULT_AI_TUNING so
 * the AI generator and the Settings screen always see a complete, valid config.
 * Shared by AiPlansService (M5) and Settings/Company (M11).
 */
export function mergeTuning(raw: unknown): AiTuningSettings {
  const s = (raw ?? {}) as Partial<AiTuningSettings>;
  return {
    margins: { ...DEFAULT_AI_TUNING.margins, ...(s.margins ?? {}) },
    efficiencyThreshold: s.efficiencyThreshold ?? DEFAULT_AI_TUNING.efficiencyThreshold,
    irradianceAdj: s.irradianceAdj ?? DEFAULT_AI_TUNING.irradianceAdj,
    costs: { ...DEFAULT_AI_TUNING.costs, ...(s.costs ?? {}) },
    panelWatt: s.panelWatt ?? DEFAULT_AI_TUNING.panelWatt,
    tariffUsdPerKwh: s.tariffUsdPerKwh ?? DEFAULT_AI_TUNING.tariffUsdPerKwh,
  };
}
