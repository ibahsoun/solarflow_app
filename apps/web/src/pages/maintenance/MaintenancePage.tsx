import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  HEALTH_STATUSES,
  type ComplaintDto,
  type ComplaintPriority,
  type ComplaintStatus,
  type HealthStatus,
  type MaintenanceRecordDto,
  type WarrantyStatus,
} from "@solarflow/shared";
import {
  Button,
  Card,
  Column,
  DataTable,
  Input,
  Modal,
  PageHeader,
  Select,
  StatChip,
  type StatTone,
} from "../../components/ui";
import { IconPlus } from "../../components/icons";
import { useAuth } from "../../context/AuthContext";
import { formatDate, formatNumber } from "../../lib/format";
import {
  addMaintenanceVisit,
  createComplaint,
  getMaintenanceStats,
  listComplaints,
  listMaintenance,
  updateComplaint,
  updateMaintenance,
} from "../../api/maintenance";
import { listClients } from "../../api/clients";

const HEALTH_TONE: Record<HealthStatus, StatTone> = { OPTIMIZED: "success", ALERT: "warning", CRITICAL: "danger" };
const WARRANTY_TONE: Record<WarrantyStatus, StatTone> = { ACTIVE: "success", EXPIRING: "warning", EXPIRED: "danger", NONE: "neutral" };
const PRIORITY_TONE: Record<ComplaintPriority, StatTone> = { LOW: "neutral", MEDIUM: "info", URGENT: "danger" };
const STATUS_TONE: Record<ComplaintStatus, StatTone> = { OPEN: "warning", IN_PROGRESS: "info", RESOLVED: "success" };

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <p className="text-label-sm text-on-surface-variant">{label}</p>
      <p className="mt-stack-xs text-display-lg text-on-surface" style={{ fontSize: "36px", lineHeight: "40px" }}>
        {value}
      </p>
    </Card>
  );
}

