import type {
  Paginated,
  QuotationDto,
  QuotationLineItemInput,
  QuotationPdfResponse,
  QuotationStatus,
  SendChannel,
  SendQuotationResponse,
} from "@solarflow/shared";
import { apiFetch } from "../lib/apiClient";

export interface QuotationListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: QuotationStatus;
  clientId?: string;
}

function toQuery(params: QuotationListParams): string {
  const q = new URLSearchParams();
  if (params.page) q.set("page", String(params.page));
  if (params.pageSize) q.set("pageSize", String(params.pageSize));
  if (params.search) q.set("search", params.search);
  if (params.status) q.set("status", params.status);
  if (params.clientId) q.set("clientId", params.clientId);
  const s = q.toString();
  return s ? `?${s}` : "";
}

/** Company-scoped, paginated, searchable quotation list. */
export function listQuotations(params: QuotationListParams): Promise<Paginated<QuotationDto>> {
  return apiFetch<Paginated<QuotationDto>>(`/quotations${toQuery(params)}`);
}

export function createQuotationFromPlan(aiPlanId: string): Promise<QuotationDto> {
  return apiFetch<QuotationDto>(`/quotations/from-plan/${aiPlanId}`, { method: "POST" });
}

export function getQuotation(id: string): Promise<QuotationDto> {
  return apiFetch<QuotationDto>(`/quotations/${id}`);
}

export interface UpdateQuotationInput {
  validUntil?: string;
  discount?: number;
  vatPercent?: number;
  crmNotes?: string;
  status?: QuotationStatus;
}

export function updateQuotation(id: string, input: UpdateQuotationInput): Promise<QuotationDto> {
  return apiFetch<QuotationDto>(`/quotations/${id}`, { method: "PATCH", body: input });
}

export function addLineItem(id: string, input: QuotationLineItemInput): Promise<QuotationDto> {
  return apiFetch<QuotationDto>(`/quotations/${id}/line-items`, { method: "POST", body: input });
}

export function updateLineItem(
  id: string,
  itemId: string,
  input: Partial<QuotationLineItemInput>,
): Promise<QuotationDto> {
  return apiFetch<QuotationDto>(`/quotations/${id}/line-items/${itemId}`, {
    method: "PATCH",
    body: input,
  });
}

export function removeLineItem(id: string, itemId: string): Promise<QuotationDto> {
  return apiFetch<QuotationDto>(`/quotations/${id}/line-items/${itemId}`, { method: "DELETE" });
}

export function generateQuotationPdf(id: string): Promise<QuotationPdfResponse> {
  return apiFetch<QuotationPdfResponse>(`/quotations/${id}/pdf`, { method: "POST" });
}

export function sendQuotation(id: string, channel: SendChannel): Promise<SendQuotationResponse> {
  return apiFetch<SendQuotationResponse>(`/quotations/${id}/send`, {
    method: "POST",
    body: { channel },
  });
}
