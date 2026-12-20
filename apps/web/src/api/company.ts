import type { AiTuningSettings, CompanyDto, Currency } from "@solarflow/shared";
import { apiFetch } from "../lib/apiClient";
import { getAccessToken } from "../lib/authStorage";

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000";

export function getCompany(): Promise<CompanyDto> {
  return apiFetch<CompanyDto>("/company");
}

export interface CompanyProfileInput {
  name?: string;
  vatNumber?: string;
  email?: string;
  phone?: string;
  hqAddress?: string;
  primaryCurrency?: Currency;
  usdToLbpRate?: number;
}

export function updateCompany(input: CompanyProfileInput): Promise<CompanyDto> {
  return apiFetch<CompanyDto>("/company", { method: "PATCH", body: input });
}

export function getAiTuning(): Promise<AiTuningSettings> {
  return apiFetch<AiTuningSettings>("/company/ai-tuning");
}

export function updateAiTuning(input: Partial<AiTuningSettings>): Promise<AiTuningSettings> {
  return apiFetch<AiTuningSettings>("/company/ai-tuning", { method: "PATCH", body: input });
}

export async function uploadCompanyLogo(file: File): Promise<CompanyDto> {
  const form = new FormData();
  form.append("file", file);
  const token = getAccessToken();
  const res = await fetch(`${BASE_URL}/company/logo`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(body.message ?? `Upload failed (${res.status})`);
  }
  return (await res.json()) as CompanyDto;
}
