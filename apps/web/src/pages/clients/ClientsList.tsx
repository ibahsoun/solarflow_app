import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CLIENT_STATUSES,
  type ClientDto,
  type ClientStatus,
  type PropertyType,
} from "@solarflow/shared";
import {
  Button,
  Card,
  Column,
  DataTable,
  Input,
  PageHeader,
  Select,
  StatChip,
  Tabs,
} from "../../components/ui";
import {
  IconAiPlan,
  IconEdit,
  IconExport,
  IconEye,
  IconPlus,
  IconSearch,
  IconTrash,
} from "../../components/icons";
import { useAuth } from "../../context/AuthContext";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { CLIENT_STATUS_TONE, initialsOf } from "../../lib/clientStatus";
import { formatMoney } from "../../lib/format";
import { downloadCsv } from "../../lib/csv";
import { deleteClient, listClients } from "../../api/clients";

type Tab = "all" | "residential" | "business";
const TAB_TO_TYPE: Record<Tab, PropertyType | undefined> = {
  all: undefined,
  residential: "RESIDENTIAL",
  business: "BUSINESS",
};

const PAGE_SIZE = 10;

export default function ClientsList() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "SALES";

  const [tab, setTab] = useState<Tab>("all");
  const [searchInput, setSearchInput] = useState("");
  const [locationInput, setLocationInput] = useState("");
  const [status, setStatus] = useState<ClientStatus | "">("");
  const [page, setPage] = useState(1);

  const search = useDebouncedValue(searchInput);
  const location = useDebouncedValue(locationInput);

  const params = useMemo(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      search: search || undefined,
      location: location || undefined,
      status: status || undefined,
      propertyType: TAB_TO_TYPE[tab],
    }),
    [page, search, location, status, tab],
  );

  const { data, isLoading, isError } = useQuery({
    queryKey: ["clients", params],
    queryFn: () => listClients(params),
    placeholderData: keepPreviousData,
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => deleteClient(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["clients"] }),
  });

  // Any filter change returns to page 1.
  const resetTo = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setPage(1);
  };

  const handleDelete = (client: ClientDto) => {
    if (window.confirm(t("clients.deleteConfirm", { name: client.name }))) {
      removeMutation.mutate(client.id);
    }
  };

  const handleExport = () => {
    const rows = (data?.data ?? []).map((c) => [
      c.name,
      c.refCode ?? "",
      c.phone ?? "",
      c.location ?? "",
      c.budget ?? "",
      t(`propertyType.${c.propertyType}`),
      t(`clientStatus.${c.status}`),
      c.assignedEngineer?.name ?? "",
    ]);
    downloadCsv(
      "clients.csv",
      [
        t("clients.col.client"),
        t("clients.col.ref"),
        t("clients.col.phone"),
        t("clients.col.location"),
        t("clients.col.budget"),
        t("clients.col.type"),
        t("clients.col.status"),
        t("clients.col.engineer"),
      ],
      rows,
    );
  };

  const columns: Column<ClientDto>[] = useMemo(
    () => [
      {
        id: "client",
        header: t("clients.col.client"),
        cell: (c) => (
          <div className="flex items-center gap-stack-sm">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-label-sm font-semibold text-primary">
              {initialsOf(c.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate font-medium text-on-surface">{c.name}</p>
              <p className="text-label-sm text-on-surface-variant">{c.refCode}</p>
            </div>
          </div>
        ),
      },
      { id: "phone", header: t("clients.col.phone"), cell: (c) => c.phone ?? "—" },
      { id: "location", header: t("clients.col.location"), cell: (c) => c.location ?? "—" },
      {
        id: "budget",
        header: t("clients.col.budget"),
        align: "end",
        cell: (c) => formatMoney(c.budget),
      },
      {
        id: "type",
        header: t("clients.col.type"),
        cell: (c) => t(`propertyType.${c.propertyType}`),
      },
      {
        id: "status",
        header: t("clients.col.status"),
        cell: (c) => (
          <StatChip tone={CLIENT_STATUS_TONE[c.status]}>{t(`clientStatus.${c.status}`)}</StatChip>
        ),
      },
      {
        id: "engineer",
        header: t("clients.col.engineer"),
        cell: (c) => c.assignedEngineer?.name ?? t("clients.unassigned"),
      },
    ],
    [t],
  );

  const rowActions = (c: ClientDto) => (
    <>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        aria-label={`${t("aiPlans.title")} · ${c.name}`}
        onClick={() => navigate(`/clients/${c.id}/plans`)}
        startIcon={<IconAiPlan className="h-5 w-5" />}
      />
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        aria-label={`${t("actions.edit")} ${c.name}`}
        onClick={() => navigate(`/clients/${c.id}/edit`)}
        startIcon={canManage ? <IconEdit className="h-5 w-5" /> : <IconEye className="h-5 w-5" />}
      />
      {canManage && (
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          className="text-error"
          aria-label={`${t("actions.delete")} ${c.name}`}
          onClick={() => handleDelete(c)}
          startIcon={<IconTrash className="h-5 w-5" />}
        />
      )}
    </>
  );

  const statusOptions = [
    { value: "", label: t("clients.filters.allStatuses") },
    ...CLIENT_STATUSES.map((s) => ({ value: s, label: t(`clientStatus.${s}`) })),
  ];

  return (
    <div className="space-y-stack-lg">
      <PageHeader
        title={t("clients.title")}
        subtitle={t("clients.subtitle")}
        actions={
          <>
            <Button variant="secondary" startIcon={<IconExport className="h-5 w-5" />} onClick={handleExport}>
              {t("clients.export")}
            </Button>
            {canManage && (
              <Button
                variant="primary"
                startIcon={<IconPlus className="h-5 w-5" />}
                onClick={() => navigate("/clients/new")}
              >
                {t("clients.addNew")}
              </Button>
            )}
          </>
        }
      />

      <Card className="space-y-stack-md">
        <div className="flex flex-wrap items-center justify-between gap-stack-md">
          <Tabs
            value={tab}
            onChange={(v) => resetTo<Tab>(setTab)(v as Tab)}
            tabs={[
              { id: "all", label: t("clients.tabs.all") },
              { id: "residential", label: t("clients.tabs.residential") },
              { id: "business", label: t("clients.tabs.business") },
            ]}
          />
        </div>

        <div className="grid gap-stack-md sm:grid-cols-2 lg:grid-cols-3">
          <Input
            type="search"
            aria-label={t("common.search")}
            placeholder={t("clients.searchPlaceholder")}
            startIcon={<IconSearch />}
            value={searchInput}
            onChange={(e) => resetTo<string>(setSearchInput)(e.target.value)}
          />
          <Select
            aria-label={t("clients.filters.status")}
            options={statusOptions}
            value={status}
            onChange={(e) => resetTo<ClientStatus | "">(setStatus)(e.target.value as ClientStatus | "")}
          />
          <Input
            aria-label={t("clients.filters.location")}
            placeholder={t("clients.filters.locationPlaceholder")}
            value={locationInput}
            onChange={(e) => resetTo<string>(setLocationInput)(e.target.value)}
          />
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        getRowId={(c) => c.id}
        isLoading={isLoading}
        emptyLabel={isError ? t("auth.errorGeneric") : t("clients.empty")}
        rowActions={rowActions}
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
