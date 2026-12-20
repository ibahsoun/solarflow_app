import { Injectable, NotFoundException } from "@nestjs/common";
import type {
  Client,
  Complaint,
  MaintenanceRecord,
  MaintenanceVisit,
  User,
} from "@prisma/client";
import {
  type ComplaintDto,
  type ComplaintPriority,
  type ComplaintStatus,
  type HealthStatus,
  type MaintenanceRecordDto,
  type MaintenanceStatsDto,
  type WarrantyStatus,
} from "@solarflow/shared";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthenticatedUser } from "../auth/auth.types";
import type {
  CreateComplaintDto,
  CreateVisitDto,
  UpdateComplaintDto,
  UpdateMaintenanceDto,
} from "./dto/maintenance.dto";

const DAY = 24 * 60 * 60 * 1000;
const HEALTH_ORDER: Record<HealthStatus, number> = { CRITICAL: 0, ALERT: 1, OPTIMIZED: 2 };

type FullRecord = MaintenanceRecord & {
  client: Client;
  visits: Array<MaintenanceVisit & { technician: Pick<User, "id" | "name"> | null }>;
};

function warrantyStatus(end: Date | null): WarrantyStatus {
  if (!end) return "NONE";
  const now = Date.now();
  const e = end.getTime();
  if (e < now) return "EXPIRED";
  if (e < now + 30 * DAY) return "EXPIRING";
  return "ACTIVE";
}

@Injectable()
export class MaintenanceService {
  constructor(private readonly prisma: PrismaService) {}

  private static toRecordDto(r: FullRecord): MaintenanceRecordDto {
    return {
      id: r.id,
      clientId: r.clientId,
      clientName: r.client.name,
      installDate: r.installDate?.toISOString() ?? null,
      lastServiceDate: r.lastServiceDate?.toISOString() ?? null,
      warrantyStart: r.warrantyStart?.toISOString() ?? null,
      warrantyEnd: r.warrantyEnd?.toISOString() ?? null,
      warrantyStatus: warrantyStatus(r.warrantyEnd),
      healthStatus: r.healthStatus as HealthStatus,
      technicianNotes: r.technicianNotes,
      visits: r.visits.map((v) => ({
        id: v.id,
        date: v.date.toISOString(),
        technician: v.technician ? { id: v.technician.id, name: v.technician.name } : null,
        notes: v.notes,
      })),
    };
  }

  private static toComplaintDto(c: Complaint & { client: Client }): ComplaintDto {
    return {
      id: c.id,
      clientId: c.clientId,
      clientName: c.client.name,
      title: c.title,
      description: c.description,
      priority: c.priority as ComplaintPriority,
      status: c.status as ComplaintStatus,
      createdAt: c.createdAt.toISOString(),
    };
  }

  private recordInclude() {
    return {
      client: true,
      visits: {
        include: { technician: { select: { id: true, name: true } } },
        orderBy: { date: "desc" as const },
      },
    };
  }

  async listRecords(companyId: string): Promise<MaintenanceRecordDto[]> {
    const rows = await this.prisma.maintenanceRecord.findMany({
      where: { client: { companyId, deletedAt: null } },
      include: this.recordInclude(),
    });
    return rows
      .map(MaintenanceService.toRecordDto)
      .sort(
        (a, b) =>
          HEALTH_ORDER[a.healthStatus] - HEALTH_ORDER[b.healthStatus] ||
          a.clientName.localeCompare(b.clientName),
      );
  }

  async getStats(companyId: string): Promise<MaintenanceStatsDto> {
    const now = new Date();
    const in7 = new Date(now.getTime() + 7 * DAY);
    const [activeWarranties, pendingRepairs, next7Days] = await this.prisma.$transaction([
      this.prisma.maintenanceRecord.count({
        where: { client: { companyId, deletedAt: null }, warrantyEnd: { gte: now } },
      }),
      this.prisma.complaint.count({
        where: { client: { companyId, deletedAt: null }, status: { not: "RESOLVED" } },
      }),
      this.prisma.installation.count({
        where: {
          project: { client: { companyId, deletedAt: null } },
          status: { not: "COMPLETED" },
          scheduledDate: { gte: now, lte: in7 },
        },
      }),
    ]);
    return { activeWarranties, pendingRepairs, next7Days };
  }

