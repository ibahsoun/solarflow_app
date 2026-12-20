import type {
  AiPlanDto,
  AiPlanListItemDto,
  Paginated,
  PlanTier,
  UpdateAiPlanInput,
} from "@solarflow/shared";
import { apiFetch } from "../lib/apiClient";

export function generatePlans(clientId: string, siteSurveyId: string): Promise<AiPlanDto[]> {
  return apiFetch<AiPlanDto[]>("/ai-plans/generate", {
    method: "POST",
    body: { clientId, siteSurveyId },
  });
}

/** All plans for a single client (used by the per-client comparison screen). */
export function listPlans(clientId: string): Promise<AiPlanDto[]> {
  return apiFetch<AiPlanDto[]>(`/ai-plans/by-client/${clientId}`);
}

export interface AiPlanListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  tier?: PlanTier;
}

function toQuery(params: AiPlanListParams): string {
  const q = new URLSearchParams();
  if (params.page) q.set("page", String(params.page));
  if (params.pageSize) q.set("pageSize", String(params.pageSize));
  if (params.search) q.set("search", params.search);
  if (params.tier) q.set("tier", params.tier);
  const s = q.toString();
  return s ? `?${s}` : "";
}

/** Company-scoped, paginated, searchable AI-plan list across all clients. */
export function listAiPlans(params: AiPlanListParams): Promise<Paginated<AiPlanListItemDto>> {
  return apiFetch<Paginated<AiPlanListItemDto>>(`/ai-plans${toQuery(params)}`);
}

export function updatePlan(id: string, input: UpdateAiPlanInput): Promise<AiPlanDto> {
  return apiFetch<AiPlanDto>(`/ai-plans/${id}`, { method: "PATCH", body: input });
}
