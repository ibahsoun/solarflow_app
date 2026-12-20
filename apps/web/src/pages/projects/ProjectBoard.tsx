import { useMemo, useState, type DragEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  PROJECT_STAGES,
  type ClientStatus,
  type ProjectBoardDto,
  type ProjectCardDto,
  type ProjectStage,
} from "@solarflow/shared";
import { Button, Card, Input, PageHeader, Select, StatChip } from "../../components/ui";
import { IconExport, IconSearch, IconWrench } from "../../components/icons";
import { useAuth } from "../../context/AuthContext";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { CLIENT_STATUS_TONE, initialsOf } from "../../lib/clientStatus";
import { downloadCsv } from "../../lib/csv";
import { getBoard, assignProject, moveProjectStage } from "../../api/projects";
import { listUsers } from "../../api/users";

// Optimistic status mirror of the stage move (server is the source of truth).
const STAGE_TO_STATUS: Record<ProjectStage, ClientStatus> = {
  LEAD: "LEAD",
  SITE_SURVEY: "SURVEY",
  PLAN_GENERATED: "PLAN_GENERATED",
  QUOTATION_SENT: "QUOTED",
  APPROVED: "APPROVED",
  INSTALLATION_SCHEDULED: "SCHEDULED",
  INSTALLED: "INSTALLED",
  MAINTENANCE: "MAINTENANCE",
};

function moveCardInBoard(board: ProjectBoardDto, id: string, toStage: ProjectStage): ProjectBoardDto {
  let moved: ProjectCardDto | undefined;
  const stripped = board.columns.map((col) => ({
    ...col,
    projects: col.projects.filter((p) => {
      if (p.id === id) {
        moved = { ...p, stage: toStage, status: STAGE_TO_STATUS[toStage] };
        return false;
      }
      return true;
    }),
  }));
  if (!moved) return board;
  return {
    columns: stripped.map((col) =>
      col.stage === toStage ? { ...col, projects: [moved as ProjectCardDto, ...col.projects] } : col,
    ),
  };
}