  private async getScopedRecord(companyId: string, id: string): Promise<FullRecord> {
    const record = await this.prisma.maintenanceRecord.findFirst({
      where: { id, client: { companyId, deletedAt: null } },
      include: this.recordInclude(),
    });
    if (!record) throw new NotFoundException("Maintenance record not found");
    return record;
  }

  async updateRecord(
    user: AuthenticatedUser,
    id: string,
    dto: UpdateMaintenanceDto,
  ): Promise<MaintenanceRecordDto> {
    await this.getScopedRecord(user.companyId, id);

    // Technicians may only touch health / notes / last-service. Admin edits all.
    const data =
      user.role === "TECHNICIAN"
        ? {
            ...(dto.healthStatus !== undefined ? { healthStatus: dto.healthStatus } : {}),
            ...(dto.technicianNotes !== undefined ? { technicianNotes: dto.technicianNotes } : {}),
            ...(dto.lastServiceDate !== undefined ? { lastServiceDate: dto.lastServiceDate } : {}),
          }
        : {
            ...(dto.healthStatus !== undefined ? { healthStatus: dto.healthStatus } : {}),
            ...(dto.technicianNotes !== undefined ? { technicianNotes: dto.technicianNotes } : {}),
            ...(dto.lastServiceDate !== undefined ? { lastServiceDate: dto.lastServiceDate } : {}),
            ...(dto.warrantyStart !== undefined ? { warrantyStart: dto.warrantyStart } : {}),
            ...(dto.warrantyEnd !== undefined ? { warrantyEnd: dto.warrantyEnd } : {}),
            ...(dto.installDate !== undefined ? { installDate: dto.installDate } : {}),
          };

    await this.prisma.maintenanceRecord.update({ where: { id }, data });
    return MaintenanceService.toRecordDto(await this.getScopedRecord(user.companyId, id));
  }

  async addVisit(
    user: AuthenticatedUser,
    recordId: string,
    dto: CreateVisitDto,
  ): Promise<MaintenanceRecordDto> {
    await this.getScopedRecord(user.companyId, recordId);
    await this.prisma.$transaction([
      this.prisma.maintenanceVisit.create({
        data: {
          recordId,
          date: dto.date,
          technicianId: dto.technicianId ?? user.id,
          notes: dto.notes ?? null,
        },
      }),
      this.prisma.maintenanceRecord.update({
        where: { id: recordId },
        data: { lastServiceDate: dto.date },
      }),
    ]);
    return MaintenanceService.toRecordDto(await this.getScopedRecord(user.companyId, recordId));
  }

  /* ── Complaints (Issue Reports) ─────────────────────────────────────────── */

  async listComplaints(companyId: string): Promise<ComplaintDto[]> {
    const rows = await this.prisma.complaint.findMany({
      where: { client: { companyId, deletedAt: null } },
      include: { client: true },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    });
    return rows.map(MaintenanceService.toComplaintDto);
  }

  async createComplaint(companyId: string, dto: CreateComplaintDto): Promise<ComplaintDto> {
    const client = await this.prisma.client.findFirst({
      where: { id: dto.clientId, companyId, deletedAt: null },
      select: { id: true },
    });
    if (!client) throw new NotFoundException("Client not found");
    const created = await this.prisma.complaint.create({
      data: {
        clientId: dto.clientId,
        title: dto.title,
        description: dto.description ?? null,
        priority: dto.priority ?? "MEDIUM",
      },
      include: { client: true },
    });
    return MaintenanceService.toComplaintDto(created);
  }

  async updateComplaint(
    companyId: string,
    id: string,
    dto: UpdateComplaintDto,
  ): Promise<ComplaintDto> {
    const complaint = await this.prisma.complaint.findFirst({
      where: { id, client: { companyId, deletedAt: null } },
      select: { id: true },
    });
    if (!complaint) throw new NotFoundException("Complaint not found");
    const updated = await this.prisma.complaint.update({
      where: { id },
      data: {
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
      },
      include: { client: true },
    });
    return MaintenanceService.toComplaintDto(updated);
  }
}
