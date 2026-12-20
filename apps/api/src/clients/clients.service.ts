import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { Client, User } from "@prisma/client";
import type { ClientDto, ClientStatus, Paginated, PropertyType } from "@solarflow/shared";
import { PrismaService } from "../prisma/prisma.service";
import type { CreateClientDto } from "./dto/create-client.dto";
import type { UpdateClientDto } from "./dto/update-client.dto";
import type { ListClientsQueryDto } from "./dto/list-clients-query.dto";

type ClientWithEngineer = Client & {
  assignedEngineer: Pick<User, "id" | "name"> | null;
};

const ENGINEER_SELECT = { id: true, name: true } as const;

@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  private static toDto(client: ClientWithEngineer): ClientDto {
    return {
      id: client.id,
      name: client.name,
      phone: client.phone,
      location: client.location,
      propertyType: client.propertyType as PropertyType,
      budget: client.budget ? client.budget.toString() : null,
      status: client.status as ClientStatus,
      notes: client.notes,
      refCode: client.refCode,
      assignedEngineerId: client.assignedEngineerId,
      assignedEngineer: client.assignedEngineer
        ? { id: client.assignedEngineer.id, name: client.assignedEngineer.name }
        : null,
      createdAt: client.createdAt.toISOString(),
      updatedAt: client.updatedAt.toISOString(),
    };
  }

  async list(
    companyId: string,
    query: ListClientsQueryDto,
  ): Promise<Paginated<ClientDto>> {
    const { page, pageSize, search, status, location, propertyType } = query;

    const where: Prisma.ClientWhereInput = {
      companyId,
      deletedAt: null,
      ...(status ? { status } : {}),
      ...(propertyType ? { propertyType } : {}),
      ...(location ? { location: { contains: location, mode: "insensitive" } } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { refCode: { contains: search, mode: "insensitive" } },
              { phone: { contains: search, mode: "insensitive" } },
              { location: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.client.findMany({
        where,
        include: { assignedEngineer: { select: ENGINEER_SELECT } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.client.count({ where }),
    ]);

    return { data: rows.map(ClientsService.toDto), total, page, pageSize };
  }

  async getOne(companyId: string, id: string): Promise<ClientDto> {
    const client = await this.prisma.client.findFirst({
      where: { id, companyId, deletedAt: null },
      include: { assignedEngineer: { select: ENGINEER_SELECT } },
    });
    if (!client) throw new NotFoundException("Client not found");
    return ClientsService.toDto(client);
  }

  /** Sequential-ish human ref like "SF-1042", unique per company attempt. */
  private async nextRefCode(companyId: string): Promise<string> {
    const count = await this.prisma.client.count({ where: { companyId } });
    return `SF-${1000 + count + 1}`;
  }

  async create(
    companyId: string,
    userId: string,
    dto: CreateClientDto,
  ): Promise<ClientDto> {
    const refCode = await this.nextRefCode(companyId);
    const client = await this.prisma.client.create({
      data: {
        companyId,
        createdById: userId,
        name: dto.name,
        phone: dto.phone,
        location: dto.location,
        propertyType: dto.propertyType ?? "RESIDENTIAL",
        budget: dto.budget != null ? new Prisma.Decimal(dto.budget) : null,
        status: dto.status ?? "LEAD",
        notes: dto.notes,
        refCode,
        assignedEngineerId: dto.assignedEngineerId,
      },
      include: { assignedEngineer: { select: ENGINEER_SELECT } },
    });
    return ClientsService.toDto(client);
  }

  async update(
    companyId: string,
    id: string,
    dto: UpdateClientDto,
  ): Promise<ClientDto> {
    await this.getOne(companyId, id); // 404 if not in company / deleted
    const client = await this.prisma.client.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.location !== undefined ? { location: dto.location } : {}),
        ...(dto.propertyType !== undefined ? { propertyType: dto.propertyType } : {}),
        ...(dto.budget !== undefined
          ? { budget: dto.budget === null ? null : new Prisma.Decimal(dto.budget) }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...(dto.assignedEngineerId !== undefined
          ? { assignedEngineerId: dto.assignedEngineerId }
          : {}),
      },
      include: { assignedEngineer: { select: ENGINEER_SELECT } },
    });
    return ClientsService.toDto(client);
  }

  /** Soft-delete: keep history, hide from lists. */
  async softDelete(companyId: string, id: string): Promise<{ id: string }> {
    await this.getOne(companyId, id);
    await this.prisma.client.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { id };
  }
}
