import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import type { MaintenanceRecordDto, MaintenanceStatsDto } from "@solarflow/shared";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../auth/auth.types";
import { MaintenanceService } from "./maintenance.service";
import { CreateVisitDto, UpdateMaintenanceDto } from "./dto/maintenance.dto";

@Controller("maintenance")
@UseGuards(JwtAuthGuard, RolesGuard)
export class MaintenanceController {
  constructor(private readonly maintenance: MaintenanceService) {}

  // View: all roles (Sales is view-only on maintenance, §8).
  @Get()
  list(@CurrentUser() user: AuthenticatedUser): Promise<MaintenanceRecordDto[]> {
    return this.maintenance.listRecords(user.companyId);
  }

  @Get("stats")
  stats(@CurrentUser() user: AuthenticatedUser): Promise<MaintenanceStatsDto> {
    return this.maintenance.getStats(user.companyId);
  }

  // Health/notes (+ Admin-only warranty fields) — Technician restricted in service.
  @Patch(":id")
  @Roles("ADMIN", "TECHNICIAN")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateMaintenanceDto,
  ): Promise<MaintenanceRecordDto> {
    return this.maintenance.updateRecord(user, id, dto);
  }

  @Post(":id/visits")
  @Roles("ADMIN", "TECHNICIAN")
  addVisit(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: CreateVisitDto,
  ): Promise<MaintenanceRecordDto> {
    return this.maintenance.addVisit(user, id, dto);
  }
}
