import {
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { AiPlan, Client } from "@prisma/client";
import {
  type AiPlanDto,
  type AiPlanListItemDto,
  type Paginated,
  type PlanTier,
} from "@solarflow/shared";
import { PrismaService } from "../prisma/prisma.service";
import { AiProviderService } from "./providers/ai-provider";
import { aiPlansResponseSchema, type AiPlanTierResult } from "./ai-plan.schema";
import { mergeTuning, type AiPlanInput } from "./ai-plan.types";
import type { UpdateAiPlanDto } from "./dto/update-ai-plan.dto";
import type { ListAiPlansQueryDto } from "./dto/list-ai-plans-query.dto";

const TIER_LABEL: Record<PlanTier, string> = {
  ECONOMY: "Economy",
  BALANCED: "Balanced",
  PREMIUM: "Premium",
};

@Injectable()
export class AiPlansService {
  private readonly logger = new Logger(AiPlansService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly provider: AiProviderService,
  ) {}

  private static toDto(plan: AiPlan): AiPlanDto {
    return {
      id: plan.id,
      clientId: plan.clientId,
      siteSurveyId: plan.siteSurveyId,
      tier: plan.tier as PlanTier,
      isRecommended: plan.isRecommended,
      systemSizeKw: plan.systemSizeKw,
      panelCount: plan.panelCount,
      inverterSizeKw: plan.inverterSizeKw,
      batteryKwh: plan.batteryKwh,
      estTotalCost: plan.estTotalCost.toString(),
      estMonthlySavings: plan.estMonthlySavings.toString(),
      paybackYears: plan.paybackYears,
      installationNotes: plan.installationNotes,
      features: plan.features,
      warnings: plan.warnings,
      editedByUserId: plan.editedByUserId,
      createdAt: plan.createdAt.toISOString(),
      updatedAt: plan.updatedAt.toISOString(),
    };
  }

  /** Budget warnings recomputed from the AI's original warnings + the live cost. */
  private static computeWarnings(
    rawWarnings: string[],
    tier: PlanTier,
    estTotalCost: number,
    budget: Prisma.Decimal | null,
  ): string[] {
    const warnings = [...rawWarnings];
    if (budget && estTotalCost > budget.toNumber()) {
      const over = Math.round(estTotalCost - budget.toNumber());
      warnings.push(
        `${TIER_LABEL[tier]} plan exceeds the stated budget by $${over.toLocaleString("en-US")}`,
      );
    }
    return warnings;
  }

  /** Calls the provider, parsing+validating; one stricter retry, then a clean error. */
  private async requestPlans(input: AiPlanInput): Promise<AiPlanTierResult[]> {
    for (const strict of [false, true]) {
      const raw = await this.provider.generate(input, { strict });
      const parsed = aiPlansResponseSchema.safeParse(safeJson(raw));
      if (parsed.success) return parsed.data.plans;
      this.logger.warn(
        `AI plan ${strict ? "retry" : "first attempt"} failed validation: ${
          parsed.error.issues[0]?.message ?? "parse error"
        }`,
      );
    }
    // Never surface raw broken output to the client.
    throw new UnprocessableEntityException(
      "The AI returned an invalid plan. Please try generating again.",
    );
  }

  async generate(
    companyId: string,
    userId: string,
    clientId: string,
    siteSurveyId: string,
  ): Promise<AiPlanDto[]> {
    const client = await this.prisma.client.findFirst({
      where: { id: clientId, companyId, deletedAt: null },
    });
    if (!client) throw new NotFoundException("Client not found");

    const survey = await this.prisma.siteSurvey.findFirst({
      where: { id: siteSurveyId, clientId, client: { companyId } },
    });
    if (!survey) throw new NotFoundException("Site survey not found for this client");

    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    const tuning = mergeTuning(company?.aiSettings);

    const input: AiPlanInput = {
      propertyType: client.propertyType,
      budgetUsd: client.budget ? client.budget.toNumber() : null,
      monthlyBillUsd: survey.monthlyBill ? survey.monthlyBill.toNumber() : null,
      dailyUsageKwh: survey.dailyUsageKwh,
      roofAreaM2: survey.roofAreaM2,
      irradiance: survey.irradiance,
      backupHours: survey.backupHours,
      generatorHoursPerDay: survey.generatorHoursPerDay,
      gridAvailabilityHours: survey.gridAvailabilityHours,
      appliances: survey.appliances,
      batteryBackupPref: survey.batteryBackupPref,
      inverterPref: survey.inverterPref,
      tuning,
    };

    const tiers = await this.requestPlans(input);

    // Regeneration replaces any prior set for this client+survey.
    const created = await this.prisma.$transaction(async (tx) => {
      await tx.aiPlan.deleteMany({ where: { clientId, siteSurveyId } });

      const rows = await Promise.all(
        tiers.map((tierResult) => {
          const tier = tierResult.tier as PlanTier;
          const warnings = AiPlansService.computeWarnings(
            tierResult.warnings,
            tier,
            tierResult.estTotalCost,
            client.budget,
          );
          return tx.aiPlan.create({
            data: {
              clientId,
              siteSurveyId,
              tier,
              isRecommended: tier === "BALANCED",
              systemSizeKw: tierResult.systemSizeKw,
              panelCount: tierResult.panelCount,
              inverterSizeKw: tierResult.inverterSizeKw,
              batteryKwh: tierResult.batteryKwh,
              estTotalCost: new Prisma.Decimal(tierResult.estTotalCost),
              estMonthlySavings: new Prisma.Decimal(tierResult.estMonthlySavings),
              paybackYears: tierResult.paybackYears,
              installationNotes: tierResult.installationNotes,
              features: tierResult.features,
              warnings,
              // The AI's untouched original, kept separate from editable fields.
              rawAiResponse: tierResult as unknown as Prisma.InputJsonValue,
              createdById: userId,
            },
          });
        }),
      );

      await tx.client.update({ where: { id: clientId }, data: { status: "PLAN_GENERATED" } });
      return rows;
    });

    return this.sortByTier(created).map(AiPlansService.toDto);
  }

  async listByClient(companyId: string, clientId: string): Promise<AiPlanDto[]> {
    const client = await this.prisma.client.findFirst({
      where: { id: clientId, companyId, deletedAt: null },
      select: { id: true },
    });
    if (!client) throw new NotFoundException("Client not found");

    const plans = await this.prisma.aiPlan.findMany({ where: { clientId } });
    return this.sortByTier(plans).map(AiPlansService.toDto);
  }

  /** Company-scoped, paginated, searchable list of plans across all clients. */
  async list(
    companyId: string,
    query: ListAiPlansQueryDto,
  ): Promise<Paginated<AiPlanListItemDto>> {
    const { page, pageSize, search, tier } = query;

    const where: Prisma.AiPlanWhereInput = {
      client: {
        companyId,
        deletedAt: null,
        ...(search ? { name: { contains: search, mode: "insensitive" } } : {}),
      },
      ...(tier ? { tier } : {}),
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.aiPlan.findMany({
        where,
        include: { client: { select: { id: true, name: true } } },
        orderBy: [{ clientId: "asc" }, { createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.aiPlan.count({ where }),
    ]);

    return {
      data: rows.map((p) => ({
        ...AiPlansService.toDto(p),
        client: { id: p.client.id, name: p.client.name },
      })),
      total,
      page,
      pageSize,
    };
  }

  async update(
    companyId: string,
    userId: string,
    planId: string,
    dto: UpdateAiPlanDto,
  ): Promise<AiPlanDto> {
    const plan = await this.prisma.aiPlan.findFirst({
      where: { id: planId, client: { companyId, deletedAt: null } },
      include: { client: true },
    });
    if (!plan) throw new NotFoundException("AI plan not found");

    const newCost = dto.estTotalCost ?? plan.estTotalCost.toNumber();
    const rawWarnings = extractRawWarnings(plan.rawAiResponse);
    const warnings = AiPlansService.computeWarnings(
      rawWarnings,
      plan.tier as PlanTier,
      newCost,
      (plan.client as Client).budget,
    );

    const updated = await this.prisma.aiPlan.update({
      where: { id: planId },
      data: {
        ...(dto.systemSizeKw !== undefined ? { systemSizeKw: dto.systemSizeKw } : {}),
        ...(dto.panelCount !== undefined ? { panelCount: dto.panelCount } : {}),
        ...(dto.inverterSizeKw !== undefined ? { inverterSizeKw: dto.inverterSizeKw } : {}),
        ...(dto.batteryKwh !== undefined ? { batteryKwh: dto.batteryKwh } : {}),
        ...(dto.estTotalCost !== undefined
          ? { estTotalCost: new Prisma.Decimal(dto.estTotalCost) }
          : {}),
        ...(dto.estMonthlySavings !== undefined
          ? { estMonthlySavings: new Prisma.Decimal(dto.estMonthlySavings) }
          : {}),
        ...(dto.paybackYears !== undefined ? { paybackYears: dto.paybackYears } : {}),
        ...(dto.installationNotes !== undefined
          ? { installationNotes: dto.installationNotes }
          : {}),
        ...(dto.features !== undefined ? { features: dto.features } : {}),
        warnings,
        editedByUserId: userId,
      },
    });
    return AiPlansService.toDto(updated);
  }

  private sortByTier(plans: AiPlan[]): AiPlan[] {
    const order: Record<string, number> = { ECONOMY: 0, BALANCED: 1, PREMIUM: 2 };
    return [...plans].sort((a, b) => (order[a.tier] ?? 9) - (order[b.tier] ?? 9));
  }
}

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function extractRawWarnings(raw: unknown): string[] {
  if (raw && typeof raw === "object" && "warnings" in raw) {
    const w = (raw as { warnings: unknown }).warnings;
    if (Array.isArray(w)) return w.filter((x): x is string => typeof x === "string");
  }
  return [];
}
