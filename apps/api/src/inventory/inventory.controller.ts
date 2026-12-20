import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { InventoryItemDto, InventoryStatsDto, Paginated } from "@solarflow/shared";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../auth/auth.types";
import { InventoryService } from "./inventory.service";
import {
  CreateInventoryItemDto,
  ListInventoryQueryDto,
  UpdateInventoryItemDto,
} from "./dto/inventory.dto";

@Controller("inventory")
@UseGuards(JwtAuthGuard, RolesGuard)
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  // Reads: all roles (Sales/Technician are view-only on inventory, §8).
  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListInventoryQueryDto,
  ): Promise<Paginated<InventoryItemDto>> {
    return this.inventory.list(user.companyId, query);
  }

  @Get("stats")
  stats(@CurrentUser() user: AuthenticatedUser): Promise<InventoryStatsDto> {
    return this.inventory.stats(user.companyId);
  }

  @Get(":id")
  getOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<InventoryItemDto> {
    return this.inventory.getOne(user.companyId, id);
  }

  // Writes: Admin only.
  @Post()
  @Roles("ADMIN")
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateInventoryItemDto,
  ): Promise<InventoryItemDto> {
    return this.inventory.create(user.companyId, user.id, dto);
  }

  @Patch(":id")
  @Roles("ADMIN")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateInventoryItemDto,
  ): Promise<InventoryItemDto> {
    return this.inventory.update(user.companyId, id, dto);
  }

  @Delete(":id")
  @Roles("ADMIN")
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<{ id: string }> {
    return this.inventory.softDelete(user.companyId, id);
  }

  @Post(":id/image")
  @Roles("ADMIN")
  @UseInterceptors(FileInterceptor("file"))
  uploadImage(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<InventoryItemDto> {
    return this.inventory.setImage(user.companyId, id, file);
  }
}
