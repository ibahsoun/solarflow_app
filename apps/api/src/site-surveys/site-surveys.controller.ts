import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import {
  MAX_ROOF_IMAGES,
  type Paginated,
  type SiteSurveyDto,
  type SiteSurveyListItemDto,
  type SurveyImageKind,
} from "@solarflow/shared";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../auth/auth.types";
import { SiteSurveysService } from "./site-surveys.service";
import { UpsertSurveyDto } from "./dto/upsert-survey.dto";
import { AutosaveDraftDto } from "./dto/autosave-draft.dto";
import { ListSiteSurveysQueryDto } from "./dto/list-site-surveys-query.dto";

// Site-survey create/edit is allowed for all roles (§8), so only JwtAuthGuard.
// Company scoping is enforced in the service via the owning client.
@Controller("site-surveys")
@UseGuards(JwtAuthGuard)
export class SiteSurveysController {
  constructor(private readonly surveys: SiteSurveysService) {}

  // Company-wide paginated list — all roles (§8); company scoping is enforced
  // in the service via the owning client.
  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListSiteSurveysQueryDto,
  ): Promise<Paginated<SiteSurveyListItemDto>> {
    return this.surveys.list(user.companyId, query);
  }

  @Get("by-client/:clientId")
  findByClient(
    @CurrentUser() user: AuthenticatedUser,
    @Param("clientId", ParseUUIDPipe) clientId: string,
  ): Promise<SiteSurveyDto | null> {
    return this.surveys.findByClient(user.companyId, clientId);
  }

  @Post()
  upsert(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpsertSurveyDto,
  ): Promise<SiteSurveyDto> {
    return this.surveys.upsert(user.companyId, user.id, dto);
  }

  @Patch(":id/draft")
  saveDraft(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: AutosaveDraftDto,
  ): Promise<SiteSurveyDto> {
    return this.surveys.saveDraft(user.companyId, id, dto.autosaveDraft);
  }

  @Post(":id/images")
  @UseInterceptors(FilesInterceptor("files", MAX_ROOF_IMAGES))
  uploadImages(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("kind") kind: string,
    @UploadedFiles() files: Express.Multer.File[],
  ): Promise<SiteSurveyDto> {
    if (kind !== "roof" && kind !== "panel") {
      throw new BadRequestException('Query "kind" must be "roof" or "panel"');
    }
    return this.surveys.addImages(user.companyId, id, kind as SurveyImageKind, files);
  }
}
