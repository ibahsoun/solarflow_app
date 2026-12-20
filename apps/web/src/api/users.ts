import type {
  CreateInviteRequest,
  InviteDto,
  UserRole,
  UserStatus,
  UserSummaryDto,
} from "@solarflow/shared";
import { apiFetch } from "../lib/apiClient";

export function listUsers(): Promise<UserSummaryDto[]> {
  return apiFetch<UserSummaryDto[]>("/users");
}

export function listInvites(): Promise<InviteDto[]> {
  return apiFetch<InviteDto[]>("/users/invites");
}

export function createInvite(input: CreateInviteRequest): Promise<InviteDto> {
  return apiFetch<InviteDto>("/users/invites", { method: "POST", body: input });
}

export function revokeInvite(id: string): Promise<void> {
  return apiFetch<void>(`/users/invites/${id}`, { method: "DELETE" });
}

export function updateUserAccess(
  id: string,
  input: { role?: UserRole; status?: UserStatus },
): Promise<UserSummaryDto> {
  return apiFetch<UserSummaryDto>(`/users/${id}`, { method: "PATCH", body: input });
}
