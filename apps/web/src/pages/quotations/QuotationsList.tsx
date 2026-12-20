import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  QUOTATION_STATUSES,
  type QuotationDto,
  type QuotationStatus,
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
import { formatDate, formatMoney } from "../../lib/format";
import { listQuotations } from "../../api/quotations";

const PAGE_SIZE = 10;

const STATUS_TONE: Record<QuotationStatus, StatTone> = {
  DRAFT: "neutral",
  SENT: "info",
  APPROVED: "success",
  REJECTED: "danger",
};

export default function QuotationsList() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState<QuotationStatus | "">("");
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
    queryKey: ["quotations", params],
    queryFn: () => listQuotations(params),
    placeholderData: keepPreviousData,
  });

  // Any filter change returns to page 1.
  const resetTo =
    <T,>(setter: (v: T) => void) =>
    (v: T) => {
      setter(v);
      setPage(1);
    };

  const columns: Column<QuotationDto>[] = useMemo(
    () => [
      {
        id: "number",
        header: t("quotations.col.number"),
        cell: (q) => <span className="font-medium text-on-surface">{q.number}</span>,
      },
      { id: "client", header: t("quotations.col.client"), cell: (q) => q.client.name },
      {
        id: "status",
        header: t("quotations.col.status"),
        cell: (q) => (
          <StatChip tone={STATUS_TONE[q.status]}>{t(`quotationStatus.${q.status}`)}</StatChip>
        ),
      },
      {
        id: "total",
        header: t("quotations.col.total"),
        align: "end",
        cell: (q) => formatMoney(q.total),
      },
      {
        id: "validUntil",
        header: t("quotations.col.validUntil"),
        cell: (q) => formatDate(q.validUntil),
      },
      {
        id: "created",
        header: t("quotations.col.created"),
        cell: (q) => formatDate(q.createdAt),
      },
    ],
    [t],
  );

  const statusOptions = [
    { value: "", label: t("quotations.allStatuses") },
    ...QUOTATION_STATUSES.map((s) => ({ value: s, label: t(`quotationStatus.${s}`) })),
  ];

  return (
    <div className="space-y-stack-lg">
      <PageHeader title={t("quotations.title")} subtitle={t("quotations.subtitle")} />

      <Card className="space-y-stack-md">
        <div className="grid gap-stack-md sm:grid-cols-2 lg:grid-cols-3">
          <Input
            type="search"
            aria-label={t("common.search")}
            placeholder={t("quotations.searchPlaceholder")}
            startIcon={<IconSearch />}
            value={searchInput}
            onChange={(e) => resetTo<string>(setSearchInput)(e.target.value)}
          />
          <Select
            aria-label={t("quotations.filterStatus")}
            options={statusOptions}
            value={status}
            onChange={(e) =>
              resetTo<QuotationStatus | "">(setStatus)(e.target.value as QuotationStatus | "")
            }
          />
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        getRowId={(q) => q.id}
        isLoading={isLoading}
        emptyLabel={isError ? t("auth.errorGeneric") : t("quotations.empty")}
        onRowClick={(q) => navigate(`/quotations/${q.id}`)}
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
