import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from "@nestjs/common";
import type {
  ProjectBoardDto,
  ProjectCardDto,
  ProjectStageHistoryDto,
} from "@solarflow/shared";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../auth/auth.types";
import { ProjectsService } from "./projects.service";
import { MoveStageDto } from "./dto/move-stage.dto";
import { AssignProjectDto } from "./dto/assign-project.dto";
import { ListProjectsQueryDto } from "./dto/list-projects-query.dto";

@Controller("projects")
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  // Board view: all roles (Technician sees the pipeline too).
  @Get()
  board(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListProjectsQueryDto,
  ): Promise<ProjectBoardDto> {
    return this.projects.getBoard(user.companyId, {
      search: query.search,
      assigneeId: query.assigneeId,
    });
  }

  @Get(":id/history")
  history(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<ProjectStageHistoryDto[]> {
    return this.projects.getHistory(user.companyId, id);
  }

  // Stage move: all roles hit the route; the service enforces Technician-own (§8).
  @Patch(":id/stage")
  moveStage(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: MoveStageDto,
  ): Promise<ProjectCardDto> {
    return this.projects.moveStage(user, id, dto.stage);
  }

  // Assigning is an Admin/Sales action.
  @Patch(":id/assign")
  @Roles("ADMIN", "SALES")
  assign(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: AssignProjectDto,
  ): Promise<ProjectCardDto> {
    return this.projects.assign(user.companyId, id, dto.technicianId);
  }
}
