import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CURRENCIES,
  USER_ROLES,
  type AiTuningSettings,
  type Currency,
  type InviteDto,
  type UserRole,
  type UserSummaryDto,
} from "@solarflow/shared";
import {
  Button,
  Card,
  Column,
  DataTable,
  ImageUploadZone,
  Input,
  Modal,
  PageHeader,
  Select,
  Slider,
  StatChip,
} from "../../components/ui";
import { IconPlus, IconTrash } from "../../components/icons";
import { useAuth } from "../../context/AuthContext";
import { formatDate } from "../../lib/format";
import { ApiError } from "../../lib/apiClient";
import {
  getAiTuning,
  getCompany,
  updateAiTuning,
  updateCompany,
  uploadCompanyLogo,
  type CompanyProfileInput,
} from "../../api/company";
import {
  createInvite,
  listInvites,
  listUsers,
  revokeInvite,
  updateUserAccess,
} from "../../api/users";

export default function SettingsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();

  if (user?.role !== "ADMIN") {
    return (
      <div className="space-y-stack-lg">
        <PageHeader title={t("settings.title")} />
        <Card><p className="text-body-md text-on-surface-variant">{t("settings.restricted")}</p></Card>
      </div>
    );
  }

  return <SettingsContent />;
}

function SettingsContent() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const companyQuery = useQuery({ queryKey: ["company"], queryFn: getCompany });
  const tuningQuery = useQuery({ queryKey: ["ai-tuning"], queryFn: getAiTuning });
  const usersQuery = useQuery({ queryKey: ["users"], queryFn: listUsers });
  const invitesQuery = useQuery({ queryKey: ["invites"], queryFn: listInvites });

  /* ── Company profile ──────────────────────────────────────────────────── */
  const [profile, setProfile] = useState<CompanyProfileInput>({});
  const [profileSaved, setProfileSaved] = useState(false);
  useEffect(() => {
    const c = companyQuery.data;
    if (c) {
      setProfile({
        name: c.name,
        vatNumber: c.vatNumber ?? "",
        email: c.email ?? "",
        phone: c.phone ?? "",
        hqAddress: c.hqAddress ?? "",
        primaryCurrency: c.primaryCurrency,
        usdToLbpRate: Number(c.usdToLbpRate),
      });
    }
  }, [companyQuery.data]);

  const saveProfileMut = useMutation({
    mutationFn: () => updateCompany(profile),
    onSuccess: (c) => {
      queryClient.setQueryData(["company"], c);
      setProfileSaved(true);
    },
  });
  const logoMut = useMutation({
    mutationFn: (file: File) => uploadCompanyLogo(file),
    onSuccess: (c) => queryClient.setQueryData(["company"], c),
  });

  /* ── AI tuning ────────────────────────────────────────────────────────── */
  const [tuning, setTuning] = useState<AiTuningSettings | null>(null);
  const [tuningSaved, setTuningSaved] = useState(false);
  useEffect(() => {
    if (tuningQuery.data) setTuning(tuningQuery.data);
  }, [tuningQuery.data]);

  const saveTuningMut = useMutation({
    mutationFn: () => updateAiTuning(tuning as AiTuningSettings),
    onSuccess: (t2) => {
      queryClient.setQueryData(["ai-tuning"], t2);
      setTuning(t2);
      setTuningSaved(true);
    },
  });

  /* ── Users ────────────────────────────────────────────────────────────── */
  const accessMut = useMutation({
    mutationFn: (v: { id: string; role?: UserRole; status?: "ACTIVE" | "INACTIVE" }) =>
      updateUserAccess(v.id, { role: v.role, status: v.status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });

  const [inviteOpen, setInviteOpen] = useState(false);
  const [invite, setInvite] = useState({ name: "", email: "", role: "SALES" as UserRole });
  const [inviteError, setInviteError] = useState<string | null>(null);
  /** Once the link is generated the modal switches to "copy this link". */
  const [createdInvite, setCreatedInvite] = useState<InviteDto | null>(null);
  const inviteMut = useMutation({
    mutationFn: () => createInvite(invite),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["invites"] });
      setCreatedInvite(created);
      setInviteError(null);
    },
    onError: (e) => setInviteError(e instanceof ApiError && e.status === 409 ? t("settings.invite.emailExists") : t("auth.errorGeneric")),
  });
  const closeInvite = () => {
    setInviteOpen(false);
    setInvite({ name: "", email: "", role: "SALES" });
    setCreatedInvite(null);
    setInviteError(null);
  };
  const revokeMut = useMutation({
    mutationFn: (id: string) => revokeInvite(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["invites"] }),
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyLink = (inv: InviteDto) => {
    void navigator.clipboard.writeText(inv.inviteUrl).then(() => {
      setCopiedId(inv.id);
      setTimeout(() => setCopiedId(null), 2000);
    });
  };
  const pendingInvites = invitesQuery.data ?? [];

  const userColumns: Column<UserSummaryDto>[] = [
    {
      id: "member",
      header: t("settings.users.member"),
      cell: (u) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-on-surface">{u.name}</p>
          <p className="text-label-sm text-on-surface-variant">{u.email}</p>
        </div>
      ),
    },
    {
      id: "role",
      header: t("settings.users.role"),
      cell: (u) => (
        <Select
          aria-label={t("settings.users.role")}
          className="h-8 w-36 text-label-sm"
          options={USER_ROLES.map((r) => ({ value: r, label: t(`roles.${r}`) }))}
          value={u.role}
          disabled={u.id === user?.id}
          onChange={(e) => accessMut.mutate({ id: u.id, role: e.target.value as UserRole })}
        />
      ),
    },
    { id: "lastActive", header: t("settings.users.lastActive"), cell: (u) => (u.lastActiveAt ? formatDate(u.lastActiveAt) : t("settings.users.never")) },
    {
      id: "status",
      header: t("settings.users.status"),
      cell: (u) => <StatChip tone={u.status === "ACTIVE" ? "success" : "neutral"}>{t(`userStatus.${u.status}`)}</StatChip>,
    },
  ];

  const numField = (label: string, value: number, onChange: (n: number) => void, step = "1") => (
    <Input type="number" step={step} label={label} value={String(value)} onChange={(e) => onChange(Number(e.target.value))} />
  );

  return (
    <div className="space-y-stack-lg">
      <PageHeader title={t("settings.title")} subtitle={t("settings.subtitle")} />

      {/* Company Profile */}
      <Card className="space-y-stack-md">
        <h2 className="text-title-lg text-on-surface">{t("settings.profile.title")}</h2>
        <div className="grid gap-stack-md sm:grid-cols-2">
          <Input label={t("settings.profile.name")} value={profile.name ?? ""} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
          <Input label={t("settings.profile.vat")} value={profile.vatNumber ?? ""} onChange={(e) => setProfile({ ...profile, vatNumber: e.target.value })} />
          <Input label={t("settings.profile.email")} value={profile.email ?? ""} onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
          <Input label={t("settings.profile.phone")} value={profile.phone ?? ""} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
          <Input label={t("settings.profile.hq")} value={profile.hqAddress ?? ""} onChange={(e) => setProfile({ ...profile, hqAddress: e.target.value })} />
          <Select
            label={t("settings.profile.currency")}
            options={CURRENCIES.map((c) => ({ value: c, label: c }))}
            value={profile.primaryCurrency ?? "USD"}
            onChange={(e) => setProfile({ ...profile, primaryCurrency: e.target.value as Currency })}
          />
          <Input
            type="number"
            step="0.01"
            label={t("settings.profile.rate")}
            hint={t("settings.profile.rateHint")}
            value={String(profile.usdToLbpRate ?? 0)}
            onChange={(e) => setProfile({ ...profile, usdToLbpRate: Number(e.target.value) })}
          />
        </div>
        <div className="max-w-sm">
          <ImageUploadZone
            label={t("settings.profile.logo")}
            helperText={companyQuery.data?.logoKey ? t("settings.profile.logoSet") : t("settings.profile.logoHint")}
            uploadedCount={companyQuery.data?.logoKey ? 1 : 0}
            uploading={logoMut.isPending}
            onSelect={(files) => files[0] && logoMut.mutate(files[0])}
          />
        </div>
        <div className="flex justify-end gap-stack-sm">
          <Button variant="secondary" onClick={() => companyQuery.refetch()}>{t("settings.discard")}</Button>
          <Button variant="primary" loading={saveProfileMut.isPending} onClick={() => saveProfileMut.mutate()}>
            {profileSaved ? t("settings.saved") : t("settings.save")}
          </Button>
        </div>
      </Card>

      {/* AI Tuning */}
      {tuning && (
        <Card className="space-y-stack-lg">
          <h2 className="text-title-lg text-on-surface">{t("settings.tuning.title")}</h2>

          <div>
            <p className="mb-stack-sm text-label-md text-on-surface-variant">{t("settings.tuning.marginsTitle")}</p>
            <div className="grid gap-stack-lg sm:grid-cols-3">
              <Slider label={t("settings.tuning.marginEconomy")} unit="%" min={0} max={100} value={Math.round(tuning.margins.economy * 100)} onChange={(n) => setTuning({ ...tuning, margins: { ...tuning.margins, economy: n / 100 } })} />
              <Slider label={t("settings.tuning.marginBalanced")} unit="%" min={0} max={100} value={Math.round(tuning.margins.balanced * 100)} onChange={(n) => setTuning({ ...tuning, margins: { ...tuning.margins, balanced: n / 100 } })} />
              <Slider label={t("settings.tuning.marginPremium")} unit="%" min={0} max={100} value={Math.round(tuning.margins.premium * 100)} onChange={(n) => setTuning({ ...tuning, margins: { ...tuning.margins, premium: n / 100 } })} />
            </div>
          </div>

          <div className="grid gap-stack-md sm:grid-cols-2">
            {numField(t("settings.tuning.efficiency"), tuning.efficiencyThreshold, (n) => setTuning({ ...tuning, efficiencyThreshold: n }), "0.01")}
            {numField(t("settings.tuning.irradiance"), tuning.irradianceAdj, (n) => setTuning({ ...tuning, irradianceAdj: n }), "0.05")}
          </div>

          <div>
            <p className="mb-stack-sm text-label-md text-on-surface-variant">{t("settings.tuning.costsTitle")}</p>
            <div className="grid gap-stack-md sm:grid-cols-2 lg:grid-cols-4">
              {numField(t("settings.tuning.panelPerKw"), tuning.costs.panelPerKw, (n) => setTuning({ ...tuning, costs: { ...tuning.costs, panelPerKw: n } }))}
              {numField(t("settings.tuning.inverterPerKw"), tuning.costs.inverterPerKw, (n) => setTuning({ ...tuning, costs: { ...tuning.costs, inverterPerKw: n } }))}
              {numField(t("settings.tuning.batteryPerKwh"), tuning.costs.batteryPerKwh, (n) => setTuning({ ...tuning, costs: { ...tuning.costs, batteryPerKwh: n } }))}
              {numField(t("settings.tuning.baseInstall"), tuning.costs.baseInstall, (n) => setTuning({ ...tuning, costs: { ...tuning.costs, baseInstall: n } }))}
            </div>
          </div>

          <div className="grid gap-stack-md sm:grid-cols-2">
            {numField(t("settings.tuning.panelWatt"), tuning.panelWatt, (n) => setTuning({ ...tuning, panelWatt: n }))}
            {numField(t("settings.tuning.tariff"), tuning.tariffUsdPerKwh, (n) => setTuning({ ...tuning, tariffUsdPerKwh: n }), "0.01")}
          </div>

          <p className="text-label-sm text-on-surface-variant">{t("settings.tuning.note")}</p>
          <div className="flex justify-end gap-stack-sm">
            <Button variant="secondary" onClick={() => tuningQuery.refetch()}>{t("settings.discard")}</Button>
            <Button variant="primary" loading={saveTuningMut.isPending} onClick={() => saveTuningMut.mutate()}>
              {tuningSaved ? t("settings.saved") : t("settings.save")}
            </Button>
          </div>
        </Card>
      )}

      {/* Quotation Templates */}
      <Card className="space-y-stack-sm">
        <h2 className="text-title-lg text-on-surface">{t("settings.templates.title")}</h2>
        <p className="text-body-md text-on-surface-variant">{t("settings.templates.note")}</p>
      </Card>

      {/* User Access Control */}
      <section className="space-y-stack-md">
        <div className="flex items-center justify-between">
          <h2 className="text-title-lg text-on-surface">{t("settings.users.title")}</h2>
          <Button variant="primary" size="sm" startIcon={<IconPlus className="h-5 w-5" />} onClick={() => setInviteOpen(true)}>
            {t("settings.users.invite")}
          </Button>
        </div>
        <DataTable
          columns={userColumns}
          data={usersQuery.data ?? []}
          getRowId={(u) => u.id}
          isLoading={usersQuery.isLoading}
          rowActions={(u) =>
            u.id === user?.id ? null : (
              <Button
                variant="ghost"
                size="sm"
                className={u.status === "ACTIVE" ? "text-error" : "text-primary"}
                onClick={() => accessMut.mutate({ id: u.id, status: u.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" })}
              >
                {u.status === "ACTIVE" ? t("settings.users.deactivate") : t("settings.users.activate")}
              </Button>
            )
          }
        />

        {pendingInvites.length > 0 && (
          <Card className="space-y-stack-sm">
            <h3 className="text-body-md font-semibold text-on-surface">{t("settings.invite.pendingTitle")}</h3>
            <ul className="divide-y divide-outline-variant">
              {pendingInvites.map((inv) => (
                <li key={inv.id} className="flex flex-wrap items-center justify-between gap-stack-sm py-stack-sm">
                  <div>
                    <p className="text-body-md text-on-surface">
                      {inv.name} <span className="text-on-surface-variant">· {t(`roles.${inv.role}`)}</span>
                    </p>
                    <p className="text-label-sm text-on-surface-variant">
                      {inv.email} · {t("settings.invite.expires", { date: formatDate(inv.expiresAt) })}
                    </p>
                  </div>
                  <div className="flex items-center gap-stack-xs">
                    <Button variant="secondary" size="sm" onClick={() => copyLink(inv)}>
                      {copiedId === inv.id ? t("settings.invite.copied") : t("settings.invite.copyLink")}
                    </Button>
                    <Button variant="ghost" size="sm" className="text-error" startIcon={<IconTrash className="h-5 w-5" />} onClick={() => revokeMut.mutate(inv.id)}>
                      {t("settings.invite.revoke")}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>

      {/* Invite modal: collect name/email/role, then hand the admin a link to share. */}
      <Modal
        open={inviteOpen}
        onClose={closeInvite}
        title={t("settings.invite.title")}
        footer={
          createdInvite ? (
            <Button variant="primary" onClick={closeInvite}>{t("settings.invite.done")}</Button>
          ) : (
            <>
              <Button variant="secondary" onClick={closeInvite}>{t("actions.cancel")}</Button>
              <Button variant="primary" disabled={!invite.name || !invite.email} loading={inviteMut.isPending} onClick={() => inviteMut.mutate()}>
                {t("settings.invite.create")}
              </Button>
            </>
          )
        }
      >
        {createdInvite ? (
          <div className="space-y-stack-md">
            <p className="text-body-md text-on-surface-variant">{t("settings.invite.linkReady", { name: createdInvite.name })}</p>
            <div className="flex items-end gap-stack-sm">
              <div className="flex-1">
                <Input label={t("settings.invite.link")} value={createdInvite.inviteUrl} readOnly onFocus={(e) => e.currentTarget.select()} />
              </div>
              <Button variant="secondary" onClick={() => copyLink(createdInvite)}>
                {copiedId === createdInvite.id ? t("settings.invite.copied") : t("settings.invite.copyLink")}
              </Button>
            </div>
            <p className="text-label-sm text-on-surface-variant">{t("settings.invite.linkHint")}</p>
          </div>
        ) : (
          <div className="space-y-stack-md">
            {inviteError && <p className="text-label-sm text-error">{inviteError}</p>}
            <Input label={t("settings.invite.name")} value={invite.name} onChange={(e) => setInvite({ ...invite, name: e.target.value })} />
            <Input type="email" label={t("settings.invite.email")} value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} />
            <Select label={t("settings.invite.role")} options={USER_ROLES.map((r) => ({ value: r, label: t(`roles.${r}`) }))} value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value as UserRole })} />
          </div>
        )}
      </Modal>
    </div>
  );
}
