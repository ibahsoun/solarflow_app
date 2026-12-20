import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AiPlanDto, UpdateAiPlanInput } from "@solarflow/shared";
import { Button, Card, Input, PageHeader, StatChip } from "../../components/ui";
import { IconAiPlan, IconChevronLeft } from "../../components/icons";
import { useAuth } from "../../context/AuthContext";
import { formatMoney, formatNumber } from "../../lib/format";
import { getClient } from "../../api/clients";
import { getSurveyByClient } from "../../api/siteSurveys";
import { generatePlans, listPlans, updatePlan } from "../../api/aiPlans";
import { createQuotationFromPlan } from "../../api/quotations";

const EDITABLE_FIELDS = [
  { key: "systemSizeKw", labelKey: "field.systemSize", step: "0.1" },
  { key: "panelCount", labelKey: "field.panels", step: "1" },
  { key: "inverterSizeKw", labelKey: "field.inverter", step: "0.1" },
  { key: "batteryKwh", labelKey: "field.battery", step: "0.1" },
  { key: "estTotalCost", labelKey: "field.totalCost", step: "1" },
  { key: "estMonthlySavings", labelKey: "field.monthlySavings", step: "1" },
  { key: "paybackYears", labelKey: "field.payback", step: "0.1" },
] as const;

type EditableKey = (typeof EDITABLE_FIELDS)[number]["key"];