export default function ProjectBoard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "SALES";

  const [searchInput, setSearchInput] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const search = useDebouncedValue(searchInput);

  const queryKey = useMemo(() => ["projects", { search, assigneeId }] as const, [search, assigneeId]);

  const boardQuery = useQuery({
    queryKey,
    queryFn: () => getBoard({ search: search || undefined, assigneeId: assigneeId || undefined }),
    placeholderData: keepPreviousData,
  });
  const usersQuery = useQuery({ queryKey: ["users"], queryFn: listUsers });
  const board = boardQuery.data;

  const moveMut = useMutation({
    mutationFn: (v: { id: string; toStage: ProjectStage }) => moveProjectStage(v.id, v.toStage),
    onMutate: async (v) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData<ProjectBoardDto>(queryKey);
      if (prev) queryClient.setQueryData(queryKey, moveCardInBoard(prev, v.id, v.toStage));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(queryKey, ctx.prev);
      setToast(t("projects.moveError"));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  const assignMut = useMutation({
    mutationFn: (v: { id: string; technicianId: string | null }) => assignProject(v.id, v.technicianId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  const findCard = (id: string): ProjectCardDto | undefined =>
    board?.columns.flatMap((c) => c.projects).find((p) => p.id === id);

  const handleDrop = (e: DragEvent<HTMLDivElement>, toStage: ProjectStage) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain") || draggedId;
    setDraggedId(null);
    if (!id) return;
    const card = findCard(id);
    if (!card || card.stage === toStage) return;
    moveMut.mutate({ id, toStage });
  };

  const handleExport = () => {
    const rows = (board?.columns ?? []).flatMap((c) =>
      c.projects.map((p) => [
        p.clientName,
        p.refCode ?? "",
        t(`propertyType.${p.propertyType}`),
        t(`projectStage.${p.stage}`),
        p.kWp != null ? String(p.kWp) : "",
        p.assignee?.name ?? "",
      ]),
    );
    downloadCsv(
      "projects.csv",
      ["Client", "Ref", "Type", "Stage", "kWp", "Assignee"],
      rows,
    );
  };

  const assigneeOptions = [
    { value: "", label: t("projects.unassigned") },
    ...(usersQuery.data ?? []).map((u) => ({ value: u.id, label: u.name })),
  ];

  return (
    <div className="space-y-stack-lg">
      <PageHeader
        title={t("projects.title")}
        subtitle={t("projects.subtitle")}
        actions={
          <Button variant="secondary" startIcon={<IconExport className="h-5 w-5" />} onClick={handleExport}>
            {t("projects.export")}
          </Button>
        }
      />

      <Card className="flex flex-wrap items-end gap-stack-md">
        <div className="min-w-60 flex-1">
          <Input
            type="search"
            aria-label={t("common.search")}
            placeholder={t("projects.searchPlaceholder")}
            startIcon={<IconSearch />}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <div className="min-w-48">
          <Select
            label={t("projects.assignee")}
            options={[{ value: "", label: t("projects.allAssignees") }, ...(usersQuery.data ?? []).map((u) => ({ value: u.id, label: u.name }))]}
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
          />
        </div>
      </Card>

      {toast && (
        <div className="rounded border border-error/40 bg-error/10 px-stack-md py-stack-sm text-label-md text-error">
          {toast}
        </div>
      )}

      <div className="flex gap-stack-md overflow-x-auto pb-stack-md">
        {(board?.columns ?? PROJECT_STAGES.map((stage) => ({ stage, projects: [] }))).map((col) => (
          <div
            key={col.stage}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
            }}
            onDrop={(e) => handleDrop(e, col.stage)}
            className="flex w-72 shrink-0 flex-col rounded-lg border border-outline-variant bg-surface-container-low"
          >
            <div className="flex items-center justify-between border-b border-outline-variant px-stack-md py-stack-sm">
              <span className="text-label-md font-medium text-on-surface">{t(`projectStage.${col.stage}`)}</span>
              <span className="text-label-sm text-on-surface-variant">{col.projects.length}</span>
            </div>

            <div className="flex min-h-24 flex-col gap-stack-sm p-stack-sm">
              {col.projects.length === 0 && (
                <p className="px-stack-sm py-stack-md text-center text-label-sm text-on-surface-variant">
                  {t("projects.empty")}
                </p>
              )}
              {col.projects.map((p) => (
                <Card
                  key={p.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", p.id);
                    e.dataTransfer.effectAllowed = "move";
                    setDraggedId(p.id);
                  }}
                  onDragEnd={() => setDraggedId(null)}
                  className={`cursor-grab p-stack-md active:cursor-grabbing ${draggedId === p.id ? "opacity-50" : ""}`}
                >
                  <div className="flex items-start justify-between gap-stack-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-on-surface">{p.clientName}</p>
                      <p className="text-label-sm text-on-surface-variant">{p.refCode}</p>
                    </div>
                    <StatChip tone={p.propertyType === "BUSINESS" ? "info" : "neutral"}>
                      {t(`propertyType.${p.propertyType}`)}
                    </StatChip>
                  </div>

                  <div className="mt-stack-sm flex items-center justify-between">
                    <StatChip tone={CLIENT_STATUS_TONE[p.status]}>{t(`clientStatus.${p.status}`)}</StatChip>
                    {p.kWp != null && (
                      <span className="text-label-sm text-on-surface-variant">
                        {t("projects.kwp", { n: p.kWp })}
                      </span>
                    )}
                  </div>

                  <div className="mt-stack-sm flex items-center gap-stack-sm">
                    {p.assignee ? (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-label-sm font-semibold text-primary">
                        {initialsOf(p.assignee.name)}
                      </span>
                    ) : null}
                    {canManage ? (
                      <Select
                        aria-label={t("projects.assignAria")}
                        className="h-8 text-label-sm"
                        options={assigneeOptions}
                        value={p.assignee?.id ?? ""}
                        onChange={(e) => assignMut.mutate({ id: p.id, technicianId: e.target.value || null })}
                      />
                    ) : (
                      <span className="text-label-sm text-on-surface-variant">
                        {p.assignee?.name ?? t("projects.unassigned")}
                      </span>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      iconOnly
                      className="ms-auto shrink-0"
                      aria-label={t("installation.title")}
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/projects/${p.id}/install`);
                      }}
                      startIcon={<IconWrench className="h-5 w-5" />}
                    />
                  </div>
                </Card>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
