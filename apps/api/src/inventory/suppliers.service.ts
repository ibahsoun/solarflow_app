import { Injectable, NotFoundException } from "@nestjs/common";
import type { Supplier } from "@prisma/client";
import type { SupplierDto } from "@solarflow/shared";
import { PrismaService } from "../prisma/prisma.service";
import type { CreateSupplierDto, UpdateSupplierDto } from "./dto/supplier.dto";

type SupplierWithCount = Supplier & { _count: { items: number } };

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  private static toDto(s: SupplierWithCount): SupplierDto {
    return {
      id: s.id,
      name: s.name,
      email: s.email,
      phone: s.phone,
      itemCount: s._count.items,
    };
  }

  list(companyId: string): Promise<SupplierDto[]> {
    return this.prisma.supplier
      .findMany({
        where: { companyId },
        include: { _count: { select: { items: true } } },
        orderBy: { name: "asc" },
      })
      .then((rows) => rows.map(SuppliersService.toDto));
  }

  async create(companyId: string, dto: CreateSupplierDto): Promise<SupplierDto> {
    const s = await this.prisma.supplier.create({
      data: { companyId, name: dto.name, email: dto.email, phone: dto.phone },
      include: { _count: { select: { items: true } } },
    });
    return SuppliersService.toDto(s);
  }

  private async assertScoped(companyId: string, id: string): Promise<void> {
    const s = await this.prisma.supplier.findFirst({ where: { id, companyId }, select: { id: true } });
    if (!s) throw new NotFoundException("Supplier not found");
  }

  async update(companyId: string, id: string, dto: UpdateSupplierDto): Promise<SupplierDto> {
    await this.assertScoped(companyId, id);
    const s = await this.prisma.supplier.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.email !== undefined ? { email: dto.email } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
      },
      include: { _count: { select: { items: true } } },
    });
    return SuppliersService.toDto(s);
  }

  async remove(companyId: string, id: string): Promise<{ id: string }> {
    await this.assertScoped(companyId, id);
    // Items' supplierId is set null by the optional relation on delete.
    await this.prisma.supplier.delete({ where: { id } });
    return { id };
  }
}
