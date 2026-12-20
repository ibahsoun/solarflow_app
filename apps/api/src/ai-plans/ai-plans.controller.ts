import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import type { AiPlanDto, AiPlanListItemDto, Paginated } from "@solarflow/shared";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../auth/auth.types";
import { AiPlansService } from "./ai-plans.service";
import { GenerateAiPlansDto } from "./dto/generate-ai-plans.dto";
import { UpdateAiPlanDto } from "./dto/update-ai-plan.dto";
import { ListAiPlansQueryDto } from "./dto/list-ai-plans-query.dto";

@Controller("ai-plans")
@UseGuards(JwtAuthGuard, RolesGuard)
export class AiPlansController {
  constructor(private readonly aiPlans: AiPlansService) {}

  // Generate & edit: Admin + Sales only (Technician view-only, §8).
  @Post("generate")
  @Roles("ADMIN", "SALES")
  generate(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GenerateAiPlansDto,
  ): Promise<AiPlanDto[]> {
    return this.aiPlans.generate(user.companyId, user.id, dto.clientId, dto.siteSurveyId);
  }

  // Company-wide paginated list. No @Roles → all roles can view (Technician
  // view-only; generate/edit remain Admin+Sales below).
  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListAiPlansQueryDto,
  ): Promise<Paginated<AiPlanListItemDto>> {
    return this.aiPlans.list(user.companyId, query);
  }

  @Get("by-client/:clientId")
  listByClient(
    @CurrentUser() user: AuthenticatedUser,
    @Param("clientId", ParseUUIDPipe) clientId: string,
  ): Promise<AiPlanDto[]> {
    return this.aiPlans.listByClient(user.companyId, clientId);
  }

  @Patch(":id")
  @Roles("ADMIN", "SALES")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateAiPlanDto,
  ): Promise<AiPlanDto> {
    return this.aiPlans.update(user.companyId, user.id, id, dto);
  }
}
