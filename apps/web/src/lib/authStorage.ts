/**
 * Token persistence. "Remember me" → localStorage (survives browser restart);
 * otherwise sessionStorage (cleared when the tab closes). The PERSIST flag lets
 * the silent-refresh path re-save tokens to the same place the user chose.
 */
const ACCESS_KEY = "solarflow.accessToken";
const REFRESH_KEY = "solarflow.refreshToken";
const PERSIST_KEY = "solarflow.persist";

function activeStore(remember: boolean): Storage {
  return remember ? window.localStorage : window.sessionStorage;
}

export function saveTokens(accessToken: string, refreshToken: string, remember: boolean): void {
  clearTokens();
  const store = activeStore(remember);
  store.setItem(ACCESS_KEY, accessToken);
  store.setItem(REFRESH_KEY, refreshToken);
  window.localStorage.setItem(PERSIST_KEY, remember ? "1" : "0");
}

export function getAccessToken(): string | null {
  return window.localStorage.getItem(ACCESS_KEY) ?? window.sessionStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  return window.localStorage.getItem(REFRESH_KEY) ?? window.sessionStorage.getItem(REFRESH_KEY);
}

export function isPersistent(): boolean {
  return window.localStorage.getItem(PERSIST_KEY) === "1";
}

export function clearTokens(): void {
  for (const store of [window.localStorage, window.sessionStorage]) {
    store.removeItem(ACCESS_KEY);
    store.removeItem(REFRESH_KEY);
  }
  window.localStorage.removeItem(PERSIST_KEY);
}
