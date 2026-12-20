import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Button, Input, LanguageSwitcher } from "../components/ui";
import { IconEye, IconEyeOff, IconSun } from "../components/icons";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../lib/apiClient";

interface LocationState {
  from?: { pathname: string };
}

export default function Login() {
  const { t } = useTranslation();
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      z.object({
        email: z.string().min(1, t("validation.required")).email(t("auth.emailInvalid")),
        password: z.string().min(1, t("validation.required")),
        remember: z.boolean(),
      }),
    [t],
  );
  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "", remember: true },
  });

  const redirectTo = (location.state as LocationState | null)?.from?.pathname ?? "/dashboard";

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await login(values.email, values.password, values.remember);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setFormError(t("auth.invalidCredentials"));
      } else {
        setFormError(t("auth.errorGeneric"));
      }
    }
  });

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-secondary-fixed/70 via-surface to-primary-fixed/40 p-gutter">
      {/* Warm ambient glow */}
      <div className="pointer-events-none absolute -top-24 end-[-6rem] h-96 w-96 rounded-full bg-secondary-container/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 start-[-6rem] h-96 w-96 rounded-full bg-primary-fixed/30 blur-3xl" />

      <div className="relative w-full max-w-md">
        <div className="mb-stack-lg flex items-center justify-between">
          <div className="flex items-center gap-stack-sm">
            <span className="flex h-11 w-11 items-center justify-center rounded bg-primary text-primary-on shadow-card">
              <IconSun className="h-6 w-6" />
            </span>
            <div>
              <p className="text-title-lg font-semibold text-on-surface">{t("app.name")}</p>
              <p className="text-label-sm text-on-surface-variant">{t("app.tagline")}</p>
            </div>
          </div>
          <LanguageSwitcher />
        </div>

        <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-stack-xl shadow-overlay">
          <h1 className="text-headline-md text-on-surface">{t("auth.title")}</h1>
          <p className="mt-stack-xs text-body-md text-on-surface-variant">{t("auth.subtitle")}</p>

          <form onSubmit={onSubmit} noValidate className="mt-stack-lg space-y-stack-md">
            {formError && (
              <div
                role="alert"
                className="rounded border border-error/40 bg-error/10 px-stack-md py-stack-sm text-label-md text-error"
              >
                {formError}
              </div>
            )}

            <Input
              type="email"
              autoComplete="email"
              label={t("auth.email")}
              placeholder={t("auth.emailPlaceholder")}
              error={errors.email?.message}
              {...register("email")}
            />

            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                label={t("auth.password")}
                placeholder={t("auth.passwordPlaceholder")}
                error={errors.password?.message}
                className="pe-stack-xl"
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
                aria-pressed={showPassword}
                className="absolute end-0 top-[28px] flex h-10 w-10 items-center justify-center text-on-surface-variant hover:text-on-surface"
              >
                {showPassword ? (
                  <IconEyeOff className="h-5 w-5" />
                ) : (
                  <IconEye className="h-5 w-5" />
                )}
              </button>
            </div>

            <div className="flex items-center justify-between gap-stack-sm">
              <label className="flex items-center gap-stack-sm text-label-md text-on-surface-variant">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-outline-variant text-primary accent-primary"
                  {...register("remember")}
                />
                {t("auth.rememberMe")}
              </label>
              <a
                href="#forgot"
                className="text-label-md text-primary hover:underline"
              >
                {t("auth.forgotPassword")}
              </a>
            </div>

            <Button type="submit" variant="primary" loading={isSubmitting} className="w-full">
              {isSubmitting ? t("auth.signingIn") : t("auth.signIn")}
            </Button>
          </form>

          <p className="mt-stack-lg text-center text-label-md text-on-surface-variant">
            {t("auth.noAccount")}{" "}
            <Link to="/register" className="text-primary hover:underline">
              {t("auth.registerLink")}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
