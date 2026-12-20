import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Client, Installation, Project, User } from "@prisma/client";
import type { InstallationDto, InstallationStatus } from "@solarflow/shared";
import { PrismaService } from "../prisma/prisma.service";
import { StorageService } from "../storage/storage.service";
import { ProjectsService } from "../projects/projects.service";
import type { AuthenticatedUser } from "../auth/auth.types";
import type {
  AssignInstallationDto,
  CreateInstallationDto,
  UpdateInstallationDto,
} from "./dto/installation.dto";

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic"]);
const WARRANTY_YEARS = 5;

type FullInstallation = Installation & {
  technician: Pick<User, "id" | "name"> | null;
  project: Project & { client: Client };
};

@Injectable()
export class InstallationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly projects: ProjectsService,
  ) {}

  private static toDto(i: FullInstallation): InstallationDto {
    return {
      id: i.id,
      projectId: i.projectId,
      clientId: i.project.clientId,
      clientName: i.project.client.name,
      technicianId: i.technicianId,
      technician: i.technician ? { id: i.technician.id, name: i.technician.name } : null,
      scheduledDate: i.scheduledDate ? i.scheduledDate.toISOString() : null,
      completedDate: i.completedDate ? i.completedDate.toISOString() : null,
      photoKeys: i.photoKeys,
      notes: i.notes,
      status: i.status as InstallationStatus,
    };
  }

  private async getScoped(companyId: string, id: string): Promise<FullInstallation> {
    const installation = await this.prisma.installation.findFirst({
      where: { id, project: { client: { companyId, deletedAt: null } } },
      include: { technician: { select: { id: true, name: true } }, project: { include: { client: true } } },
    });
    if (!installation) throw new NotFoundException("Installation not found");
    return installation;
  }

  private static assertOwnerOrAdmin(user: AuthenticatedUser, i: FullInstallation): void {
    if (user.role === "ADMIN") return;
    if (user.role === "TECHNICIAN" && i.technicianId === user.id) return;
    throw new ForbiddenException("You can only manage installations assigned to you");
  }

  async getByProject(companyId: string, projectId: string): Promise<InstallationDto | null> {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, client: { companyId, deletedAt: null } },
      select: { id: true },
    });
    if (!project) throw new NotFoundException("Project not found");

    const installation = await this.prisma.installation.findUnique({
      where: { projectId },
      include: { technician: { select: { id: true, name: true } }, project: { include: { client: true } } },
    });
    return installation ? InstallationsService.toDto(installation) : null;
  }

  /** Create-or-update the installation for a project (Admin schedules/assigns). */
  async upsert(companyId: string, dto: CreateInstallationDto): Promise<InstallationDto> {
    const project = await this.prisma.project.findFirst({
      where: { id: dto.projectId, client: { companyId, deletedAt: null } },
      select: { id: true },
    });
    if (!project) throw new NotFoundException("Project not found");

    await this.prisma.installation.upsert({
      where: { projectId: dto.projectId },
      create: {
        projectId: dto.projectId,
        technicianId: dto.technicianId ?? null,
        scheduledDate: dto.scheduledDate ?? null,
        status: "SCHEDULED",
      },
      update: {
        ...(dto.technicianId !== undefined ? { technicianId: dto.technicianId } : {}),
        ...(dto.scheduledDate !== undefined ? { scheduledDate: dto.scheduledDate } : {}),
      },
    });
    return InstallationsService.toDto(await this.getScopedByProject(companyId, dto.projectId));
  }

  private async getScopedByProject(companyId: string, projectId: string): Promise<FullInstallation> {
    const i = await this.prisma.installation.findUnique({
      where: { projectId },
      include: { technician: { select: { id: true, name: true } }, project: { include: { client: true } } },
    });
    if (!i || i.project.client.companyId !== companyId) {
      throw new NotFoundException("Installation not found");
    }
    return i;
  }

  async assign(companyId: string, id: string, dto: AssignInstallationDto): Promise<InstallationDto> {
    await this.getScoped(companyId, id);
    if (dto.technicianId) {
      const tech = await this.prisma.user.findFirst({
        where: { id: dto.technicianId, companyId },
        select: { id: true },
      });
      if (!tech) throw new NotFoundException("Assignee not found in this company");
    }
    await this.prisma.installation.update({
      where: { id },
      data: {
        ...(dto.technicianId !== undefined ? { technicianId: dto.technicianId } : {}),
        ...(dto.scheduledDate !== undefined ? { scheduledDate: dto.scheduledDate } : {}),
      },
    });
    return InstallationsService.toDto(await this.getScoped(companyId, id));
  }

  async update(
    user: AuthenticatedUser,
    id: string,
    dto: UpdateInstallationDto,
  ): Promise<InstallationDto> {
    const installation = await this.getScoped(user.companyId, id);
    InstallationsService.assertOwnerOrAdmin(user, installation);
    await this.prisma.installation.update({
      where: { id },
      data: {
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });
    return InstallationsService.toDto(await this.getScoped(user.companyId, id));
  }

  async addPhotos(
    user: AuthenticatedUser,
    id: string,
    files: Express.Multer.File[],
  ): Promise<InstallationDto> {
    if (!files || files.length === 0) throw new BadRequestException("No files provided");
    for (const f of files) {
      if (!ALLOWED_IMAGE_TYPES.has(f.mimetype)) {
        throw new BadRequestException(`Unsupported file type: ${f.mimetype}`);
      }
    }
    const installation = await this.getScoped(user.companyId, id);
    InstallationsService.assertOwnerOrAdmin(user, installation);

    const uploaded = await Promise.all(
      files.map((f) =>
        this.storage.upload({
          buffer: f.buffer,
          mimeType: f.mimetype,
          keyPrefix: `installations/${id}`,
          filename: f.originalname,
        }),
      ),
    );
    await this.prisma.installation.update({
      where: { id },
      data: { photoKeys: { push: uploaded.map((u) => u.key) } },
    });
    return InstallationsService.toDto(await this.getScoped(user.companyId, id));
  }

  /** Mark complete → move project to INSTALLED + open a maintenance record. */
  async complete(user: AuthenticatedUser, id: string): Promise<InstallationDto> {
    const installation = await this.getScoped(user.companyId, id);
    InstallationsService.assertOwnerOrAdmin(user, installation);

    const now = new Date();
    await this.prisma.installation.update({
      where: { id },
      data: { status: "COMPLETED", completedDate: now },
    });

    // Pipeline + client status sync (reuses M7 transition logic).
    await this.projects.transitionStage(installation.projectId, "INSTALLED", user.id);

    // Open a maintenance record for the client if one doesn't exist yet.
    const existing = await this.prisma.maintenanceRecord.findFirst({
      where: { clientId: installation.project.clientId },
      select: { id: true },
    });
    if (!existing) {
      const warrantyEnd = new Date(now);
      warrantyEnd.setFullYear(warrantyEnd.getFullYear() + WARRANTY_YEARS);
      await this.prisma.maintenanceRecord.create({
        data: {
          clientId: installation.project.clientId,
          installDate: now,
          lastServiceDate: now,
          warrantyStart: now,
          warrantyEnd,
          healthStatus: "OPTIMIZED",
          createdById: user.id,
        },
      });
    }

    return InstallationsService.toDto(await this.getScoped(user.companyId, id));
  }
}
