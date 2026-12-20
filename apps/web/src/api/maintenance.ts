import type {
  ComplaintDto,
  ComplaintPriority,
  ComplaintStatus,
  HealthStatus,
  MaintenanceRecordDto,
  MaintenanceStatsDto,
} from "@solarflow/shared";
import { apiFetch } from "../lib/apiClient";

export function listMaintenance(): Promise<MaintenanceRecordDto[]> {
  return apiFetch<MaintenanceRecordDto[]>("/maintenance");
}

export function getMaintenanceStats(): Promise<MaintenanceStatsDto> {
  return apiFetch<MaintenanceStatsDto>("/maintenance/stats");
}

export function updateMaintenance(
  id: string,
  input: { healthStatus?: HealthStatus; technicianNotes?: string; lastServiceDate?: string },
): Promise<MaintenanceRecordDto> {
  return apiFetch<MaintenanceRecordDto>(`/maintenance/${id}`, { method: "PATCH", body: input });
}

export function addMaintenanceVisit(
  id: string,
  input: { date: string; notes?: string },
): Promise<MaintenanceRecordDto> {
  return apiFetch<MaintenanceRecordDto>(`/maintenance/${id}/visits`, { method: "POST", body: input });
}

export function listComplaints(): Promise<ComplaintDto[]> {
  return apiFetch<ComplaintDto[]>("/complaints");
}

export function createComplaint(input: {
  clientId: string;
  title: string;
  description?: string;
  priority?: ComplaintPriority;
}): Promise<ComplaintDto> {
  return apiFetch<ComplaintDto>("/complaints", { method: "POST", body: input });
}

export function updateComplaint(
  id: string,
  input: { status?: ComplaintStatus; priority?: ComplaintPriority },
): Promise<ComplaintDto> {
  return apiFetch<ComplaintDto>(`/complaints/${id}`, { method: "PATCH", body: input });
}
