import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import type { InviteDto, UserSummaryDto } from "@solarflow/shared";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../auth/auth.types";
import { UsersService } from "./users.service";
import { CreateInviteDto, UpdateUserAccessDto } from "./dto/user-access.dto";

@Controller("users")
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  // List: all authenticated roles (used by assignee pickers too).
  @Get()
  list(@CurrentUser() user: AuthenticatedUser): Promise<UserSummaryDto[]> {
    return this.users.listByCompany(user.companyId);
  }

  // Access control: Admin only (§8). Members join via invite links; the
  // invitee picks their own password on /auth/invite/:token/accept.
  @Get("invites")
  @Roles("ADMIN")
  listInvites(@CurrentUser() user: AuthenticatedUser): Promise<InviteDto[]> {
    return this.users.listInvites(user.companyId);
  }

  @Post("invites")
  @Roles("ADMIN")
  createInvite(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateInviteDto,
  ): Promise<InviteDto> {
    return this.users.createInvite(user.companyId, dto);
  }

  @Delete("invites/:id")
  @Roles("ADMIN")
  @HttpCode(HttpStatus.NO_CONTENT)
  revokeInvite(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.users.revokeInvite(user.companyId, id);
  }

  @Patch(":id")
  @Roles("ADMIN")
  updateAccess(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserAccessDto,
  ): Promise<UserSummaryDto> {
    return this.users.updateAccess(user.companyId, user.id, id, dto);
  }
}
