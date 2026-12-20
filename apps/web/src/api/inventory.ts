import type {
  InventoryCategory,
  InventoryItemDto,
  InventoryStatsDto,
  Paginated,
} from "@solarflow/shared";
import { apiFetch } from "../lib/apiClient";
import { getAccessToken } from "../lib/authStorage";

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000";

export interface InventoryListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: InventoryCategory;
}

export interface InventoryItemInput {
  name: string;
  sku: string;
  category: InventoryCategory;
  brand?: string;
  stockQty?: number;
  minStock?: number;
  costPrice: number;
  sellingPrice?: number;
  capacity?: number;
  warehouseZone?: string;
  supplierId?: string;
}

export function listInventory(params: InventoryListParams): Promise<Paginated<InventoryItemDto>> {
  const q = new URLSearchParams();
  if (params.page) q.set("page", String(params.page));
  if (params.pageSize) q.set("pageSize", String(params.pageSize));
  if (params.search) q.set("search", params.search);
  if (params.category) q.set("category", params.category);
  const s = q.toString();
  return apiFetch<Paginated<InventoryItemDto>>(`/inventory${s ? `?${s}` : ""}`);
}

export function getInventoryStats(): Promise<InventoryStatsDto> {
  return apiFetch<InventoryStatsDto>("/inventory/stats");
}

export function createItem(input: InventoryItemInput): Promise<InventoryItemDto> {
  return apiFetch<InventoryItemDto>("/inventory", { method: "POST", body: input });
}

export function updateItem(id: string, input: Partial<InventoryItemInput>): Promise<InventoryItemDto> {
  return apiFetch<InventoryItemDto>(`/inventory/${id}`, { method: "PATCH", body: input });
}

export function deleteItem(id: string): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/inventory/${id}`, { method: "DELETE" });
}

/** Multipart item-image upload (raw fetch so the browser sets the boundary). */
export async function uploadItemImage(id: string, file: File): Promise<InventoryItemDto> {
  const form = new FormData();
  form.append("file", file);
  const token = getAccessToken();
  const res = await fetch(`${BASE_URL}/inventory/${id}/image`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(body.message ?? `Upload failed (${res.status})`);
  }
  return (await res.json()) as InventoryItemDto;
}

