import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import {
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  DashboardOverviewDto,
  RevenuePoint,
  VelocityPoint,
} from "@solarflow/shared";
import type { ComponentType, SVGProps } from "react";
import { Card, PageHeader } from "../components/ui";
import {
  IconBolt,
  IconClients,
  IconQuotation,
  IconRevenue,
  IconSun,
  IconWrench,
} from "../components/icons";
import { cn } from "../lib/cn";
import { useAuth } from "../context/AuthContext";
import { formatMoney, formatNumber } from "../lib/format";
import { getDashboardOverview } from "../api/dashboard";

const COLORS = {
  primary: "#0d631b",
  secondary: "#f8bd2a",
  tertiary: "#434ca5",
  grid: "#e0e3e5",
  axis: "#707a6c",
};

function monthLabel(key: string, locale: string): string {
  const [y, m] = key.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { month: "short" }).format(new Date(y, m - 1, 1));
}

type StatTone = "primary" | "secondary" | "tertiary" | "danger";

const statBadge: Record<StatTone, string> = {
  primary: "bg-primary/10 text-primary",
  secondary: "bg-secondary/15 text-secondary",
  tertiary: "bg-tertiary/10 text-tertiary",
  danger: "bg-error/10 text-error",
};

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  tone: StatTone;
}) {
  return (
    <Card>
      <span
        className={cn(
          "flex h-10 w-10 items-center justify-center rounded-lg",
          statBadge[tone],
        )}
      >
        <Icon className="h-5 w-5" />
      </span>
      <p className="mt-stack-md text-label-sm uppercase tracking-wide text-on-surface-variant">
        {label}
      </p>
      <p className="mt-stack-xs text-on-surface" style={{ fontSize: "30px", lineHeight: "36px", fontWeight: 600 }}>
        {value}
      </p>
    </Card>
  );
}

