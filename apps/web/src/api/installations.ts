import type { InstallationDto, InstallationStatus } from "@solarflow/shared";
import { apiFetch } from "../lib/apiClient";
import { getAccessToken } from "../lib/authStorage";

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000";

export function getInstallationByProject(projectId: string): Promise<InstallationDto | null> {
  return apiFetch<InstallationDto | null>(`/installations/by-project/${projectId}`);
}

export function createInstallation(input: {
  projectId: string;
  technicianId?: string;
  scheduledDate?: string;
}): Promise<InstallationDto> {
  return apiFetch<InstallationDto>("/installations", { method: "POST", body: input });
}

export function assignInstallation(
  id: string,
  input: { technicianId?: string | null; scheduledDate?: string },
): Promise<InstallationDto> {
  return apiFetch<InstallationDto>(`/installations/${id}/assign`, { method: "PATCH", body: input });
}

export function updateInstallation(
  id: string,
  input: { notes?: string; status?: InstallationStatus },
): Promise<InstallationDto> {
  return apiFetch<InstallationDto>(`/installations/${id}`, { method: "PATCH", body: input });
}

export function completeInstallation(id: string): Promise<InstallationDto> {
  return apiFetch<InstallationDto>(`/installations/${id}/complete`, { method: "POST" });
}

/** Multipart upload (raw fetch so the browser sets the boundary). */
export async function uploadInstallationPhotos(
  id: string,
  files: File[],
): Promise<InstallationDto> {
  const form = new FormData();
  for (const file of files) form.append("files", file);
  const token = getAccessToken();
  const res = await fetch(`${BASE_URL}/installations/${id}/photos`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(body.message ?? `Upload failed (${res.status})`);
  }
  return (await res.json()) as InstallationDto;
}
