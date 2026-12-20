import type {
  Paginated,
  SiteSurveyDto,
  SiteSurveyListItemDto,
  SurveyImageKind,
  SurveyStatus,
} from "@solarflow/shared";
import { apiFetch } from "../lib/apiClient";
import { getAccessToken } from "../lib/authStorage";

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000";

export interface SiteSurveyListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: SurveyStatus;
}

function toQuery(params: SiteSurveyListParams): string {
  const q = new URLSearchParams();
  if (params.page) q.set("page", String(params.page));
  if (params.pageSize) q.set("pageSize", String(params.pageSize));
  if (params.search) q.set("search", params.search);
  if (params.status) q.set("status", params.status);
  const s = q.toString();
  return s ? `?${s}` : "";
}

/** Company-scoped, paginated, searchable site-survey list across all clients. */
export function listSiteSurveys(
  params: SiteSurveyListParams,
): Promise<Paginated<SiteSurveyListItemDto>> {
  return apiFetch<Paginated<SiteSurveyListItemDto>>(`/site-surveys${toQuery(params)}`);
}

export interface SurveyInput {
  clientId: string;
  monthlyBill?: number;
  dailyUsageKwh?: number;
  roofAreaM2?: number;
  backupHours?: number;
  generatorHoursPerDay?: number;
  gridAvailabilityHours?: number;
  appliances?: string[];
  batteryBackupPref?: string;
  inverterPref?: string;
  irradiance?: number;
  azimuth?: number;
  status?: SurveyStatus;
}

export function getSurveyByClient(clientId: string): Promise<SiteSurveyDto | null> {
  return apiFetch<SiteSurveyDto | null>(`/site-surveys/by-client/${clientId}`);
}

export function upsertSurvey(input: SurveyInput): Promise<SiteSurveyDto> {
  return apiFetch<SiteSurveyDto>("/site-surveys", { method: "POST", body: input });
}

export function saveSurveyDraft(
  surveyId: string,
  autosaveDraft: Record<string, unknown>,
): Promise<SiteSurveyDto> {
  return apiFetch<SiteSurveyDto>(`/site-surveys/${surveyId}/draft`, {
    method: "PATCH",
    body: { autosaveDraft },
  });
}

/**
 * Multipart upload — sent with raw fetch (not apiFetch) so the browser sets the
 * multipart boundary itself. Still attaches the bearer token.
 */
export async function uploadSurveyImages(
  surveyId: string,
  kind: SurveyImageKind,
  files: File[],
): Promise<SiteSurveyDto> {
  const form = new FormData();
  for (const file of files) form.append("files", file);

  const token = getAccessToken();
  const res = await fetch(`${BASE_URL}/site-surveys/${surveyId}/images?kind=${kind}`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(body.message ?? `Upload failed (${res.status})`);
  }
  return (await res.json()) as SiteSurveyDto;
}
