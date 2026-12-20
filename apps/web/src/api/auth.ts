import type {
  AuthUser,
  InvitePreview,
  LoginResponse,
  RegisterRequest,
} from "@solarflow/shared";
import { apiFetch } from "../lib/apiClient";

export function apiLogin(email: string, password: string): Promise<LoginResponse> {
  return apiFetch<LoginResponse>("/auth/login", {
    method: "POST",
    body: { email, password },
    auth: false,
  });
}

export function apiRegister(data: RegisterRequest): Promise<LoginResponse> {
  return apiFetch<LoginResponse>("/auth/register", {
    method: "POST",
    body: data,
    auth: false,
  });
}

export function fetchInvite(token: string): Promise<InvitePreview> {
  return apiFetch<InvitePreview>(`/auth/invite/${encodeURIComponent(token)}`, { auth: false });
}

export function apiAcceptInvite(token: string, password: string): Promise<LoginResponse> {
  return apiFetch<LoginResponse>(`/auth/invite/${encodeURIComponent(token)}/accept`, {
    method: "POST",
    body: { password },
    auth: false,
  });
}

export function fetchMe(): Promise<AuthUser> {
  return apiFetch<AuthUser>("/auth/me");
}

export function apiLogout(): Promise<{ success: true }> {
  return apiFetch<{ success: true }>("/auth/logout", { method: "POST" });
}
