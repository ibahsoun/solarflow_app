import type { AiPlanInput } from "../ai-plan.types";

const SCHEMA_HINT =
  '{"plans":[{"tier":"ECONOMY|BALANCED|PREMIUM","systemSizeKw":number,"panelCount":integer,' +
  '"inverterSizeKw":number,"batteryKwh":number,"estTotalCost":number,"estMonthlySavings":number,' +
  '"paybackYears":number,"installationNotes":string,"features":string[],"warnings":string[]}]}';

/** Builds the system+user messages shared by the real providers. */
export function buildPrompt(
  input: AiPlanInput,
  strict: boolean,
): { system: string; user: string } {
  const system =
    "You are a solar PV sizing assistant for the Lebanese market. All monetary values are in USD. " +
    "Produce exactly THREE tiers — ECONOMY, BALANCED, PREMIUM — sized for the client's usage. " +
    `Respond with STRICT JSON only, matching this shape: ${SCHEMA_HINT}. No prose, no markdown fences.` +
    (strict
      ? " Your previous response could not be parsed as JSON. Return ONLY minified valid JSON, nothing else."
      : "");

  const user =
    `Site and tuning inputs (JSON):\n${JSON.stringify(input)}\n\n` +
    "Compute estTotalCost from the tuning costs plus the per-tier margin. Value estMonthlySavings " +
    "using tariffUsdPerKwh (capped at the client's monthly bill when provided). Size the array with " +
    "the performance ratio (efficiencyThreshold) and irradiance × irradianceAdj. Add a budget warning " +
    "in `warnings` for any tier whose estTotalCost exceeds budgetUsd.";

  return { system, user };
}
