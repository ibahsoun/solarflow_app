import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AuthUser, LoginResponse, RegisterRequest } from "@solarflow/shared";
import { apiAcceptInvite, apiLogin, apiLogout, apiRegister, fetchMe } from "../api/auth";
import { clearTokens, getAccessToken, saveTokens } from "../lib/authStorage";

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  /** True while we're checking an existing token on first load. */
  isInitializing: boolean;
  login: (email: string, password: string, remember: boolean) => Promise<AuthUser>;
  /** Tenant signup; the new admin is signed in (persisted) on success. */
  register: (data: RegisterRequest) => Promise<AuthUser>;
  /** Invite acceptance; the new member is signed in (persisted) on success. */
  acceptInvite: (token: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const ME_KEY = ["auth", "me"] as const;

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState<boolean>(() => Boolean(getAccessToken()));

  // Bootstrap: if a token exists, resolve the current user (apiFetch refreshes
  // silently on a 401). retry:false so an invalid token fails fast to "anon".
  const meQuery = useQuery({
    queryKey: ME_KEY,
    queryFn: fetchMe,
    enabled: hasToken,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  /** Store tokens and seed the current-user cache from any sign-in response. */
  const adoptSession = useCallback(
    (data: LoginResponse, remember: boolean): AuthUser => {
      saveTokens(data.accessToken, data.refreshToken, remember);
      setHasToken(true);
      queryClient.setQueryData(ME_KEY, data.user);
      return data.user;
    },
    [queryClient],
  );

  const loginMutation = useMutation({
    mutationFn: (vars: { email: string; password: string; remember: boolean }) =>
      apiLogin(vars.email, vars.password),
  });

  const login = useCallback(
    async (email: string, password: string, remember: boolean): Promise<AuthUser> => {
      const data = await loginMutation.mutateAsync({ email, password, remember });
      return adoptSession(data, remember);
    },
    [loginMutation, adoptSession],
  );

  const registerMutation = useMutation({ mutationFn: apiRegister });

  const register = useCallback(
    async (data: RegisterRequest): Promise<AuthUser> =>
      adoptSession(await registerMutation.mutateAsync(data), true),
    [registerMutation, adoptSession],
  );

  const acceptInviteMutation = useMutation({
    mutationFn: (vars: { token: string; password: string }) =>
      apiAcceptInvite(vars.token, vars.password),
  });

  const acceptInvite = useCallback(
    async (token: string, password: string): Promise<AuthUser> =>
      adoptSession(await acceptInviteMutation.mutateAsync({ token, password }), true),
    [acceptInviteMutation, adoptSession],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await apiLogout();
    } catch {
      // Best-effort; tokens are cleared regardless so the session ends locally.
    }
    clearTokens();
    setHasToken(false);
    queryClient.setQueryData(ME_KEY, null);
    queryClient.clear();
  }, [queryClient]);

  const user = (meQuery.data as AuthUser | undefined) ?? null;

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing: hasToken && meQuery.isLoading,
      login,
      register,
      acceptInvite,
      logout,
    }),
    [user, hasToken, meQuery.isLoading, login, register, acceptInvite, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
