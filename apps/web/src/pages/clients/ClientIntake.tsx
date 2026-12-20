import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CLIENT_STATUSES,
  PROPERTY_TYPES,
  type SiteSurveyDto,
  type SurveyImageKind,
} from "@solarflow/shared";
import {
  Button,
  Card,
  Checkbox,
  ImageUploadZone,
  Input,
  PageHeader,
  Select,
  Slider,
} from "../../components/ui";
import { IconAiPlan, IconChevronLeft } from "../../components/icons";
import { useAuth } from "../../context/AuthContext";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { createClient, getClient, updateClient } from "../../api/clients";
import {
  getSurveyByClient,
  saveSurveyDraft,
  upsertSurvey,
  uploadSurveyImages,
} from "../../api/siteSurveys";

const APPLIANCE_KEYS = ["ac", "fridge", "washer", "waterHeater", "lighting", "pump", "tv", "oven"];
const BATTERY_OPTS = ["none", "essential", "whole"];
const INVERTER_OPTS = ["string", "hybrid", "micro"];

function num(x: unknown): number | undefined {
  if (x === "" || x == null) return undefined;
  const n = Number(x);
  return Number.isFinite(n) ? n : undefined;
}

/** Static capacity heuristic (replaced by the real AI proposal in Milestone 5). */
function computeInsight(daily?: number, irradiance?: number, roofAreaM2?: number) {
  if (!daily || daily <= 0) return null;
  const irr = irradiance && irradiance > 0 ? irradiance : 5;
  const PR = 0.78; // performance ratio
  let kw = daily / (irr * PR);
  if (roofAreaM2 && roofAreaM2 > 0) kw = Math.min(kw, roofAreaM2 * 0.15);
  const panels = Math.max(1, Math.ceil((kw * 1000) / 450));
  return { kw: Math.round(kw * 10) / 10, panels, dailyGen: Math.round(kw * irr * PR) };
}

