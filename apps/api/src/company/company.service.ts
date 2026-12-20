import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { Company } from "@prisma/client";
import type { AiTuningSettings, CompanyDto, Currency } from "@solarflow/shared";
import { PrismaService } from "../prisma/prisma.service";
import { StorageService } from "../storage/storage.service";
import { mergeTuning } from "../ai-plans/ai-plan.types";
import type { UpdateCompanyDto } from "./dto/update-company.dto";
import type { UpdateAiTuningDto } from "./dto/update-ai-tuning.dto";

@Injectable()
export class CompanyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  static toDto(company: Company): CompanyDto {
    return {
      id: company.id,
      name: company.name,
      logoKey: company.logoKey,
      vatNumber: company.vatNumber,
      email: company.email,
      phone: company.phone,
      hqAddress: company.hqAddress,
      primaryCurrency: company.primaryCurrency as Currency,
      usdToLbpRate: company.usdToLbpRate.toString(),
    };
  }

  async get(companyId: string): Promise<CompanyDto> {
    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new NotFoundException("Company not found");
    return CompanyService.toDto(company);
  }

  async updateProfile(companyId: string, dto: UpdateCompanyDto): Promise<CompanyDto> {
    const company = await this.prisma.company.update({
      where: { id: companyId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.vatNumber !== undefined ? { vatNumber: dto.vatNumber } : {}),
        ...(dto.email !== undefined ? { email: dto.email } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.hqAddress !== undefined ? { hqAddress: dto.hqAddress } : {}),
        ...(dto.primaryCurrency !== undefined ? { primaryCurrency: dto.primaryCurrency } : {}),
        ...(dto.usdToLbpRate !== undefined
          ? { usdToLbpRate: new Prisma.Decimal(dto.usdToLbpRate) }
          : {}),
      },
    });
    return CompanyService.toDto(company);
  }

  async setLogo(companyId: string, file: Express.Multer.File): Promise<CompanyDto> {
    const { key } = await this.storage.upload({
      buffer: file.buffer,
      mimeType: file.mimetype,
      keyPrefix: `company/${companyId}/logo`,
      filename: file.originalname,
    });
    const company = await this.prisma.company.update({
      where: { id: companyId },
      data: { logoKey: key },
    });
    return CompanyService.toDto(company);
  }

  /** Effective AI tuning (stored settings merged over defaults). */
  async getAiTuning(companyId: string): Promise<AiTuningSettings> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { aiSettings: true },
    });
    if (!company) throw new NotFoundException("Company not found");
    return mergeTuning(company.aiSettings);
  }

  /** Deep-merge the incoming partial over stored settings, persist, return effective. */
  async updateAiTuning(companyId: string, dto: UpdateAiTuningDto): Promise<AiTuningSettings> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { aiSettings: true },
    });
    if (!company) throw new NotFoundException("Company not found");

    const existing = (company.aiSettings ?? {}) as Partial<AiTuningSettings>;
    const next: Record<string, unknown> = {
      ...existing,
      ...(dto.efficiencyThreshold !== undefined ? { efficiencyThreshold: dto.efficiencyThreshold } : {}),
      ...(dto.irradianceAdj !== undefined ? { irradianceAdj: dto.irradianceAdj } : {}),
      ...(dto.panelWatt !== undefined ? { panelWatt: dto.panelWatt } : {}),
      ...(dto.tariffUsdPerKwh !== undefined ? { tariffUsdPerKwh: dto.tariffUsdPerKwh } : {}),
      ...(dto.margins ? { margins: { ...existing.margins, ...dto.margins } } : {}),
      ...(dto.costs ? { costs: { ...existing.costs, ...dto.costs } } : {}),
    };

    await this.prisma.company.update({
      where: { id: companyId },
      data: { aiSettings: next as Prisma.InputJsonValue },
    });
    return mergeTuning(next);
  }
}
