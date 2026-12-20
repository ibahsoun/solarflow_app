import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { Button, Input, LanguageSwitcher } from "../components/ui";
import { IconEye, IconEyeOff, IconSun } from "../components/icons";
import { useAuth } from "../context/AuthContext";
import { fetchInvite } from "../api/auth";
import { ApiError } from "../lib/apiClient";

/** Invitee lands here from the admin's link, picks a password, and is signed in. */
export default function AcceptInvite() {
  const { t } = useTranslation();
  const { token = "" } = useParams<{ token: string }>();
  const { acceptInvite, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const inviteQuery = useQuery({
    queryKey: ["invite", token],
    queryFn: () => fetchInvite(token),
    retry: false,
  });

  const schema = useMemo(
    () => z.object({ password: z.string().min(6, t("auth.passwordTooShort")) }),
    [t],
  );
  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { password: "" } });

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await acceptInvite(token, values.password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setFormError(t("auth.inviteEmailTaken"));
      } else if (err instanceof ApiError && err.status === 404) {
        setFormError(t("auth.inviteInvalidBody"));
      } else {
        setFormError(t("auth.errorGeneric"));
      }
    }
  });

  const invite = inviteQuery.data;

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
          {inviteQuery.isLoading ? (
            <p className="text-body-md text-on-surface-variant">{t("common.loading")}</p>
          ) : !invite ? (
            <>
              <h1 className="text-headline-md text-on-surface">{t("auth.inviteInvalidTitle")}</h1>
              <p className="mt-stack-xs text-body-md text-on-surface-variant">
                {t("auth.inviteInvalidBody")}
              </p>
              <Link
                to="/login"
                className="mt-stack-lg inline-block text-label-md text-primary hover:underline"
              >
                {t("auth.backToSignIn")}
              </Link>
            </>
          ) : (
            <>
              <h1 className="text-headline-md text-on-surface">
                {t("auth.inviteTitle", { company: invite.companyName })}
              </h1>
              <p className="mt-stack-xs text-body-md text-on-surface-variant">
                {t("auth.inviteSubtitle", { role: t(`roles.${invite.role}`) })}
              </p>

              <form onSubmit={onSubmit} noValidate className="mt-stack-lg space-y-stack-md">
                {formError && (
                  <div
                    role="alert"
                    className="rounded border border-error/40 bg-error/10 px-stack-md py-stack-sm text-label-md text-error"
                  >
                    {formError}
                  </div>
                )}

                <Input label={t("auth.fullName")} value={invite.name} readOnly disabled />
                <Input type="email" label={t("auth.email")} value={invite.email} readOnly disabled />

                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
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

                <Button type="submit" variant="primary" loading={isSubmitting} className="w-full">
                  {isSubmitting ? t("auth.inviteJoining") : t("auth.inviteJoin")}
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
