import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  PLAN_TIERS,
  type AiPlanListItemDto,
  type PlanTier,
} from "@solarflow/shared";
import {
  Card,
  type Column,
  DataTable,
  Input,
  PageHeader,
  Select,
  StatChip,
  type StatTone,
} from "../../components/ui";
import { IconSearch } from "../../components/icons";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { formatDate, formatMoney, formatNumber } from "../../lib/format";
import { listAiPlans } from "../../api/aiPlans";

const PAGE_SIZE = 10;

const TIER_TONE: Record<PlanTier, StatTone> = {
  ECONOMY: "info",
  BALANCED: "success",
  PREMIUM: "warning",
};

export default function AiPlansList() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState("");
  const [tier, setTier] = useState<PlanTier | "">("");
  const [page, setPage] = useState(1);

  const search = useDebouncedValue(searchInput);

  const params = useMemo(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      search: search || undefined,
      tier: tier || undefined,
    }),
    [page, search, tier],
  );

  const { data, isLoading, isError } = useQuery({
    queryKey: ["ai-plans-list", params],
    queryFn: () => listAiPlans(params),
    placeholderData: keepPreviousData,
  });

  const resetTo =
    <T,>(setter: (v: T) => void) =>
    (v: T) => {
      setter(v);
      setPage(1);
    };

  const columns: Column<AiPlanListItemDto>[] = useMemo(
    () => [
      {
        id: "client",
        header: t("aiPlans.list.col.client"),
        cell: (p) => <span className="font-medium text-on-surface">{p.client.name}</span>,
      },
      {
        id: "tier",
        header: t("aiPlans.list.col.tier"),
        cell: (p) => (
          <span className="inline-flex items-center gap-stack-xs">
            <StatChip tone={TIER_TONE[p.tier]}>{t(`aiPlans.tier.${p.tier}`)}</StatChip>
            {p.isRecommended && (
              <span className="text-label-sm text-primary" title={t("aiPlans.recommended")}>
                ★
              </span>
            )}
          </span>
        ),
      },
      {
        id: "systemSize",
        header: t("aiPlans.list.col.systemSize"),
        align: "end",
        cell: (p) => `${formatNumber(p.systemSizeKw)} kW`,
      },
      {
        id: "estCost",
        header: t("aiPlans.list.col.estCost"),
        align: "end",
        cell: (p) => formatMoney(p.estTotalCost),
      },
      {
        id: "created",
        header: t("aiPlans.list.col.created"),
        cell: (p) => formatDate(p.createdAt),
      },
    ],
    [t],
  );

  const tierOptions = [
    { value: "", label: t("aiPlans.list.allTiers") },
    ...PLAN_TIERS.map((tr) => ({ value: tr, label: t(`aiPlans.tier.${tr}`) })),
  ];

  return (
    <div className="space-y-stack-lg">
      <PageHeader title={t("aiPlans.list.title")} subtitle={t("aiPlans.list.subtitle")} />

      <Card className="space-y-stack-md">
        <div className="grid gap-stack-md sm:grid-cols-2 lg:grid-cols-3">
          <Input
            type="search"
            aria-label={t("common.search")}
            placeholder={t("aiPlans.list.searchPlaceholder")}
            startIcon={<IconSearch />}
            value={searchInput}
            onChange={(e) => resetTo<string>(setSearchInput)(e.target.value)}
          />
          <Select
            aria-label={t("aiPlans.list.filterTier")}
            options={tierOptions}
            value={tier}
            onChange={(e) => resetTo<PlanTier | "">(setTier)(e.target.value as PlanTier | "")}
          />
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        getRowId={(p) => p.id}
        isLoading={isLoading}
        emptyLabel={isError ? t("auth.errorGeneric") : t("aiPlans.list.empty")}
        onRowClick={(p) => navigate(`/clients/${p.clientId}/plans`)}
        pagination={{
          page,
          pageSize: PAGE_SIZE,
          total: data?.total ?? 0,
          onPageChange: setPage,
        }}
      />
    </div>
  );
}