function PlanCard({
  plan,
  canManage,
  onSelect,
}: {
  plan: AiPlanDto;
  canManage: boolean;
  onSelect: () => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Record<EditableKey, string>>(() => fromPlan(plan));
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setForm(fromPlan(plan));
  }, [plan.id, plan.updatedAt]);

  const mutation = useMutation({
    mutationFn: (input: UpdateAiPlanInput) => updatePlan(plan.id, input),
    onSuccess: () => {
      setSaved(true);
      void queryClient.invalidateQueries({ queryKey: ["ai-plans", plan.clientId] });
    },
  });

  const tenYear = (Number(form.estMonthlySavings) || 0) * 120;

  const save = () => {
    mutation.mutate({
      systemSizeKw: Number(form.systemSizeKw),
      panelCount: Number(form.panelCount),
      inverterSizeKw: Number(form.inverterSizeKw),
      batteryKwh: Number(form.batteryKwh),
      estTotalCost: Number(form.estTotalCost),
      estMonthlySavings: Number(form.estMonthlySavings),
      paybackYears: Number(form.paybackYears),
    });
  };

  return (
    <Card
      className={
        plan.isRecommended
          ? "border-primary ring-1 ring-primary/40"
          : undefined
      }
    >
      <div className="flex items-center justify-between">
        <h3 className="text-title-lg text-on-surface">{t(`aiPlans.tier.${plan.tier}`)}</h3>
        {plan.isRecommended && <StatChip tone="success">{t("aiPlans.recommended")}</StatChip>}
      </div>

      {plan.warnings.length > 0 && (
        <div
          role="alert"
          className="mt-stack-sm rounded border border-secondary/40 bg-secondary/15 px-stack-sm py-stack-xs text-label-sm text-secondary"
        >
          {plan.warnings.map((w, i) => (
            <p key={i}>{w}</p>
          ))}
        </div>
      )}

      <div className="mt-stack-md grid grid-cols-2 gap-stack-sm">
        {EDITABLE_FIELDS.map((f) => (
          <Input
            key={f.key}
            type="number"
            step={f.step}
            label={t(`aiPlans.${f.labelKey}`)}
            disabled={!canManage}
            value={form[f.key]}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, [f.key]: e.target.value }));
              setSaved(false);
            }}
          />
        ))}
      </div>

      <div className="mt-stack-md rounded bg-surface-container-low p-stack-sm">
        <p className="text-label-sm text-on-surface-variant">{t("aiPlans.tenYearSavings")}</p>
        <p className="text-title-lg text-primary">{formatMoney(tenYear)}</p>
      </div>

      {plan.features.length > 0 && (
        <div className="mt-stack-md">
          <p className="text-label-sm text-on-surface-variant">{t("aiPlans.features")}</p>
          <ul className="mt-stack-xs list-disc space-y-stack-xs ps-stack-lg text-body-md text-on-surface">
            {plan.features.map((feat, i) => (
              <li key={i}>{feat}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-stack-md flex items-center justify-between gap-stack-sm">
        <span className="text-headline-md text-on-surface">{formatMoney(form.estTotalCost)}</span>
      </div>

      <div className="mt-stack-md space-y-stack-sm">
        {canManage && (
          <Button variant="secondary" className="w-full" onClick={save} loading={mutation.isPending}>
            {mutation.isPending ? t("aiPlans.saving") : saved ? t("aiPlans.saved") : t("aiPlans.save")}
          </Button>
        )}
        <Button variant="primary" className="w-full" onClick={onSelect} disabled={!canManage}>
          {t("aiPlans.select")}
        </Button>
      </div>
    </Card>
  );
}

function fromPlan(plan: AiPlanDto): Record<EditableKey, string> {
  return {
    systemSizeKw: String(plan.systemSizeKw),
    panelCount: String(plan.panelCount),
    inverterSizeKw: String(plan.inverterSizeKw),
    batteryKwh: String(plan.batteryKwh),
    estTotalCost: String(plan.estTotalCost),
    estMonthlySavings: String(plan.estMonthlySavings),
    paybackYears: String(plan.paybackYears),
  };
}

/** Derived environmental figures from a system size (display data). */
function computeEnv(systemSizeKw: number, irradiance: number | null) {
  const annualKwh = systemSizeKw * (irradiance ?? 5) * 0.78 * 365;
  const co2KgYr = annualKwh * 0.5; // ~kg CO₂ per kWh displaced
  return {
    co2tYr: Math.round((co2KgYr / 1000) * 10) / 10,
    trees: Math.round(co2KgYr / 21),
    co2t25: Math.round((co2KgYr * 25) / 1000),
  };
}

export default function AiPlanComparison() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { id } = useParams<{ id: string }>();
  const clientId = id!;
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "SALES";
  const [stubMsg, setStubMsg] = useState<string | null>(null);

  const clientQuery = useQuery({ queryKey: ["client", clientId], queryFn: () => getClient(clientId) });
  const surveyQuery = useQuery({ queryKey: ["survey", clientId], queryFn: () => getSurveyByClient(clientId) });
  const plansQuery = useQuery({ queryKey: ["ai-plans", clientId], queryFn: () => listPlans(clientId) });

  const generateMutation = useMutation({
    mutationFn: () => generatePlans(clientId, surveyQuery.data!.id),
    onSuccess: (plans) => queryClient.setQueryData(["ai-plans", clientId], plans),
  });

  const plans = plansQuery.data ?? [];
  const recommended = useMemo(
    () => plans.find((p) => p.isRecommended) ?? plans[0],
    [plans],
  );
  const env = recommended ? computeEnv(recommended.systemSizeKw, surveyQuery.data?.irradiance ?? null) : null;
  const survey = surveyQuery.data;

  const quoteMutation = useMutation({
    mutationFn: (planId: string) => createQuotationFromPlan(planId),
    onSuccess: (quotation) => navigate(`/quotations/${quotation.id}`),
    onError: () => setStubMsg(t("aiPlans.generateError")),
  });
  const handleSelect = (planId: string) => quoteMutation.mutate(planId);

  return (
    <div className="space-y-stack-lg">
      <PageHeader
        title={t("aiPlans.title")}
        subtitle={clientQuery.data?.name}
        actions={
          <>
            <Button
              variant="ghost"
              startIcon={<IconChevronLeft className="h-5 w-5 rtl:rotate-180" />}
              onClick={() => navigate("/clients")}
            >
              {t("aiPlans.back")}
            </Button>
            {canManage && survey && plans.length > 0 && (
              <Button
                variant="secondary"
                startIcon={<IconAiPlan className="h-5 w-5" />}
                loading={generateMutation.isPending}
                onClick={() => generateMutation.mutate()}
              >
                {t("aiPlans.regenerate")}
              </Button>
            )}
          </>
        }
      />

      {/* Input summary strip */}
      <Card className="grid grid-cols-2 gap-stack-md sm:grid-cols-4">
        <SummaryItem label={t("aiPlans.summary.budget")} value={formatMoney(clientQuery.data?.budget)} />
        <SummaryItem
          label={t("aiPlans.summary.usage")}
          value={survey?.dailyUsageKwh != null ? `${formatNumber(survey.dailyUsageKwh)} kWh` : "—"}
        />
        <SummaryItem
          label={t("aiPlans.summary.roof")}
          value={survey?.roofAreaM2 != null ? `${formatNumber(survey.roofAreaM2)} m²` : "—"}
        />
        <SummaryItem
          label={t("aiPlans.summary.irradiance")}
          value={survey?.irradiance != null ? `${formatNumber(survey.irradiance)}` : "—"}
        />
      </Card>

      {stubMsg && (
        <div className="rounded border border-tertiary/40 bg-tertiary/10 px-stack-md py-stack-sm text-label-md text-tertiary">
          {stubMsg}
        </div>
      )}
      {generateMutation.isError && (
        <div className="rounded border border-error/40 bg-error/10 px-stack-md py-stack-sm text-label-md text-error">
          {t("aiPlans.generateError")}
        </div>
      )}

      {/* States: no survey → no plans → plans */}
      {!survey ? (
        <Card className="flex flex-col items-start gap-stack-md">
          <p className="text-body-md text-on-surface-variant">{t("aiPlans.needSurvey")}</p>
          <Button variant="primary" onClick={() => navigate(`/clients/${clientId}/edit`)}>
            {t("aiPlans.goToSurvey")}
          </Button>
        </Card>
      ) : plans.length === 0 ? (
        <Card className="flex flex-col items-start gap-stack-md">
          <p className="text-body-md text-on-surface-variant">
            {canManage ? t("aiPlans.noPlans") : t("aiPlans.viewerNote")}
          </p>
          {canManage && (
            <Button
              variant="primary"
              startIcon={<IconAiPlan className="h-5 w-5" />}
              loading={generateMutation.isPending}
              onClick={() => generateMutation.mutate()}
            >
              {generateMutation.isPending ? t("aiPlans.generating") : t("aiPlans.generate")}
            </Button>
          )}
        </Card>
      ) : (
        <>
          <div className="grid gap-stack-lg lg:grid-cols-3">
            {plans.map((plan) => (
              <PlanCard key={plan.id} plan={plan} canManage={canManage} onSelect={() => handleSelect(plan.id)} />
            ))}
          </div>

          <div className="grid gap-stack-lg lg:grid-cols-2">
            {/* Environmental Impact */}
            <Card className="space-y-stack-sm">
              <h3 className="text-title-lg text-on-surface">{t("aiPlans.env.title")}</h3>
              {env && (
                <dl className="grid grid-cols-3 gap-stack-md">
                  <EnvItem label={t("aiPlans.env.co2")} value={t("aiPlans.env.tons", { n: formatNumber(env.co2tYr) })} />
                  <EnvItem label={t("aiPlans.env.trees")} value={t("aiPlans.env.treesUnit", { n: formatNumber(env.trees) })} />
                  <EnvItem label={t("aiPlans.env.lifetime")} value={t("aiPlans.env.tons", { n: formatNumber(env.co2t25) })} />
                </dl>
              )}
            </Card>

            {/* AI Insights */}
            <Card className="space-y-stack-sm">
              <h3 className="text-title-lg text-on-surface">{t("aiPlans.insights.title")}</h3>
              <p className="text-label-sm text-on-surface-variant">{t("aiPlans.insights.draftNote")}</p>
              {recommended?.installationNotes && (
                <div>
                  <p className="text-label-sm text-on-surface-variant">{t("aiPlans.insights.notes")}</p>
                  <p className="text-body-md text-on-surface">{recommended.installationNotes}</p>
                </div>
              )}
              {plans.some((p) => p.warnings.length > 0) && (
                <div>
                  <p className="text-label-sm text-on-surface-variant">{t("aiPlans.insights.warnings")}</p>
                  <ul className="mt-stack-xs list-disc space-y-stack-xs ps-stack-lg text-body-md text-secondary">
                    {plans.flatMap((p) => p.warnings).map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-label-sm text-on-surface-variant">{label}</p>
      <p className="text-body-lg text-on-surface">{value}</p>
    </div>
  );
}

function EnvItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-label-sm text-on-surface-variant">{label}</dt>
      <dd className="text-title-lg text-primary">{value}</dd>
    </div>
  );
}
