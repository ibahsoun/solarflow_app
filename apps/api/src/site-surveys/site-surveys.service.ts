import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { SiteSurvey } from "@prisma/client";
import {
  MAX_ROOF_IMAGES,
  type Paginated,
  type SiteSurveyDto,
  type SiteSurveyListItemDto,
  type SurveyImageKind,
  type SurveyStatus,
} from "@solarflow/shared";
import { PrismaService } from "../prisma/prisma.service";
import { StorageService } from "../storage/storage.service";
import type { UpsertSurveyDto } from "./dto/upsert-survey.dto";
import type { ListSiteSurveysQueryDto } from "./dto/list-site-surveys-query.dto";

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic"]);

@Injectable()
export class SiteSurveysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  private static toDto(s: SiteSurvey): SiteSurveyDto {
    return {
      id: s.id,
      clientId: s.clientId,
      monthlyBill: s.monthlyBill ? s.monthlyBill.toString() : null,
      dailyUsageKwh: s.dailyUsageKwh,
      roofAreaM2: s.roofAreaM2,
      backupHours: s.backupHours,
      generatorHoursPerDay: s.generatorHoursPerDay,
      gridAvailabilityHours: s.gridAvailabilityHours,
      appliances: s.appliances,
      batteryBackupPref: s.batteryBackupPref,
      inverterPref: s.inverterPref,
      irradiance: s.irradiance,
      azimuth: s.azimuth,
      roofImageKeys: s.roofImageKeys,
      panelImageKeys: s.panelImageKeys,
      status: s.status as SurveyStatus,
      autosaveDraft: s.autosaveDraft,
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
    };
  }

  /** Throws unless the client exists and belongs to the company. */
  private async assertClientInCompany(companyId: string, clientId: string): Promise<void> {
    const client = await this.prisma.client.findFirst({
      where: { id: clientId, companyId, deletedAt: null },
      select: { id: true },
    });
    if (!client) throw new NotFoundException("Client not found");
  }

  /** Loads a survey scoped to the company (via its client), or throws 404. */
  private async getScoped(companyId: string, surveyId: string): Promise<SiteSurvey> {
    const survey = await this.prisma.siteSurvey.findFirst({
      where: { id: surveyId, client: { companyId, deletedAt: null } },
    });
    if (!survey) throw new NotFoundException("Site survey not found");
    return survey;
  }

  async findByClient(companyId: string, clientId: string): Promise<SiteSurveyDto | null> {
    await this.assertClientInCompany(companyId, clientId);
    const survey = await this.prisma.siteSurvey.findUnique({ where: { clientId } });
    return survey ? SiteSurveysService.toDto(survey) : null;
  }

  /** Company-scoped, paginated, searchable list of surveys across all clients. */
  async list(
    companyId: string,
    query: ListSiteSurveysQueryDto,
  ): Promise<Paginated<SiteSurveyListItemDto>> {
    const { page, pageSize, search, status } = query;

    const where: Prisma.SiteSurveyWhereInput = {
      client: {
        companyId,
        deletedAt: null,
        ...(search ? { name: { contains: search, mode: "insensitive" } } : {}),
      },
      ...(status ? { status } : {}),
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.siteSurvey.findMany({
        where,
        include: { client: { select: { id: true, name: true } } },
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.siteSurvey.count({ where }),
    ]);

    return {
      data: rows.map((s) => ({
        ...SiteSurveysService.toDto(s),
        client: { id: s.client.id, name: s.client.name },
      })),
      total,
      page,
      pageSize,
    };
  }

  async upsert(
    companyId: string,
    userId: string,
    dto: UpsertSurveyDto,
  ): Promise<SiteSurveyDto> {
    await this.assertClientInCompany(companyId, dto.clientId);

    const data = {
      monthlyBill: dto.monthlyBill != null ? new Prisma.Decimal(dto.monthlyBill) : null,
      dailyUsageKwh: dto.dailyUsageKwh ?? null,
      roofAreaM2: dto.roofAreaM2 ?? null,
      backupHours: dto.backupHours ?? null,
      generatorHoursPerDay: dto.generatorHoursPerDay ?? null,
      gridAvailabilityHours: dto.gridAvailabilityHours ?? null,
      appliances: dto.appliances ?? [],
      batteryBackupPref: dto.batteryBackupPref ?? null,
      inverterPref: dto.inverterPref ?? null,
      irradiance: dto.irradiance ?? null,
      azimuth: dto.azimuth ?? null,
      status: dto.status ?? "DRAFT",
    };

    const survey = await this.prisma.siteSurvey.upsert({
      where: { clientId: dto.clientId },
      create: { clientId: dto.clientId, createdById: userId, ...data },
      update: data,
    });
    return SiteSurveysService.toDto(survey);
  }

  async saveDraft(
    companyId: string,
    surveyId: string,
    draft: Record<string, unknown>,
  ): Promise<SiteSurveyDto> {
    await this.getScoped(companyId, surveyId);
    const survey = await this.prisma.siteSurvey.update({
      where: { id: surveyId },
      data: { autosaveDraft: draft as Prisma.InputJsonValue },
    });
    return SiteSurveysService.toDto(survey);
  }

  async addImages(
    companyId: string,
    surveyId: string,
    kind: SurveyImageKind,
    files: Express.Multer.File[],
  ): Promise<SiteSurveyDto> {
    if (!files || files.length === 0) {
      throw new BadRequestException("No files provided");
    }
    for (const f of files) {
      if (!ALLOWED_IMAGE_TYPES.has(f.mimetype)) {
        throw new BadRequestException(`Unsupported file type: ${f.mimetype}`);
      }
    }

    const survey = await this.getScoped(companyId, surveyId);
    const existing = kind === "roof" ? survey.roofImageKeys : survey.panelImageKeys;

    if (kind === "roof" && existing.length + files.length > MAX_ROOF_IMAGES) {
      throw new BadRequestException(`At most ${MAX_ROOF_IMAGES} roof images are allowed`);
    }

    const uploaded = await Promise.all(
      files.map((f) =>
        this.storage.upload({
          buffer: f.buffer,
          mimeType: f.mimetype,
          keyPrefix: `site-surveys/${surveyId}/${kind}`,
          filename: f.originalname,
        }),
      ),
    );
    const newKeys = uploaded.map((u) => u.key);

    const updated = await this.prisma.siteSurvey.update({
      where: { id: surveyId },
      data:
        kind === "roof"
          ? { roofImageKeys: { push: newKeys } }
          : { panelImageKeys: { push: newKeys } },
    });
    return SiteSurveysService.toDto(updated);
  }
}
