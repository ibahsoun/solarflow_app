import {
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { AiPlan, Client, Quotation, QuotationLineItem } from "@prisma/client";
import {
  type Paginated,
  type PlanTier,
  type PropertyType,
  type QuotationDto,
  type QuotationStatus,
  type SendChannel,
  type SendQuotationResponse,
  type InventoryCategory,
} from "@solarflow/shared";
import { PrismaService } from "../prisma/prisma.service";
import { StorageService } from "../storage/storage.service";
import { computeTotals, lineTotal, round2 } from "./pricing";
import { PdfService } from "./pdf/pdf.service";
import { buildQuotationHtml } from "./pdf/quotation-template";
import type { UpdateQuotationDto } from "./dto/update-quotation.dto";
import type { CreateLineItemDto, UpdateLineItemDto } from "./dto/line-item.dto";
import type { ListQuotationsQueryDto } from "./dto/list-quotations-query.dto";

type FullQuotation = Quotation & {
  lineItems: QuotationLineItem[];
  client: Client;
  aiPlan: AiPlan | null;
};

/** A resolved inventory item used to price one quotation line. */
type InventoryMatch = { name: string; brand: string | null; unitPrice: number; capacity: number | null };

const usd = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(v);

const INCLUDE = { lineItems: { orderBy: { id: "asc" } }, client: true, aiPlan: true } as const;

@Injectable()
export class QuotationsService {
  private readonly logger = new Logger(QuotationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly pdf: PdfService,
  ) {}

  private static toDto(q: FullQuotation): QuotationDto {
    return {
      id: q.id,
      number: q.number,
      clientId: q.clientId,
      aiPlanId: q.aiPlanId,
      status: q.status as QuotationStatus,
      validUntil: q.validUntil ? q.validUntil.toISOString() : null,
      lineItems: q.lineItems.map((li) => ({
        id: li.id,
        description: li.description,
        category: (li.category as InventoryCategory | null) ?? null,
        qty: li.qty,
        unitPrice: li.unitPrice.toString(),
        total: li.total.toString(),
      })),
      subtotal: q.subtotal.toString(),
      discount: q.discount.toString(),
      vatPercent: q.vatPercent.toString(),
      vatAmount: q.vatAmount.toString(),
      total: q.total.toString(),
      crmNotes: q.crmNotes,
      pdfStorageKey: q.pdfStorageKey,
      sentChannels: q.sentChannels,
      createdAt: q.createdAt.toISOString(),
      updatedAt: q.updatedAt.toISOString(),
      client: {
        id: q.client.id,
        name: q.client.name,
        phone: q.client.phone,
        location: q.client.location,
        propertyType: q.client.propertyType as PropertyType,
      },
      plan: q.aiPlan
        ? {
            tier: q.aiPlan.tier as PlanTier,
            systemSizeKw: q.aiPlan.systemSizeKw,
            panelCount: q.aiPlan.panelCount,
            inverterSizeKw: q.aiPlan.inverterSizeKw,
            batteryKwh: q.aiPlan.batteryKwh,
          }
        : null,
    };
  }

  private async getScopedRaw(companyId: string, id: string): Promise<FullQuotation> {
    const q = await this.prisma.quotation.findFirst({
      where: { id, client: { companyId, deletedAt: null } },
      include: INCLUDE,
    });
    if (!q) throw new NotFoundException("Quotation not found");
    return q;
  }

  /** Recompute subtotal → (−discount) → +VAT → total from current line items. */
  private async recompute(id: string): Promise<FullQuotation> {
    const q = await this.prisma.quotation.findUniqueOrThrow({
      where: { id },
      include: { lineItems: true },
    });
    const { subtotal, vatAmount, total } = computeTotals(
      q.lineItems.map((li) => ({ qty: li.qty, unitPrice: li.unitPrice.toNumber() })),
      q.discount.toNumber(),
      q.vatPercent.toNumber(),
    );

    await this.prisma.quotation.update({
      where: { id },
      data: {
        subtotal: new Prisma.Decimal(subtotal),
        vatAmount: new Prisma.Decimal(vatAmount),
        total: new Prisma.Decimal(total),
      },
    });
    return this.prisma.quotation.findUniqueOrThrow({ where: { id }, include: INCLUDE });
  }

  private async nextNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const count = await this.prisma.quotation.count();
    return `Q-${year}-${String(count + 1).padStart(4, "0")}`;
  }

  /**
   * Itemize a plan into editable line items. Each category is priced from a real
   * inventory item when one exists (selling price, falling back to cost price)
   * and otherwise from a heuristic split of the plan's estimated total cost — so
   * quotations still work for companies with an empty inventory.
   */
  private static lineItemsFromPlan(
    plan: AiPlan,
    inventory: Map<InventoryCategory, InventoryMatch>,
  ): Array<{
    description: string;
    category: InventoryCategory | null;
    qty: number;
    unitPrice: number;
  }> {
    const cost = plan.estTotalCost.toNumber();
    const panels = Math.max(1, plan.panelCount);

    // Hardware recipe. `demand` is the requirement expressed in the matched item's
    // capacity unit (INVERTER=kW, BATTERY=kWh, STRUCTURE/CABLE=panels); when the
    // item has a capacity, quantity = ceil(demand / capacity). `fixedQty` is used
    // when capacity is unknown (or for PANEL, which is always panelCount).
    // BATTERY is omitted when the plan includes no storage (e.g. Economy tier).
    const recipe: Array<{
      category: InventoryCategory;
      demand: number | null;
      fixedQty: number;
      fallbackPrice: number;
      fallbackDesc: string;
    }> = [
      { category: "PANEL", demand: null, fixedQty: panels, fallbackPrice: round2((cost * 0.45) / panels), fallbackDesc: `Solar panels (${panels} units)` },
      { category: "INVERTER", demand: plan.inverterSizeKw, fixedQty: 1, fallbackPrice: round2(cost * 0.18), fallbackDesc: `Hybrid inverter ${plan.inverterSizeKw} kW` },
      ...(plan.batteryKwh > 0
        ? [{ category: "BATTERY" as const, demand: plan.batteryKwh, fixedQty: 1, fallbackPrice: round2(cost * 0.22), fallbackDesc: `Battery storage ${plan.batteryKwh} kWh` }]
        : []),
      { category: "STRUCTURE", demand: panels, fixedQty: 1, fallbackPrice: round2(cost * 0.06), fallbackDesc: "Mounting structure" },
      { category: "CABLE", demand: panels, fixedQty: 1, fallbackPrice: round2(cost * 0.04), fallbackDesc: "Cables & protection" },
    ];

    const hardware = recipe.map((r) => {
      const match = inventory.get(r.category);
      if (match) {
        // Size the quantity to the plan when the item declares a capacity.
        const qty =
          r.demand != null && match.capacity && match.capacity > 0
            ? Math.max(1, Math.ceil(r.demand / match.capacity))
            : r.fixedQty;
        // Prepend brand only when the item name doesn't already include it.
        const name =
          match.brand && !match.name.toLowerCase().includes(match.brand.toLowerCase())
            ? `${match.brand} ${match.name}`
            : match.name;
        return { category: r.category as InventoryCategory | null, qty, unitPrice: match.unitPrice, description: name };
      }
      return { category: r.category as InventoryCategory | null, qty: r.fixedQty, unitPrice: r.fallbackPrice, description: r.fallbackDesc };
    });

    // Installation & labor is a service, not an inventory item — always added as a
    // separate uncategorized line, priced as a share of the plan's estimate.
    hardware.push({ category: null, qty: 1, unitPrice: round2(cost * 0.05), description: "Installation & labor" });

    return hardware;
  }

  /**
   * Best inventory item per category for a company: prefer in-stock, then the
   * cheapest. Priced at selling price, falling back to cost price.
   */
  private async inventoryByCategory(companyId: string): Promise<Map<InventoryCategory, InventoryMatch>> {
    const items = await this.prisma.inventoryItem.findMany({
      where: { companyId, deletedAt: null },
      orderBy: [{ stockQty: "desc" }, { sellingPrice: "asc" }, { costPrice: "asc" }],
    });
    const byCategory = new Map<InventoryCategory, InventoryMatch>();
    for (const it of items) {
      const category = it.category as InventoryCategory;
      if (byCategory.has(category)) continue; // first row per category wins (best by ordering)
      const price = (it.sellingPrice ?? it.costPrice).toNumber();
      byCategory.set(category, {
        name: it.name,
        brand: it.brand,
        unitPrice: round2(price),
        capacity: it.capacity ? it.capacity.toNumber() : null,
      });
    }
    return byCategory;
  }

  async fromPlan(companyId: string, userId: string, aiPlanId: string): Promise<QuotationDto> {
    const plan = await this.prisma.aiPlan.findFirst({
      where: { id: aiPlanId, client: { companyId, deletedAt: null } },
    });
    if (!plan) throw new NotFoundException("AI plan not found");

    // One quotation per plan — return the existing one if already converted.
    const existing = await this.prisma.quotation.findUnique({ where: { aiPlanId } });
    if (existing) return QuotationsService.toDto(await this.getScopedRaw(companyId, existing.id));

    const number = await this.nextNumber();
    const validUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const inventory = await this.inventoryByCategory(companyId);
    const items = QuotationsService.lineItemsFromPlan(plan, inventory);

    const created = await this.prisma.quotation.create({
      data: {
        clientId: plan.clientId,
        aiPlanId: plan.id,
        number,
        status: "DRAFT",
        validUntil,
        discount: new Prisma.Decimal(0),
        vatPercent: new Prisma.Decimal(11), // Lebanon VAT
        createdById: userId,
        lineItems: {
          create: items.map((li) => ({
            description: li.description,
            category: li.category,
            qty: li.qty,
            unitPrice: new Prisma.Decimal(li.unitPrice),
            total: new Prisma.Decimal(lineTotal(li.qty, li.unitPrice)),
          })),
        },
      },
    });

    await this.prisma.client.update({
      where: { id: plan.clientId },
      data: { status: "QUOTED" },
    });

    return QuotationsService.toDto(await this.recompute(created.id));
  }

  async getOne(companyId: string, id: string): Promise<QuotationDto> {
    return QuotationsService.toDto(await this.getScopedRaw(companyId, id));
  }

  async listByClient(companyId: string, clientId: string): Promise<QuotationDto[]> {
    const rows = await this.prisma.quotation.findMany({
      where: { clientId, client: { companyId, deletedAt: null } },
      include: INCLUDE,
      orderBy: { createdAt: "desc" },
    });
    return rows.map(QuotationsService.toDto);
  }

  /** Company-scoped, paginated, searchable list across all clients. */
  async list(
    companyId: string,
    query: ListQuotationsQueryDto,
  ): Promise<Paginated<QuotationDto>> {
    const { page, pageSize, search, status, clientId } = query;

    const where: Prisma.QuotationWhereInput = {
      client: { companyId, deletedAt: null },
      ...(clientId ? { clientId } : {}),
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { number: { contains: search, mode: "insensitive" } },
              { client: { name: { contains: search, mode: "insensitive" } } },
            ],
          }
        : {}),
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.quotation.findMany({
        where,
        include: INCLUDE,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.quotation.count({ where }),
    ]);

    return { data: rows.map(QuotationsService.toDto), total, page, pageSize };
  }

  async update(companyId: string, id: string, dto: UpdateQuotationDto): Promise<QuotationDto> {
    await this.getScopedRaw(companyId, id);
    await this.prisma.quotation.update({
      where: { id },
      data: {
        ...(dto.validUntil !== undefined ? { validUntil: dto.validUntil } : {}),
        ...(dto.discount !== undefined ? { discount: new Prisma.Decimal(dto.discount) } : {}),
        ...(dto.vatPercent !== undefined ? { vatPercent: new Prisma.Decimal(dto.vatPercent) } : {}),
        ...(dto.crmNotes !== undefined ? { crmNotes: dto.crmNotes } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });
    return QuotationsService.toDto(await this.recompute(id));
  }

  async addLineItem(companyId: string, id: string, dto: CreateLineItemDto): Promise<QuotationDto> {
    await this.getScopedRaw(companyId, id);
    await this.prisma.quotationLineItem.create({
      data: {
        quotationId: id,
        description: dto.description,
        category: dto.category ?? null,
        qty: dto.qty,
        unitPrice: new Prisma.Decimal(dto.unitPrice),
        total: new Prisma.Decimal(lineTotal(dto.qty, dto.unitPrice)),
      },
    });
    return QuotationsService.toDto(await this.recompute(id));
  }

  async updateLineItem(
    companyId: string,
    id: string,
    itemId: string,
    dto: UpdateLineItemDto,
  ): Promise<QuotationDto> {
    await this.getScopedRaw(companyId, id);
    const item = await this.prisma.quotationLineItem.findFirst({
      where: { id: itemId, quotationId: id },
    });
    if (!item) throw new NotFoundException("Line item not found");

    const qty = dto.qty ?? item.qty;
    const unitPrice = dto.unitPrice ?? item.unitPrice.toNumber();
    await this.prisma.quotationLineItem.update({
      where: { id: itemId },
      data: {
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        qty,
        unitPrice: new Prisma.Decimal(unitPrice),
        total: new Prisma.Decimal(lineTotal(qty, unitPrice)),
      },
    });
    return QuotationsService.toDto(await this.recompute(id));
  }

  async removeLineItem(companyId: string, id: string, itemId: string): Promise<QuotationDto> {
    await this.getScopedRaw(companyId, id);
    const item = await this.prisma.quotationLineItem.findFirst({
      where: { id: itemId, quotationId: id },
      select: { id: true },
    });
    if (!item) throw new NotFoundException("Line item not found");
    await this.prisma.quotationLineItem.delete({ where: { id: itemId } });
    return QuotationsService.toDto(await this.recompute(id));
  }

  async generatePdf(companyId: string, id: string): Promise<{ url: string; key: string }> {
    const q = await this.getScopedRaw(companyId, id);
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId } });

    const html = buildQuotationHtml({
      company,
      client: q.client,
      quotation: q,
      lineItems: q.lineItems,
      plan: q.aiPlan,
    });
    const buffer = await this.pdf.renderPdf(html);
    const { key } = await this.storage.upload({
      buffer,
      mimeType: "application/pdf",
      keyPrefix: `quotations/${id}`,
      filename: `${q.number}.pdf`,
    });
    await this.prisma.quotation.update({ where: { id }, data: { pdfStorageKey: key } });
    const url = await this.storage.createSignedUrl(key, 3600);
    return { url, key };
  }

  async send(
    companyId: string,
    id: string,
    channel: SendChannel,
  ): Promise<SendQuotationResponse> {
    const q = await this.getScopedRaw(companyId, id);
    const total = usd(q.total.toNumber());
    const message = `Hello ${q.client.name}, your SolarFlow proposal ${q.number} (total ${total}) is ready. Please review it at your convenience.`;

    let waLink: string | undefined;
    if (channel === "whatsapp") {
      const digits = (q.client.phone ?? "").replace(/\D/g, "");
      waLink = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
      // TODO: integrate WhatsApp Cloud API; for now we return the wa.me deep link.
      this.logger.log(`[WhatsApp stub] ${q.number} → ${q.client.phone ?? "(no phone)"}: ${message}`);
    } else {
      // TODO: integrate a real email provider.
      this.logger.log(`[Email stub] ${q.number} → ${q.client.name}: ${message}`);
    }

    const sentChannels = Array.from(new Set([...q.sentChannels, channel]));
    await this.prisma.quotation.update({
      where: { id },
      data: { sentChannels, ...(q.status === "DRAFT" ? { status: "SENT" } : {}) },
    });

    return { channel, waLink, sentChannels };
  }
}
