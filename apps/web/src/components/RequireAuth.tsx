import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";

/**
 * Gate for protected routes. While the existing token is being validated we show
 * a loader; unauthenticated users are redirected to /login (remembering where
 * they were headed). The backend independently rejects unauthenticated calls.
 */
export function RequireAuth() {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();
  const { t } = useTranslation();

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-body-md text-on-surface-variant">
        {t("common.loading")}
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}