export default function Dashboard() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const isRtl = i18n.dir() === "rtl";
  const locale = i18n.language;
  const showFinancials = user?.role !== "TECHNICIAN";

  const { data, isLoading } = useQuery<DashboardOverviewDto>({
    queryKey: ["dashboard"],
    queryFn: getDashboardOverview,
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-stack-lg">
        <PageHeader title={t("dashboard.title")} subtitle={user ? t("dashboard.welcome", { name: user.name }) : undefined} />
        <p className="text-body-md text-on-surface-variant">{t("common.loading")}</p>
      </div>
    );
  }

  const { stats, revenueTrends, installationVelocity, budgetSegments, popularPackages } = data;

  const revenueHasData = revenueTrends.some((p: RevenuePoint) => p.revenue > 0);
  const velocityHasData = installationVelocity.some((p: VelocityPoint) => p.residential > 0 || p.business > 0);
  const segmentsWithData = budgetSegments.filter((s) => s.count > 0);
  const packagesMax = Math.max(1, ...popularPackages.map((p) => p.count));
  const packagesHasData = popularPackages.some((p) => p.count > 0);

  const revenueData = revenueTrends.map((p) => ({ ...p, label: monthLabel(p.month, locale) }));
  const velocityData = installationVelocity.map((p) => ({ ...p, label: monthLabel(p.month, locale) }));

  const axisProps = {
    stroke: COLORS.axis,
    tick: { fill: COLORS.axis, fontSize: 12 },
  };

  const segmentColor: Record<string, string> = {
    ENTERPRISE: COLORS.tertiary,
    SME: COLORS.secondary,
    RESIDENTIAL: COLORS.primary,
  };
  const tierColor: Record<string, string> = {
    ECONOMY: COLORS.tertiary,
    BALANCED: COLORS.primary,
    PREMIUM: COLORS.secondary,
  };

  return (
    <div className="space-y-stack-lg">
      <PageHeader title={t("dashboard.title")} subtitle={user ? t("dashboard.welcome", { name: user.name }) : undefined} />

      {/* Stat cards */}
      <div className="grid gap-stack-lg sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard icon={IconClients} tone="primary" label={t("dashboard.stats.totalClients")} value={formatNumber(stats.totalClients)} />
        <StatCard icon={IconQuotation} tone="secondary" label={t("dashboard.stats.activeQuotes")} value={formatNumber(stats.activeQuotes)} />
        <StatCard icon={IconSun} tone="tertiary" label={t("dashboard.stats.installed")} value={formatNumber(stats.installed)} />
        <StatCard icon={IconWrench} tone="danger" label={t("dashboard.stats.maintenance")} value={formatNumber(stats.maintenance)} />
        {showFinancials && stats.revenue !== null && (
          <StatCard icon={IconRevenue} tone="primary" label={t("dashboard.stats.revenue")} value={formatMoney(stats.revenue)} />
        )}
        <StatCard icon={IconBolt} tone="secondary" label={t("dashboard.stats.capacity")} value={`${formatNumber(stats.totalCapacityKwp)} kWp`} />
      </div>

      {/* Revenue + Velocity */}
      <div className="grid gap-stack-lg lg:grid-cols-2">
        {showFinancials && (
          <Card className="space-y-stack-md">
            <h2 className="text-title-lg text-on-surface">{t("dashboard.charts.revenue")}</h2>
            {!revenueHasData ? (
              <EmptyChart label={t("dashboard.empty.revenue")} />
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={revenueData} margin={{ top: 8, right: 12, left: 12, bottom: 0 }}>
                  <CartesianGrid stroke={COLORS.grid} vertical={false} />
                  <XAxis dataKey="label" reversed={isRtl} {...axisProps} />
                  <YAxis orientation={isRtl ? "right" : "left"} {...axisProps} />
                  <Tooltip
                    formatter={(value: number | string | ReadonlyArray<number | string> | undefined) =>
                      formatMoney(Array.isArray(value) ? Number(value[0]) : Number(value ?? 0))
                    }
                  />
                  <Line type="monotone" dataKey="revenue" stroke={COLORS.primary} strokeWidth={2} dot={false} name={t("dashboard.charts.revenue")} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </Card>
        )}

        <Card className="space-y-stack-md">
          <h2 className="text-title-lg text-on-surface">{t("dashboard.charts.velocity")}</h2>
          {!velocityHasData ? (
            <EmptyChart label={t("dashboard.empty.velocity")} />
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={velocityData} margin={{ top: 8, right: 12, left: 12, bottom: 0 }}>
                <CartesianGrid stroke={COLORS.grid} vertical={false} />
                <XAxis dataKey="label" reversed={isRtl} {...axisProps} />
                <YAxis orientation={isRtl ? "right" : "left"} allowDecimals={false} {...axisProps} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="residential" stroke={COLORS.primary} strokeWidth={2} name={t("dashboard.charts.residential")} />
                <Line type="monotone" dataKey="business" stroke={COLORS.tertiary} strokeWidth={2} name={t("dashboard.charts.business")} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      {/* Budget donut + Packages */}
      <div className="grid gap-stack-lg lg:grid-cols-2">
        {showFinancials && (
          <Card className="space-y-stack-md">
            <h2 className="text-title-lg text-on-surface">{t("dashboard.charts.budget")}</h2>
            {segmentsWithData.length === 0 ? (
              <EmptyChart label={t("dashboard.empty.budget")} />
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={segmentsWithData.map((s) => ({ name: t(`dashboard.segment.${s.segment}`), value: s.count, segment: s.segment }))}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={2}
                  >
                    {segmentsWithData.map((s) => (
                      <Cell key={s.segment} fill={segmentColor[s.segment]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </Card>
        )}

        <Card className="space-y-stack-md">
          <h2 className="text-title-lg text-on-surface">{t("dashboard.charts.packages")}</h2>
          {!packagesHasData ? (
            <EmptyChart label={t("dashboard.empty.packages")} />
          ) : (
            <div className="space-y-stack-md pt-stack-sm">
              {popularPackages.map((p) => (
                <div key={p.tier}>
                  <div className="flex items-center justify-between text-label-md">
                    <span className="text-on-surface">{t(`aiPlans.tier.${p.tier}`)}</span>
                    <span className="text-on-surface-variant">{formatNumber(p.count)}</span>
                  </div>
                  <div className="mt-stack-xs h-2 rounded-full bg-surface-container-highest">
                    <div
                      className="h-2 rounded-full"
                      style={{ width: `${(p.count / packagesMax) * 100}%`, backgroundColor: tierColor[p.tier] }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function EmptyChart({ label }: { label: string }) {
  return (
    <div className="flex h-60 items-center justify-center text-body-md text-on-surface-variant">{label}</div>
  );
}
