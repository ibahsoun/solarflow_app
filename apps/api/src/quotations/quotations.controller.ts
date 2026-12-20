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
  UseGuards,
} from "@nestjs/common";
import type {
  Paginated,
  QuotationDto,
  QuotationPdfResponse,
  SendQuotationResponse,
} from "@solarflow/shared";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../auth/auth.types";
import { QuotationsService } from "./quotations.service";
import { UpdateQuotationDto } from "./dto/update-quotation.dto";
import { CreateLineItemDto, UpdateLineItemDto } from "./dto/line-item.dto";
import { SendQuotationDto } from "./dto/send-quotation.dto";
import { ListQuotationsQueryDto } from "./dto/list-quotations-query.dto";

// Quotations are Admin + Sales only — Technician has NO access at all (§8).
// Class-level @Roles applies to every route (including reads).
@Controller("quotations")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN", "SALES")
export class QuotationsController {
  constructor(private readonly quotations: QuotationsService) {}

  @Post("from-plan/:aiPlanId")
  fromPlan(
    @CurrentUser() user: AuthenticatedUser,
    @Param("aiPlanId", ParseUUIDPipe) aiPlanId: string,
  ): Promise<QuotationDto> {
    return this.quotations.fromPlan(user.companyId, user.id, aiPlanId);
  }

  // Company-wide paginated list (optionally narrowed by ?clientId=). Admin+Sales
  // only via the class-level @Roles — Technicians have no quotation access (§8).
  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListQuotationsQueryDto,
  ): Promise<Paginated<QuotationDto>> {
    return this.quotations.list(user.companyId, query);
  }

  @Get(":id")
  getOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<QuotationDto> {
    return this.quotations.getOne(user.companyId, id);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateQuotationDto,
  ): Promise<QuotationDto> {
    return this.quotations.update(user.companyId, id, dto);
  }

  @Post(":id/line-items")
  addLineItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: CreateLineItemDto,
  ): Promise<QuotationDto> {
    return this.quotations.addLineItem(user.companyId, id, dto);
  }

  @Patch(":id/line-items/:itemId")
  updateLineItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("itemId", ParseUUIDPipe) itemId: string,
    @Body() dto: UpdateLineItemDto,
  ): Promise<QuotationDto> {
    return this.quotations.updateLineItem(user.companyId, id, itemId, dto);
  }

  @Delete(":id/line-items/:itemId")
  removeLineItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("itemId", ParseUUIDPipe) itemId: string,
  ): Promise<QuotationDto> {
    return this.quotations.removeLineItem(user.companyId, id, itemId);
  }

  @Post(":id/pdf")
  generatePdf(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<QuotationPdfResponse> {
    return this.quotations.generatePdf(user.companyId, id);
  }

  @Post(":id/send")
  send(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: SendQuotationDto,
  ): Promise<SendQuotationResponse> {
    return this.quotations.send(user.companyId, id, dto.channel);
  }
}
