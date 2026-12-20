import type {
  ProjectBoardDto,
  ProjectCardDto,
  ProjectStage,
  ProjectStageHistoryDto,
} from "@solarflow/shared";
import { apiFetch } from "../lib/apiClient";

export interface BoardParams {
  search?: string;
  assigneeId?: string;
}

export function getBoard(params: BoardParams): Promise<ProjectBoardDto> {
  const q = new URLSearchParams();
  if (params.search) q.set("search", params.search);
  if (params.assigneeId) q.set("assigneeId", params.assigneeId);
  const s = q.toString();
  return apiFetch<ProjectBoardDto>(`/projects${s ? `?${s}` : ""}`);
}

export function moveProjectStage(id: string, stage: ProjectStage): Promise<ProjectCardDto> {
  return apiFetch<ProjectCardDto>(`/projects/${id}/stage`, { method: "PATCH", body: { stage } });
}

export function assignProject(id: string, technicianId: string | null): Promise<ProjectCardDto> {
  return apiFetch<ProjectCardDto>(`/projects/${id}/assign`, {
    method: "PATCH",
    body: { technicianId },
  });
}

export function getProjectHistory(id: string): Promise<ProjectStageHistoryDto[]> {
  return apiFetch<ProjectStageHistoryDto[]>(`/projects/${id}/history`);
}
