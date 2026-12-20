import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { AiTuningSettings, CompanyDto } from "@solarflow/shared";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../auth/auth.types";
import { CompanyService } from "./company.service";
import { UpdateCompanyDto } from "./dto/update-company.dto";
import { UpdateAiTuningDto } from "./dto/update-ai-tuning.dto";

@Controller("company")
@UseGuards(JwtAuthGuard, RolesGuard)
export class CompanyController {
  constructor(private readonly company: CompanyService) {}

  // Read: all roles (the LBP rate powers dual-currency display everywhere).
  @Get()
  get(@CurrentUser() user: AuthenticatedUser): Promise<CompanyDto> {
    return this.company.get(user.companyId);
  }

  // Settings writes are Admin-only (§8).
  @Patch()
  @Roles("ADMIN")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateCompanyDto,
  ): Promise<CompanyDto> {
    return this.company.updateProfile(user.companyId, dto);
  }

  @Post("logo")
  @Roles("ADMIN")
  @UseInterceptors(FileInterceptor("file"))
  uploadLogo(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<CompanyDto> {
    return this.company.setLogo(user.companyId, file);
  }

  @Get("ai-tuning")
  @Roles("ADMIN")
  getAiTuning(@CurrentUser() user: AuthenticatedUser): Promise<AiTuningSettings> {
    return this.company.getAiTuning(user.companyId);
  }

  @Patch("ai-tuning")
  @Roles("ADMIN")
  updateAiTuning(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateAiTuningDto,
  ): Promise<AiTuningSettings> {
    return this.company.updateAiTuning(user.companyId, dto);
  }
}
