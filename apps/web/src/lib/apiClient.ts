import type { LoginResponse } from "@solarflow/shared";
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  isPersistent,
  saveTokens,
} from "./authStorage";

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function parseError(res: Response): Promise<ApiError> {
  let message = res.statusText;
  try {
    const body = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(body.message)) message = body.message.join(", ");
    else if (body.message) message = body.message;
  } catch {
    // non-JSON error body — keep statusText
  }
  return new ApiError(res.status, message);
}

/** Attempt a one-shot silent refresh. Returns true if new tokens were stored. */
async function tryRefresh(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;

  const res = await fetch(`${BASE_URL}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });

  if (!res.ok) {
    clearTokens();
    return false;
  }
  const data = (await res.json()) as LoginResponse;
  saveTokens(data.accessToken, data.refreshToken, isPersistent());
  return true;
}

export interface ApiOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  /** Attach the access token + auto-refresh on 401 (default true). */
  auth?: boolean;
}

/**
 * Thin fetch wrapper: prefixes the API base URL, sends/parses JSON, attaches the
 * bearer token, and transparently refreshes once on a 401 before retrying.
 */
export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { body, auth = true, headers, ...rest } = options;

  const run = async (): Promise<Response> => {
    const h = new Headers(headers);
    if (body !== undefined) h.set("Content-Type", "application/json");
    if (auth) {
      const token = getAccessToken();
      if (token) h.set("Authorization", `Bearer ${token}`);
    }
    return fetch(`${BASE_URL}${path}`, {
      ...rest,
      headers: h,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  };

  let res = await run();
  if (res.status === 401 && auth) {
    const refreshed = await tryRefresh();
    if (refreshed) res = await run();
  }

  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