export default function ClientIntake() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const canEditClient = user?.role === "ADMIN" || user?.role === "SALES";
  const isNew = !id;

  const [survey, setSurvey] = useState<SiteSurveyDto | null>(null);
  const [draftState, setDraftState] = useState<"idle" | "saving" | "saved">("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const loadedRef = useRef(false);

  // Technicians cannot create clients — bounce them out of the "new" route.
  useEffect(() => {
    if (isNew && !canEditClient) navigate("/clients", { replace: true });
  }, [isNew, canEditClient, navigate]);

  const optionalNumber = z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number().min(0).optional(),
  );

  const schema = useMemo(
    () =>
      z.object({
        name: canEditClient ? z.string().min(1, t("validation.required")) : z.string().optional(),
        phone: z.string().optional(),
        location: z.string().optional(),
        propertyType: z.enum(PROPERTY_TYPES),
        budget: optionalNumber,
        status: z.enum(CLIENT_STATUSES),
        notes: z.string().optional(),
        monthlyBill: optionalNumber,
        dailyUsageKwh: optionalNumber,
        roofAreaM2: optionalNumber,
        irradiance: optionalNumber,
        azimuth: optionalNumber,
        gridAvailabilityHours: z.number().min(0).max(24),
        backupHours: z.number().min(0).max(24),
        generatorHoursPerDay: z.number().min(0).max(24),
        appliances: z.array(z.string()),
        batteryBackupPref: z.string().optional(),
        inverterPref: z.string().optional(),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, canEditClient],
  );
  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    // Cast: z.preprocess widens the schema's INPUT type, which otherwise clashes
    // with FormValues (the OUTPUT type) in the resolver generic.
    resolver: zodResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      name: "",
      phone: "",
      location: "",
      propertyType: "RESIDENTIAL",
      budget: undefined,
      status: "LEAD",
      notes: "",
      gridAvailabilityHours: 0,
      backupHours: 0,
      generatorHoursPerDay: 0,
      appliances: [],
      batteryBackupPref: "",
      inverterPref: "",
    },
  });

  // Load existing client + survey, then hydrate the form once.
  const clientQuery = useQuery({ queryKey: ["client", id], queryFn: () => getClient(id!), enabled: !isNew });
  const surveyQuery = useQuery({
    queryKey: ["survey", id],
    queryFn: () => getSurveyByClient(id!),
    enabled: !isNew,
  });

  useEffect(() => {
    if (isNew || loadedRef.current) return;
    if (clientQuery.data && surveyQuery.data !== undefined) {
      const c = clientQuery.data;
      const s = surveyQuery.data;
      setSurvey(s);
      reset({
        name: c.name,
        phone: c.phone ?? "",
        location: c.location ?? "",
        propertyType: c.propertyType,
        budget: c.budget ? Number(c.budget) : undefined,
        status: c.status,
        notes: c.notes ?? "",
        monthlyBill: s?.monthlyBill ? Number(s.monthlyBill) : undefined,
        dailyUsageKwh: s?.dailyUsageKwh ?? undefined,
        roofAreaM2: s?.roofAreaM2 ?? undefined,
        irradiance: s?.irradiance ?? undefined,
        azimuth: s?.azimuth ?? undefined,
        gridAvailabilityHours: s?.gridAvailabilityHours ?? 0,
        backupHours: s?.backupHours ?? 0,
        generatorHoursPerDay: s?.generatorHoursPerDay ?? 0,
        appliances: s?.appliances ?? [],
        batteryBackupPref: s?.batteryBackupPref ?? "",
        inverterPref: s?.inverterPref ?? "",
      });
      loadedRef.current = true;
    }
  }, [isNew, clientQuery.data, surveyQuery.data, reset]);

  const watched = watch();
  const appliances = watched.appliances ?? [];

  const insight = computeInsight(
    num(watched.dailyUsageKwh),
    num(watched.irradiance),
    num(watched.roofAreaM2),
  );

  // Autosave-to-draft: once a survey exists, persist the in-progress form JSON.
  const draftKey = useDebouncedValue(JSON.stringify(watched), 1200);
  useEffect(() => {
    if (!survey?.id || !loadedRef.current) return;
    let cancelled = false;
    setDraftState("saving");
    saveSurveyDraft(survey.id, JSON.parse(draftKey) as Record<string, unknown>)
      .then(() => !cancelled && setDraftState("saved"))
      .catch(() => !cancelled && setDraftState("idle"));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  const toggleAppliance = (key: string, on: boolean) => {
    const next = on ? [...appliances, key] : appliances.filter((a) => a !== key);
    setValue("appliances", next, { shouldDirty: true });
  };

  const onSubmit = handleSubmit(async (v) => {
    setSubmitError(null);
    try {
      let clientId = id;
      if (canEditClient) {
        const clientInput = {
          name: v.name ?? "",
          phone: v.phone || undefined,
          location: v.location || undefined,
          propertyType: v.propertyType,
          budget: v.budget,
          status: v.status,
          notes: v.notes || undefined,
        };
        if (id) await updateClient(id, clientInput);
        else clientId = (await createClient(clientInput)).id;
      }
      if (!clientId) return;

      const saved = await upsertSurvey({
        clientId,
        monthlyBill: v.monthlyBill,
        dailyUsageKwh: v.dailyUsageKwh,
        roofAreaM2: v.roofAreaM2,
        irradiance: v.irradiance,
        azimuth: v.azimuth,
        gridAvailabilityHours: v.gridAvailabilityHours,
        backupHours: v.backupHours,
        generatorHoursPerDay: v.generatorHoursPerDay,
        appliances: v.appliances,
        batteryBackupPref: v.batteryBackupPref || undefined,
        inverterPref: v.inverterPref || undefined,
      });
      setSurvey(saved);
      void queryClient.invalidateQueries({ queryKey: ["clients"] });

      if (isNew) navigate(`/clients/${clientId}/edit`, { replace: true });
    } catch {
      setSubmitError(t("auth.errorGeneric"));
    }
  });

  const uploadMutation = useMutation({
    mutationFn: (vars: { kind: SurveyImageKind; files: File[] }) =>
      uploadSurveyImages(survey!.id, vars.kind, vars.files),
    onSuccess: (updated) => setSurvey(updated),
  });

  const statusOptions = CLIENT_STATUSES.map((s) => ({ value: s, label: t(`clientStatus.${s}`) }));
  const propertyOptions = PROPERTY_TYPES.map((p) => ({ value: p, label: t(`propertyType.${p}`) }));
  const batteryOptions = BATTERY_OPTS.map((o) => ({ value: o, label: t(`survey.battery.${o}`) }));
  const inverterOptions = INVERTER_OPTS.map((o) => ({ value: o, label: t(`survey.inverter.${o}`) }));

  const clientDisabled = !canEditClient;

  return (
    <div className="space-y-stack-lg">
      <PageHeader
        title={isNew ? t("survey.newTitle") : t("survey.editTitle")}
        subtitle={!isNew && survey ? (draftState === "saving" ? t("survey.draftSaving") : draftState === "saved" ? t("survey.draftSaved") : undefined) : undefined}
        actions={
          <>
            <Button
              variant="ghost"
              startIcon={<IconChevronLeft className="h-5 w-5 rtl:rotate-180" />}
              onClick={() => navigate("/clients")}
            >
              {t("survey.back")}
            </Button>
            {!isNew && survey && (
              <Button
                variant="secondary"
                startIcon={<IconAiPlan className="h-5 w-5" />}
                onClick={() => navigate(`/clients/${id}/plans`)}
              >
                {t("aiPlans.generate")}
              </Button>
            )}
          </>
        }
      />

      <form onSubmit={onSubmit} className="grid gap-stack-lg lg:grid-cols-3">
        <div className="space-y-stack-lg lg:col-span-2">
          {/* Personal Details */}
          <Card className="space-y-stack-md">
            <h2 className="text-title-lg text-on-surface">{t("survey.personal")}</h2>
            {clientDisabled && (
              <p className="text-label-sm text-on-surface-variant">{t("survey.clientReadOnly")}</p>
            )}
            <div className="grid gap-stack-md sm:grid-cols-2">
              <Input label={t("survey.name")} disabled={clientDisabled} error={errors.name?.message} {...register("name")} />
              <Input label={t("survey.phone")} disabled={clientDisabled} {...register("phone")} />
              <Input label={t("survey.location")} disabled={clientDisabled} {...register("location")} />
              <Select label={t("survey.propertyType")} disabled={clientDisabled} options={propertyOptions} {...register("propertyType")} />
              <Input type="number" step="0.01" label={t("survey.budget")} disabled={clientDisabled} {...register("budget")} />
              <Select label={t("survey.status")} disabled={clientDisabled} options={statusOptions} {...register("status")} />
            </div>
            <Input label={t("survey.notes")} disabled={clientDisabled} {...register("notes")} />
          </Card>

          {/* Technical Metrics */}
          <Card className="space-y-stack-md">
            <h2 className="text-title-lg text-on-surface">{t("survey.technical")}</h2>
            <div className="grid gap-stack-md sm:grid-cols-2 lg:grid-cols-3">
              <Input type="number" step="0.01" label={t("survey.monthlyBill")} {...register("monthlyBill")} />
              <Input type="number" step="0.1" label={t("survey.dailyUsage")} {...register("dailyUsageKwh")} />
              <Input type="number" step="0.1" label={t("survey.roofArea")} {...register("roofAreaM2")} />
              <Input type="number" step="0.1" label={t("survey.irradiance")} {...register("irradiance")} />
              <Input type="number" step="1" label={t("survey.azimuth")} {...register("azimuth")} />
            </div>
          </Card>

          {/* Infrastructure & Preferences */}
          <Card className="space-y-stack-md">
            <h2 className="text-title-lg text-on-surface">{t("survey.infra")}</h2>
            <div className="grid gap-stack-lg sm:grid-cols-3">
              <Slider
                label={t("survey.gridHours")}
                unit="h"
                value={watched.gridAvailabilityHours ?? 0}
                onChange={(n) => setValue("gridAvailabilityHours", n, { shouldDirty: true })}
              />
              <Slider
                label={t("survey.backupHours")}
                unit="h"
                value={watched.backupHours ?? 0}
                onChange={(n) => setValue("backupHours", n, { shouldDirty: true })}
              />
              <Slider
                label={t("survey.generatorHours")}
                unit="h"
                value={watched.generatorHoursPerDay ?? 0}
                onChange={(n) => setValue("generatorHoursPerDay", n, { shouldDirty: true })}
              />
            </div>
            <div className="grid gap-stack-md sm:grid-cols-2">
              <Select label={t("survey.batteryPref")} placeholder={t("select.placeholder")} options={batteryOptions} {...register("batteryBackupPref")} />
              <Select label={t("survey.inverterPref")} placeholder={t("select.placeholder")} options={inverterOptions} {...register("inverterPref")} />
            </div>
            <div>
              <p className="mb-stack-sm text-label-md text-on-surface-variant">{t("survey.appliancesTitle")}</p>
              <div className="grid gap-stack-sm sm:grid-cols-2 lg:grid-cols-4">
                {APPLIANCE_KEYS.map((key) => (
                  <Checkbox
                    key={key}
                    label={t(`survey.appliances.${key}`)}
                    checked={appliances.includes(key)}
                    onChange={(e) => toggleAppliance(key, e.target.checked)}
                  />
                ))}
              </div>
            </div>
          </Card>

          {/* Media & Documentation */}
          <Card className="space-y-stack-md">
            <h2 className="text-title-lg text-on-surface">{t("survey.media")}</h2>
            <div className="grid gap-stack-lg sm:grid-cols-2">
              <ImageUploadZone
                label={t("survey.upload.roof")}
                helperText={t("survey.upload.roofHint")}
                uploadedCount={survey?.roofImageKeys.length ?? 0}
                uploading={uploadMutation.isPending}
                disabled={!survey}
                disabledHint={t("survey.upload.saveFirst")}
                onSelect={(files) => uploadMutation.mutate({ kind: "roof", files })}
              />
              <ImageUploadZone
                label={t("survey.upload.panel")}
                helperText={t("survey.upload.panelHint")}
                uploadedCount={survey?.panelImageKeys.length ?? 0}
                uploading={uploadMutation.isPending}
                disabled={!survey}
                disabledHint={t("survey.upload.saveFirst")}
                onSelect={(files) => uploadMutation.mutate({ kind: "panel", files })}
              />
            </div>
            {uploadMutation.isError && (
              <p className="text-label-sm text-error">{t("survey.upload.uploadError")}</p>
            )}
          </Card>
        </div>

        {/* AI Capacity Insight + actions */}
        <div className="space-y-stack-lg">
          <Card className="space-y-stack-md border-primary/30 bg-primary/5">
            <h2 className="text-title-lg text-primary">{t("survey.insightTitle")}</h2>
            {insight ? (
              <div className="space-y-stack-sm">
                <p className="text-label-sm text-on-surface-variant">{t("survey.insightRecommended")}</p>
                <p className="text-display-lg text-on-surface" style={{ fontSize: "40px", lineHeight: "44px" }}>
                  {insight.kw} kWp
                </p>
                <p className="text-body-md text-on-surface-variant">{t("survey.insightPanels", { count: insight.panels })}</p>
                <p className="text-body-md text-on-surface-variant">{t("survey.insightDaily", { kwh: insight.dailyGen })}</p>
              </div>
            ) : (
              <p className="text-body-md text-on-surface-variant">{t("survey.insightNeedData")}</p>
            )}
            <p className="text-label-sm text-on-surface-variant">{t("survey.insightNote")}</p>
          </Card>

          <Card className="space-y-stack-sm">
            {submitError && <p className="text-label-sm text-error">{submitError}</p>}
            <Button type="submit" variant="primary" loading={isSubmitting} className="w-full">
              {isSubmitting ? t("survey.saving") : t("survey.save")}
            </Button>
            <Button type="button" variant="secondary" className="w-full" onClick={() => navigate("/clients")}>
              {t("survey.cancel")}
            </Button>
          </Card>
        </div>
      </form>
    </div>
  );
}
