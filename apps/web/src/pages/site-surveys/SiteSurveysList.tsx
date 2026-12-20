import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  SURVEY_STATUSES,
  type SiteSurveyListItemDto,
  type SurveyStatus,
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
import { listSiteSurveys } from "../../api/siteSurveys";

const PAGE_SIZE = 10;

const STATUS_TONE: Record<SurveyStatus, StatTone> = {
  DRAFT: "warning",
  COMPLETE: "success",
};

export default function SiteSurveysList() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState<SurveyStatus | "">("");
  const [page, setPage] = useState(1);

  const search = useDebouncedValue(searchInput);

  const params = useMemo(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      search: search || undefined,
      status: status || undefined,
    }),
    [page, search, status],
  );

  const { data, isLoading, isError } = useQuery({
    queryKey: ["site-surveys", params],
    queryFn: () => listSiteSurveys(params),
    placeholderData: keepPreviousData,
  });

  const resetTo =
    <T,>(setter: (v: T) => void) =>
    (v: T) => {
      setter(v);
      setPage(1);
    };

  const columns: Column<SiteSurveyListItemDto>[] = useMemo(
    () => [
      {
        id: "client",
        header: t("siteSurveys.col.client"),
        cell: (s) => <span className="font-medium text-on-surface">{s.client.name}</span>,
      },
      {
        id: "status",
        header: t("siteSurveys.col.status"),
        cell: (s) => (
          <StatChip tone={STATUS_TONE[s.status]}>{t(`surveyStatus.${s.status}`)}</StatChip>
        ),
      },
      {
        id: "monthlyBill",
        header: t("siteSurveys.col.monthlyBill"),
        align: "end",
        cell: (s) => formatMoney(s.monthlyBill),
      },
      {
        id: "roofArea",
        header: t("siteSurveys.col.roofArea"),
        align: "end",
        cell: (s) => (s.roofAreaM2 != null ? `${formatNumber(s.roofAreaM2)} m²` : "—"),
      },
      {
        id: "updated",
        header: t("siteSurveys.col.updated"),
        cell: (s) => formatDate(s.updatedAt),
      },
    ],
    [t],
  );

  const statusOptions = [
    { value: "", label: t("siteSurveys.allStatuses") },
    ...SURVEY_STATUSES.map((s) => ({ value: s, label: t(`surveyStatus.${s}`) })),
  ];

  return (
    <div className="space-y-stack-lg">
      <PageHeader title={t("siteSurveys.title")} subtitle={t("siteSurveys.subtitle")} />

      <Card className="space-y-stack-md">
        <div className="grid gap-stack-md sm:grid-cols-2 lg:grid-cols-3">
          <Input
            type="search"
            aria-label={t("common.search")}
            placeholder={t("siteSurveys.searchPlaceholder")}
            startIcon={<IconSearch />}
            value={searchInput}
            onChange={(e) => resetTo<string>(setSearchInput)(e.target.value)}
          />
          <Select
            aria-label={t("siteSurveys.filterStatus")}
            options={statusOptions}
            value={status}
            onChange={(e) =>
              resetTo<SurveyStatus | "">(setStatus)(e.target.value as SurveyStatus | "")
            }
          />
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        getRowId={(s) => s.id}
        isLoading={isLoading}
        emptyLabel={isError ? t("auth.errorGeneric") : t("siteSurveys.empty")}
        onRowClick={(s) => navigate(`/clients/${s.clientId}/edit`)}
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