export default function MaintenancePage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "TECHNICIAN";

  const recordsQuery = useQuery({ queryKey: ["maintenance"], queryFn: listMaintenance });
  const statsQuery = useQuery({ queryKey: ["maintenance-stats"], queryFn: getMaintenanceStats });
  const complaintsQuery = useQuery({ queryKey: ["complaints"], queryFn: listComplaints });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["maintenance"] });
    void queryClient.invalidateQueries({ queryKey: ["maintenance-stats"] });
    void queryClient.invalidateQueries({ queryKey: ["complaints"] });
  };

  /* ── Manage system modal ──────────────────────────────────────────────── */
  const [managed, setManaged] = useState<MaintenanceRecordDto | null>(null);
  const [health, setHealth] = useState<HealthStatus>("OPTIMIZED");
  const [techNotes, setTechNotes] = useState("");
  const [visitDate, setVisitDate] = useState("");
  const [visitNotes, setVisitNotes] = useState("");

  const openManage = (r: MaintenanceRecordDto) => {
    setManaged(r);
    setHealth(r.healthStatus);
    setTechNotes(r.technicianNotes ?? "");
    setVisitDate("");
    setVisitNotes("");
  };

  const saveHealthMut = useMutation({
    mutationFn: () => updateMaintenance(managed!.id, { healthStatus: health, technicianNotes: techNotes }),
    onSuccess: () => {
      refresh();
      setManaged(null);
    },
  });
  const addVisitMut = useMutation({
    mutationFn: () => addMaintenanceVisit(managed!.id, { date: new Date(visitDate).toISOString(), notes: visitNotes || undefined }),
    onSuccess: (rec) => {
      refresh();
      setManaged(rec);
      setVisitDate("");
      setVisitNotes("");
    },
  });

  /* ── Issue modals ─────────────────────────────────────────────────────── */
  const [responding, setResponding] = useState<ComplaintDto | null>(null);
  const [cStatus, setCStatus] = useState<ComplaintStatus>("OPEN");
  const [cPriority, setCPriority] = useState<ComplaintPriority>("MEDIUM");
  const respondMut = useMutation({
    mutationFn: () => updateComplaint(responding!.id, { status: cStatus, priority: cPriority }),
    onSuccess: () => {
      refresh();
      setResponding(null);
    },
  });

  const [newOpen, setNewOpen] = useState(false);
  const [nClient, setNClient] = useState("");
  const [nTitle, setNTitle] = useState("");
  const [nDesc, setNDesc] = useState("");
  const [nPriority, setNPriority] = useState<ComplaintPriority>("MEDIUM");
  const clientsQuery = useQuery({
    queryKey: ["clients", { pageSize: 100 }],
    queryFn: () => listClients({ page: 1, pageSize: 100 }),
    enabled: newOpen,
  });
  const createMut = useMutation({
    mutationFn: () =>
      createComplaint({ clientId: nClient, title: nTitle, description: nDesc || undefined, priority: nPriority }),
    onSuccess: () => {
      refresh();
      setNewOpen(false);
      setNClient("");
      setNTitle("");
      setNDesc("");
      setNPriority("MEDIUM");
    },
  });

  const columns: Column<MaintenanceRecordDto>[] = [
    { id: "client", header: t("maintenance.col.client"), cell: (r) => <span className="font-medium text-on-surface">{r.clientName}</span> },
    { id: "install", header: t("maintenance.col.installDate"), cell: (r) => formatDate(r.installDate) },
    { id: "service", header: t("maintenance.col.lastService"), cell: (r) => formatDate(r.lastServiceDate) },
    { id: "warranty", header: t("maintenance.col.warranty"), cell: (r) => <StatChip tone={WARRANTY_TONE[r.warrantyStatus]}>{t(`warrantyStatus.${r.warrantyStatus}`)}</StatChip> },
    { id: "health", header: t("maintenance.col.health"), cell: (r) => <StatChip tone={HEALTH_TONE[r.healthStatus]}>{t(`healthStatus.${r.healthStatus}`)}</StatChip> },
  ];

  return (
    <div className="space-y-stack-lg">
      <PageHeader title={t("maintenance.title")} subtitle={t("maintenance.subtitle")} />

      {/* Stat cards */}
      <div className="grid gap-stack-lg sm:grid-cols-3">
        <StatCard label={t("maintenance.stats.activeWarranties")} value={formatNumber(statsQuery.data?.activeWarranties ?? 0)} />
        <StatCard label={t("maintenance.stats.pendingRepairs")} value={formatNumber(statsQuery.data?.pendingRepairs ?? 0)} />
        <StatCard label={t("maintenance.stats.next7Days")} value={formatNumber(statsQuery.data?.next7Days ?? 0)} />
      </div>

      {/* System Health Monitoring */}
      <section className="space-y-stack-md">
        <h2 className="text-title-lg text-on-surface">{t("maintenance.health.title")}</h2>
        <DataTable
          columns={columns}
          data={recordsQuery.data ?? []}
          getRowId={(r) => r.id}
          isLoading={recordsQuery.isLoading}
          emptyLabel={t("maintenance.health.empty")}
          rowActions={
            canManage
              ? (r) => (
                  <Button variant="ghost" size="sm" onClick={() => openManage(r)}>
                    {t("maintenance.manage")}
                  </Button>
                )
              : undefined
          }
        />
      </section>

      {/* Issue Reports */}
      <section className="space-y-stack-md">
        <div className="flex items-center justify-between">
          <h2 className="text-title-lg text-on-surface">{t("maintenance.issues.title")}</h2>
          {canManage && (
            <Button variant="secondary" size="sm" startIcon={<IconPlus className="h-5 w-5" />} onClick={() => setNewOpen(true)}>
              {t("maintenance.issues.new")}
            </Button>
          )}
        </div>
        <Card className="divide-y divide-outline-variant" noPadding>
          {(complaintsQuery.data ?? []).length === 0 ? (
            <p className="p-stack-lg text-center text-body-md text-on-surface-variant">{t("maintenance.issues.empty")}</p>
          ) : (
            (complaintsQuery.data ?? []).map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-stack-md p-stack-md">
                <div className="min-w-0">
                  <div className="flex items-center gap-stack-sm">
                    <StatChip tone={PRIORITY_TONE[c.priority]}>{t(`complaintPriority.${c.priority}`)}</StatChip>
                    <p className="truncate font-medium text-on-surface">{c.title}</p>
                  </div>
                  <p className="mt-stack-xs text-label-sm text-on-surface-variant">{c.clientName}</p>
                </div>
                <div className="flex shrink-0 items-center gap-stack-sm">
                  <StatChip tone={STATUS_TONE[c.status]}>{t(`complaintStatus.${c.status}`)}</StatChip>
                  {canManage && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setResponding(c);
                        setCStatus(c.status);
                        setCPriority(c.priority);
                      }}
                    >
                      {t("maintenance.issues.respond")}
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </Card>
      </section>

      {/* Manage system modal */}
      <Modal
        open={managed !== null}
        onClose={() => setManaged(null)}
        title={managed ? t("maintenance.manageTitle", { name: managed.clientName }) : ""}
        footer={
          <>
            <Button variant="secondary" onClick={() => setManaged(null)}>{t("actions.cancel")}</Button>
            <Button variant="primary" loading={saveHealthMut.isPending} onClick={() => saveHealthMut.mutate()}>
              {t("maintenance.save")}
            </Button>
          </>
        }
      >
        {managed && (
          <div className="space-y-stack-md">
            <Select
              label={t("maintenance.healthStatus")}
              options={HEALTH_STATUSES.map((h) => ({ value: h, label: t(`healthStatus.${h}`) }))}
              value={health}
              onChange={(e) => setHealth(e.target.value as HealthStatus)}
            />
            <div className="flex flex-col gap-stack-xs">
              <label className="text-label-md text-on-surface-variant">{t("maintenance.techNotes")}</label>
              <textarea
                className="min-h-20 w-full rounded border border-outline-variant bg-surface-container-low p-stack-md text-body-md text-on-surface focus:border-primary focus:shadow-focus-primary focus:outline-none"
                value={techNotes}
                onChange={(e) => setTechNotes(e.target.value)}
              />
            </div>

            <div className="rounded-lg border border-outline-variant p-stack-md">
              <p className="mb-stack-sm text-label-md font-medium text-on-surface">{t("maintenance.addVisit")}</p>
              <div className="grid gap-stack-sm sm:grid-cols-2">
                <Input type="date" label={t("maintenance.visitDate")} value={visitDate} onChange={(e) => setVisitDate(e.target.value)} />
                <Input label={t("maintenance.visitNotes")} value={visitNotes} onChange={(e) => setVisitNotes(e.target.value)} />
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="mt-stack-sm"
                disabled={!visitDate}
                loading={addVisitMut.isPending}
                onClick={() => addVisitMut.mutate()}
              >
                {t("maintenance.logVisit")}
              </Button>

              <p className="mt-stack-md text-label-sm text-on-surface-variant">{t("maintenance.visits")}</p>
              {managed.visits.length === 0 ? (
                <p className="text-label-sm text-on-surface-variant">{t("maintenance.noVisits")}</p>
              ) : (
                <ul className="mt-stack-xs space-y-stack-xs">
                  {managed.visits.map((v) => (
                    <li key={v.id} className="text-label-sm text-on-surface">
                      {formatDate(v.date)} — {v.technician?.name ?? "—"} {v.notes ? `· ${v.notes}` : ""}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Respond modal */}
      <Modal
        open={responding !== null}
        onClose={() => setResponding(null)}
        title={t("maintenance.issues.respondTitle")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setResponding(null)}>{t("actions.cancel")}</Button>
            <Button variant="primary" loading={respondMut.isPending} onClick={() => respondMut.mutate()}>
              {t("maintenance.save")}
            </Button>
          </>
        }
      >
        <div className="space-y-stack-md">
          <Select
            label={t("maintenance.issues.priority")}
            options={COMPLAINT_PRIORITIES.map((p) => ({ value: p, label: t(`complaintPriority.${p}`) }))}
            value={cPriority}
            onChange={(e) => setCPriority(e.target.value as ComplaintPriority)}
          />
          <Select
            label={t("complaintStatus.OPEN")}
            options={COMPLAINT_STATUSES.map((s) => ({ value: s, label: t(`complaintStatus.${s}`) }))}
            value={cStatus}
            onChange={(e) => setCStatus(e.target.value as ComplaintStatus)}
          />
        </div>
      </Modal>

      {/* New issue modal */}
      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title={t("maintenance.issues.newTitle")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setNewOpen(false)}>{t("actions.cancel")}</Button>
            <Button variant="primary" disabled={!nClient || !nTitle} loading={createMut.isPending} onClick={() => createMut.mutate()}>
              {t("maintenance.issues.create")}
            </Button>
          </>
        }
      >
        <div className="space-y-stack-md">
          <Select
            label={t("maintenance.issues.client")}
            placeholder={t("select.placeholder")}
            options={(clientsQuery.data?.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
            value={nClient}
            onChange={(e) => setNClient(e.target.value)}
          />
          <Input label={t("maintenance.issues.issueTitle")} value={nTitle} onChange={(e) => setNTitle(e.target.value)} />
          <Input label={t("maintenance.issues.description")} value={nDesc} onChange={(e) => setNDesc(e.target.value)} />
          <Select
            label={t("maintenance.issues.priority")}
            options={COMPLAINT_PRIORITIES.map((p) => ({ value: p, label: t(`complaintPriority.${p}`) }))}
            value={nPriority}
            onChange={(e) => setNPriority(e.target.value as ComplaintPriority)}
          />
        </div>
      </Modal>
    </div>
  );
}
