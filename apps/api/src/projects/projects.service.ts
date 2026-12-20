import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { Client, Project, User } from "@prisma/client";
import {
  PROJECT_STAGES,
  type ClientStatus,
  type ProjectBoardDto,
  type ProjectCardDto,
  type ProjectStage,
  type ProjectStageHistoryDto,
  type PropertyType,
} from "@solarflow/shared";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthenticatedUser } from "../auth/auth.types";

// Pipeline stage ⇄ client status are kept in lock-step.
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

const STATUS_TO_STAGE: Record<ClientStatus, ProjectStage> = {
  LEAD: "LEAD",
  SURVEY: "SITE_SURVEY",
  PLAN_GENERATED: "PLAN_GENERATED",
  QUOTED: "QUOTATION_SENT",
  APPROVED: "APPROVED",
  SCHEDULED: "INSTALLATION_SCHEDULED",
  INSTALLED: "INSTALLED",
  MAINTENANCE: "MAINTENANCE",
};

type ProjectWithRels = Project & {
  client: Client;
  assignedTechnician: Pick<User, "id" | "name"> | null;
};

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  private static toCard(p: ProjectWithRels): ProjectCardDto {
    return {
      id: p.id,
      clientId: p.clientId,
      clientName: p.client.name,
      refCode: p.client.refCode,
      propertyType: p.client.propertyType as PropertyType,
      stage: p.stage as ProjectStage,
      status: p.client.status as ClientStatus,
      kWp: p.kWp,
      assignee: p.assignedTechnician
        ? { id: p.assignedTechnician.id, name: p.assignedTechnician.name }
        : null,
    };
  }

  /** Backfills a Project for any company client that doesn't have one yet. */
  private async ensureProjects(companyId: string): Promise<void> {
    const orphanClients = await this.prisma.client.findMany({
      where: { companyId, deletedAt: null, project: { is: null } },
      include: { aiPlans: { where: { isRecommended: true }, take: 1 } },
    });
    if (orphanClients.length === 0) return;

    await this.prisma.$transaction(
      orphanClients.map((c) =>
        this.prisma.project.create({
          data: {
            clientId: c.id,
            stage: STATUS_TO_STAGE[c.status as ClientStatus],
            kWp: c.aiPlans[0]?.systemSizeKw ?? null,
            assignedTechnicianId: c.assignedEngineerId,
          },
        }),
      ),
    );
  }

  async getBoard(
    companyId: string,
    filters: { search?: string; assigneeId?: string },
  ): Promise<ProjectBoardDto> {
    await this.ensureProjects(companyId);

    const where: Prisma.ProjectWhereInput = {
      client: {
        companyId,
        deletedAt: null,
        ...(filters.search
          ? { name: { contains: filters.search, mode: "insensitive" } }
          : {}),
      },
      ...(filters.assigneeId ? { assignedTechnicianId: filters.assigneeId } : {}),
    };

    const projects = await this.prisma.project.findMany({
      where,
      include: { client: true, assignedTechnician: { select: { id: true, name: true } } },
      orderBy: { updatedAt: "desc" },
    });

    const byStage = new Map<ProjectStage, ProjectCardDto[]>();
    for (const stage of PROJECT_STAGES) byStage.set(stage, []);
    for (const p of projects) {
      byStage.get(p.stage as ProjectStage)?.push(ProjectsService.toCard(p));
    }

    return {
      columns: PROJECT_STAGES.map((stage) => ({ stage, projects: byStage.get(stage) ?? [] })),
    };
  }

  private async getScoped(companyId: string, id: string): Promise<ProjectWithRels> {
    const project = await this.prisma.project.findFirst({
      where: { id, client: { companyId, deletedAt: null } },
      include: { client: true, assignedTechnician: { select: { id: true, name: true } } },
    });
    if (!project) throw new NotFoundException("Project not found");
    return project;
  }

  async moveStage(
    user: AuthenticatedUser,
    id: string,
    newStage: ProjectStage,
  ): Promise<ProjectCardDto> {
    const project = await this.getScoped(user.companyId, id);

    // §8: Technicians may only move their OWN assigned projects.
    if (user.role === "TECHNICIAN" && project.assignedTechnicianId !== user.id) {
      throw new ForbiddenException("You can only move projects assigned to you");
    }

    await this.transitionStage(id, newStage, user.id);
    return ProjectsService.toCard(await this.getScoped(user.companyId, id));
  }

  /**
   * Stage transition WITHOUT RBAC/scoping — writes history + syncs client status
   * in one transaction. For internal callers (e.g. installation completion); the
   * caller is responsible for authorization. No-op if already in `toStage`.
   */
  async transitionStage(
    projectId: string,
    toStage: ProjectStage,
    changedById: string,
  ): Promise<void> {
    const project = await this.prisma.project.findUniqueOrThrow({ where: { id: projectId } });
    if (project.stage === toStage) return;

    await this.prisma.$transaction([
      this.prisma.project.update({ where: { id: projectId }, data: { stage: toStage } }),
      this.prisma.projectStageHistory.create({
        data: { projectId, fromStage: project.stage, toStage, changedById },
      }),
      this.prisma.client.update({
        where: { id: project.clientId },
        data: { status: STAGE_TO_STATUS[toStage] },
      }),
    ]);
  }

  async assign(
    companyId: string,
    id: string,
    technicianId: string | null,
  ): Promise<ProjectCardDto> {
    await this.getScoped(companyId, id);
    if (technicianId) {
      const tech = await this.prisma.user.findFirst({
        where: { id: technicianId, companyId },
        select: { id: true },
      });
      if (!tech) throw new NotFoundException("Assignee not found in this company");
    }
    await this.prisma.project.update({
      where: { id },
      data: { assignedTechnicianId: technicianId },
    });
    return ProjectsService.toCard(await this.getScoped(companyId, id));
  }

  async getHistory(companyId: string, id: string): Promise<ProjectStageHistoryDto[]> {
    await this.getScoped(companyId, id);
    const rows = await this.prisma.projectStageHistory.findMany({
      where: { projectId: id },
      orderBy: { changedAt: "desc" },
    });

    const userIds = [...new Set(rows.map((r) => r.changedById).filter((x): x is string => !!x))];
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true },
    });
    const nameById = new Map(users.map((u) => [u.id, u.name]));

    return rows.map((r) => ({
      id: r.id,
      fromStage: (r.fromStage as ProjectStage | null) ?? null,
      toStage: r.toStage as ProjectStage,
      changedBy: r.changedById
        ? { id: r.changedById, name: nameById.get(r.changedById) ?? "—" }
        : null,
      changedAt: r.changedAt.toISOString(),
    }));
  }
}
