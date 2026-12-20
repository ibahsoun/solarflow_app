import type { SupplierDto } from "@solarflow/shared";
import { apiFetch } from "../lib/apiClient";

export interface SupplierInput {
  name: string;
  email?: string;
  phone?: string;
}

export function listSuppliers(): Promise<SupplierDto[]> {
  return apiFetch<SupplierDto[]>("/suppliers");
}

export function createSupplier(input: SupplierInput): Promise<SupplierDto> {
  return apiFetch<SupplierDto>("/suppliers", { method: "POST", body: input });
}

export function deleteSupplier(id: string): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/suppliers/${id}`, { method: "DELETE" });
}
