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
import type { ComplaintDto } from "@solarflow/shared";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../auth/auth.types";
import { MaintenanceService } from "./maintenance.service";
import { CreateComplaintDto, UpdateComplaintDto } from "./dto/maintenance.dto";

@Controller("complaints")
@UseGuards(JwtAuthGuard, RolesGuard)
export class ComplaintsController {
  constructor(private readonly maintenance: MaintenanceService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser): Promise<ComplaintDto[]> {
    return this.maintenance.listComplaints(user.companyId);
  }

  @Post()
  @Roles("ADMIN", "TECHNICIAN")
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateComplaintDto,
  ): Promise<ComplaintDto> {
    return this.maintenance.createComplaint(user.companyId, dto);
  }

  @Patch(":id")
  @Roles("ADMIN", "TECHNICIAN")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateComplaintDto,
  ): Promise<ComplaintDto> {
    return this.maintenance.updateComplaint(user.companyId, id, dto);
  }
}
