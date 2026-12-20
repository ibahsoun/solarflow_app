import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import type { InstallationDto } from "@solarflow/shared";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../auth/auth.types";
import { InstallationsService } from "./installations.service";
import {
  AssignInstallationDto,
  CreateInstallationDto,
  UpdateInstallationDto,
} from "./dto/installation.dto";

@Controller("installations")
@UseGuards(JwtAuthGuard, RolesGuard)
export class InstallationsController {
  constructor(private readonly installations: InstallationsService) {}

  // View: all roles (Sales is view-only on installations, §8).
  @Get("by-project/:projectId")
  byProject(
    @CurrentUser() user: AuthenticatedUser,
    @Param("projectId", ParseUUIDPipe) projectId: string,
  ): Promise<InstallationDto | null> {
    return this.installations.getByProject(user.companyId, projectId);
  }

  // Scheduling / assigning is an Admin action.
  @Post()
  @Roles("ADMIN")
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateInstallationDto,
  ): Promise<InstallationDto> {
    return this.installations.upsert(user.companyId, dto);
  }

  @Patch(":id/assign")
  @Roles("ADMIN")
  assign(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: AssignInstallationDto,
  ): Promise<InstallationDto> {
    return this.installations.assign(user.companyId, id, dto);
  }

  // notes/status/photos/complete: Admin or the OWNING technician (service enforces).
  @Patch(":id")
  @Roles("ADMIN", "TECHNICIAN")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateInstallationDto,
  ): Promise<InstallationDto> {
    return this.installations.update(user, id, dto);
  }

  @Post(":id/photos")
  @Roles("ADMIN", "TECHNICIAN")
  @UseInterceptors(FilesInterceptor("files", 10))
  uploadPhotos(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @UploadedFiles() files: Express.Multer.File[],
  ): Promise<InstallationDto> {
    return this.installations.addPhotos(user, id, files);
  }

  @Post(":id/complete")
  @Roles("ADMIN", "TECHNICIAN")
  complete(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<InstallationDto> {
    return this.installations.complete(user, id);
  }
}
