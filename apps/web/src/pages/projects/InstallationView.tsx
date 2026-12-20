import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { InstallationDto, InstallationStatus } from "@solarflow/shared";
import {
  Button,
  Card,
  ImageUploadZone,
  Input,
  PageHeader,
  Select,
  StatChip,
  type StatTone,
} from "../../components/ui";
import { IconChevronLeft } from "../../components/icons";
import { useAuth } from "../../context/AuthContext";
import { formatDate } from "../../lib/format";
import {
  assignInstallation,
  completeInstallation,
  createInstallation,
  getInstallationByProject,
  updateInstallation,
  uploadInstallationPhotos,
} from "../../api/installations";
import { listUsers } from "../../api/users";

const STATUS_TONE: Record<InstallationStatus, StatTone> = {
  SCHEDULED: "neutral",
  IN_PROGRESS: "info",
  COMPLETED: "success",
};

export default function InstallationView() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { projectId } = useParams<{ projectId: string }>();
  const pid = projectId!;
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const installQuery = useQuery({ queryKey: ["installation", pid], queryFn: () => getInstallationByProject(pid) });
  const usersQuery = useQuery({ queryKey: ["users"], queryFn: listUsers });
  const inst = installQuery.data ?? null;

  const canManage = (i: InstallationDto | null): boolean =>
    isAdmin || (user?.role === "TECHNICIAN" && !!i && i.technicianId === user.id);

  const [technicianId, setTechnicianId] = useState("");
  const [scheduledDate, setScheduledDate] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (inst) {
      setTechnicianId(inst.technicianId ?? "");
      setScheduledDate(inst.scheduledDate ? inst.scheduledDate.slice(0, 10) : "");
      setNotes(inst.notes ?? "");
    }
  }, [inst?.id, inst?.technicianId, inst?.scheduledDate, inst?.notes]);

  const set = (data: InstallationDto) => queryClient.setQueryData(["installation", pid], data);

  const createMut = useMutation({
    mutationFn: () =>
      createInstallation({
        projectId: pid,
        technicianId: technicianId || undefined,
        scheduledDate: scheduledDate ? new Date(scheduledDate).toISOString() : undefined,
      }),
    onSuccess: set,
  });
  const assignMut = useMutation({
    mutationFn: () =>
      assignInstallation(inst!.id, {
        technicianId: technicianId || null,
        scheduledDate: scheduledDate ? new Date(scheduledDate).toISOString() : undefined,
      }),
    onSuccess: set,
  });
  const notesMut = useMutation({ mutationFn: () => updateInstallation(inst!.id, { notes }), onSuccess: set });
  const uploadMut = useMutation({
    mutationFn: (files: File[]) => uploadInstallationPhotos(inst!.id, files),
    onSuccess: set,
  });
  const completeMut = useMutation({
    mutationFn: () => completeInstallation(inst!.id),
    onSuccess: (data) => {
      set(data);
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["maintenance"] });
    },
  });

  const techOptions = [
    { value: "", label: t("projects.unassigned") },
    ...(usersQuery.data ?? []).map((u) => ({ value: u.id, label: u.name })),
  ];

  return (
    <div className="space-y-stack-lg">
      <PageHeader
        title={t("installation.title")}
        subtitle={inst ? t("installation.for", { name: inst.clientName }) : undefined}
        actions={
          <Button variant="ghost" startIcon={<IconChevronLeft className="h-5 w-5 rtl:rotate-180" />} onClick={() => navigate("/projects")}>
            {t("installation.back")}
          </Button>
        }
      />

      {installQuery.isLoading ? (
        <p className="text-body-md text-on-surface-variant">{t("common.loading")}</p>
      ) : !inst ? (
        // No installation yet
        <Card className="space-y-stack-md">
          <p className="text-body-md text-on-surface-variant">{t("installation.none")}</p>
          {isAdmin ? (
            <div className="grid gap-stack-md sm:grid-cols-2">
              <Select label={t("installation.technician")} options={techOptions} value={technicianId} onChange={(e) => setTechnicianId(e.target.value)} />
              <Input type="date" label={t("installation.scheduledDate")} value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} />
              <div className="sm:col-span-2">
                <Button variant="primary" loading={createMut.isPending} onClick={() => createMut.mutate()}>
                  {t("installation.schedule")}
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-label-sm text-on-surface-variant">{t("installation.viewerNote")}</p>
          )}
        </Card>
      ) : (
        <div className="grid gap-stack-lg lg:grid-cols-3">
          <div className="space-y-stack-lg lg:col-span-2">
            {/* Schedule / assignment */}
            <Card className="space-y-stack-md">
              <div className="flex items-center justify-between">
                <h2 className="text-title-lg text-on-surface">{t("installation.status")}</h2>
                <StatChip tone={STATUS_TONE[inst.status]}>{t(`installationStatus.${inst.status}`)}</StatChip>
              </div>
              <div className="grid gap-stack-md sm:grid-cols-2">
                <Select label={t("installation.technician")} options={techOptions} value={technicianId} disabled={!isAdmin} onChange={(e) => setTechnicianId(e.target.value)} />
                <Input type="date" label={t("installation.scheduledDate")} value={scheduledDate} disabled={!isAdmin} onChange={(e) => setScheduledDate(e.target.value)} />
              </div>
              {isAdmin && (
                <Button variant="secondary" size="sm" loading={assignMut.isPending} onClick={() => assignMut.mutate()}>
                  {t("maintenance.save")}
                </Button>
              )}
              {inst.completedDate && (
                <p className="text-label-sm text-primary">{t("installation.completed", { date: formatDate(inst.completedDate) })}</p>
              )}
            </Card>

            {/* Notes */}
            <Card className="space-y-stack-sm">
              <h2 className="text-title-lg text-on-surface">{t("installation.notes")}</h2>
              <textarea
                className="min-h-24 w-full rounded border border-outline-variant bg-surface-container-low p-stack-md text-body-md text-on-surface focus:border-primary focus:shadow-focus-primary focus:outline-none disabled:opacity-60"
                placeholder={t("installation.notesPlaceholder")}
                value={notes}
                disabled={!canManage(inst)}
                onChange={(e) => setNotes(e.target.value)}
              />
              {canManage(inst) && (
                <Button variant="secondary" size="sm" loading={notesMut.isPending} onClick={() => notesMut.mutate()}>
                  {t("installation.saveNotes")}
                </Button>
              )}
            </Card>

            {/* Photos */}
            <Card className="space-y-stack-md">
              <h2 className="text-title-lg text-on-surface">{t("installation.photos")}</h2>
              <ImageUploadZone
                label={t("installation.photos")}
                helperText={t("installation.photosHint")}
                uploadedCount={inst.photoKeys.length}
                uploading={uploadMut.isPending}
                disabled={!canManage(inst)}
                disabledHint={t("installation.viewerNote")}
                onSelect={(files) => uploadMut.mutate(files)}
              />
            </Card>
          </div>

          {/* Complete */}
          <Card className="space-y-stack-md">
            <h2 className="text-title-lg text-on-surface">{t("installation.complete")}</h2>
            {canManage(inst) ? (
              <Button
                variant="primary"
                className="w-full"
                disabled={inst.status === "COMPLETED"}
                loading={completeMut.isPending}
                onClick={() => completeMut.mutate()}
              >
                {inst.status === "COMPLETED"
                  ? t(`installationStatus.${inst.status}`)
                  : t("installation.complete")}
              </Button>
            ) : (
              <p className="text-label-sm text-on-surface-variant">{t("installation.viewerNote")}</p>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
