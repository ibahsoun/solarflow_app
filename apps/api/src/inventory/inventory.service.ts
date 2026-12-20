import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { InventoryItem, Supplier } from "@prisma/client";
import type {
  InventoryCategory,
  InventoryItemDto,
  InventoryStatsDto,
  Paginated,
} from "@solarflow/shared";
import { PrismaService } from "../prisma/prisma.service";
import { StorageService } from "../storage/storage.service";
import type {
  CreateInventoryItemDto,
  ListInventoryQueryDto,
  UpdateInventoryItemDto,
} from "./dto/inventory.dto";

type ItemWithSupplier = InventoryItem & { supplier: Pick<Supplier, "id" | "name"> | null };

const SUPPLIER_SELECT = { supplier: { select: { id: true, name: true } } } as const;

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /** Mint a signed URL for an item photo, degrading to null if storage is unavailable. */
  private async imageUrl(imageKey: string | null): Promise<string | null> {
    if (!imageKey) return null;
    try {
      return await this.storage.createSignedUrl(imageKey);
    } catch {
      return null;
    }
  }

  private async toDto(item: ItemWithSupplier): Promise<InventoryItemDto> {
    return {
      id: item.id,
      name: item.name,
      sku: item.sku,
      category: item.category as InventoryCategory,
      brand: item.brand,
      stockQty: item.stockQty,
      minStock: item.minStock,
      isLowStock: item.stockQty < item.minStock,
      costPrice: item.costPrice.toString(),
      sellingPrice: item.sellingPrice ? item.sellingPrice.toString() : null,
      capacity: item.capacity ? item.capacity.toString() : null,
      warehouseZone: item.warehouseZone,
      imageKey: item.imageKey,
      imageUrl: await this.imageUrl(item.imageKey),
      supplierId: item.supplierId,
      supplier: item.supplier ? { id: item.supplier.id, name: item.supplier.name } : null,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    };
  }

  async list(companyId: string, query: ListInventoryQueryDto): Promise<Paginated<InventoryItemDto>> {
    const { page, pageSize, search, category } = query;
    const where: Prisma.InventoryItemWhereInput = {
      companyId,
      deletedAt: null,
      ...(category ? { category } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { sku: { contains: search, mode: "insensitive" } },
              { brand: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.inventoryItem.findMany({
        where,
        include: { supplier: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.inventoryItem.count({ where }),
    ]);
    const data = await Promise.all(rows.map((row) => this.toDto(row)));
    return { data, total, page, pageSize };
  }

  async getOne(companyId: string, id: string): Promise<InventoryItemDto> {
    const item = await this.prisma.inventoryItem.findFirst({
      where: { id, companyId, deletedAt: null },
      include: { supplier: { select: { id: true, name: true } } },
    });
    if (!item) throw new NotFoundException("Inventory item not found");
    return this.toDto(item);
  }

  private async assertSupplier(companyId: string, supplierId?: string): Promise<void> {
    if (!supplierId) return;
    const supplier = await this.prisma.supplier.findFirst({
      where: { id: supplierId, companyId },
      select: { id: true },
    });
    if (!supplier) throw new NotFoundException("Supplier not found in this company");
  }

  async create(companyId: string, userId: string, dto: CreateInventoryItemDto): Promise<InventoryItemDto> {
    await this.assertSupplier(companyId, dto.supplierId);
    try {
      const item = await this.prisma.inventoryItem.create({
        data: {
          companyId,
          createdById: userId,
          name: dto.name,
          sku: dto.sku,
          category: dto.category,
          brand: dto.brand,
          stockQty: dto.stockQty ?? 0,
          minStock: dto.minStock ?? 0,
          costPrice: new Prisma.Decimal(dto.costPrice),
          sellingPrice: dto.sellingPrice != null ? new Prisma.Decimal(dto.sellingPrice) : null,
          capacity: dto.capacity != null ? new Prisma.Decimal(dto.capacity) : null,
          warehouseZone: dto.warehouseZone,
          supplierId: dto.supplierId,
        },
        include: { supplier: { select: { id: true, name: true } } },
      });
      return this.toDto(item);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new ConflictException("An item with this SKU already exists");
      }
      throw e;
    }
  }

  async update(companyId: string, id: string, dto: UpdateInventoryItemDto): Promise<InventoryItemDto> {
    await this.getOne(companyId, id);
    await this.assertSupplier(companyId, dto.supplierId);
    try {
      const item = await this.prisma.inventoryItem.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.sku !== undefined ? { sku: dto.sku } : {}),
          ...(dto.category !== undefined ? { category: dto.category } : {}),
          ...(dto.brand !== undefined ? { brand: dto.brand } : {}),
          ...(dto.stockQty !== undefined ? { stockQty: dto.stockQty } : {}),
          ...(dto.minStock !== undefined ? { minStock: dto.minStock } : {}),
          ...(dto.costPrice !== undefined ? { costPrice: new Prisma.Decimal(dto.costPrice) } : {}),
          ...(dto.sellingPrice !== undefined
            ? { sellingPrice: dto.sellingPrice === null ? null : new Prisma.Decimal(dto.sellingPrice) }
            : {}),
          ...(dto.capacity !== undefined
            ? { capacity: dto.capacity === null ? null : new Prisma.Decimal(dto.capacity) }
            : {}),
          ...(dto.warehouseZone !== undefined ? { warehouseZone: dto.warehouseZone } : {}),
          ...(dto.supplierId !== undefined ? { supplierId: dto.supplierId } : {}),
        },
        include: { supplier: { select: { id: true, name: true } } },
      });
      return this.toDto(item);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new ConflictException("An item with this SKU already exists");
      }
      throw e;
    }
  }

  async softDelete(companyId: string, id: string): Promise<{ id: string }> {
    await this.getOne(companyId, id);
    await this.prisma.inventoryItem.update({ where: { id }, data: { deletedAt: new Date() } });
    return { id };
  }

  async setImage(companyId: string, id: string, file: Express.Multer.File): Promise<InventoryItemDto> {
    await this.getOne(companyId, id);
    const { key } = await this.storage.upload({
      buffer: file.buffer,
      mimeType: file.mimetype,
      keyPrefix: `inventory/${id}`,
      filename: file.originalname,
    });
    const item = await this.prisma.inventoryItem.update({
      where: { id },
      data: { imageKey: key },
      include: SUPPLIER_SELECT,
    });
    return this.toDto(item);
  }

  async stats(companyId: string): Promise<InventoryStatsDto> {
    const items = await this.prisma.inventoryItem.findMany({
      where: { companyId, deletedAt: null },
      select: { stockQty: true, minStock: true, costPrice: true },
    });

    let totalValue = 0;
    let lowStockAlerts = 0;
    let pendingShipments = 0;
    let used = 0;
    let capacity = 0;
    for (const i of items) {
      totalValue += i.stockQty * i.costPrice.toNumber();
      if (i.stockQty < i.minStock) lowStockAlerts += 1;
      if (i.stockQty === 0) pendingShipments += 1;
      used += i.stockQty;
      capacity += Math.max(i.minStock * 5, i.stockQty, 1);
    }
    const storageUtilizationPct = capacity > 0 ? Math.round((used / capacity) * 100) : 0;

    return {
      totalValue: totalValue.toFixed(2),
      lowStockAlerts,
      pendingShipments,
      storageUtilizationPct,
    };
  }
}
