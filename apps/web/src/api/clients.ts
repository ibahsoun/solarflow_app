import type { ClientDto, ClientStatus, Paginated, PropertyType } from "@solarflow/shared";
import { apiFetch } from "../lib/apiClient";

export interface ClientListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: ClientStatus;
  location?: string;
  propertyType?: PropertyType;
}

export interface ClientInput {
  name: string;
  phone?: string;
  location?: string;
  propertyType?: PropertyType;
  budget?: number;
  status?: ClientStatus;
  notes?: string;
  assignedEngineerId?: string;
}

function toQuery(params: ClientListParams): string {
  const q = new URLSearchParams();
  if (params.page) q.set("page", String(params.page));
  if (params.pageSize) q.set("pageSize", String(params.pageSize));
  if (params.search) q.set("search", params.search);
  if (params.status) q.set("status", params.status);
  if (params.location) q.set("location", params.location);
  if (params.propertyType) q.set("propertyType", params.propertyType);
  const s = q.toString();
  return s ? `?${s}` : "";
}

export function listClients(params: ClientListParams): Promise<Paginated<ClientDto>> {
  return apiFetch<Paginated<ClientDto>>(`/clients${toQuery(params)}`);
}

export function getClient(id: string): Promise<ClientDto> {
  return apiFetch<ClientDto>(`/clients/${id}`);
}

export function createClient(input: ClientInput): Promise<ClientDto> {
  return apiFetch<ClientDto>("/clients", { method: "POST", body: input });
}

export function updateClient(id: string, input: Partial<ClientInput>): Promise<ClientDto> {
  return apiFetch<ClientDto>(`/clients/${id}`, { method: "PATCH", body: input });
}

export function deleteClient(id: string): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/clients/${id}`, { method: "DELETE" });
}
