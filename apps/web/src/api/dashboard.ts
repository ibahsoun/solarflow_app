import type { DashboardOverviewDto } from "@solarflow/shared";
import { apiFetch } from "../lib/apiClient";

export function getDashboardOverview(): Promise<DashboardOverviewDto> {
  return apiFetch<DashboardOverviewDto>("/dashboard/overview");
}
