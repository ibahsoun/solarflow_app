import { Type } from "class-transformer";
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, Min } from "class-validator";
import { QuotationStatus } from "@prisma/client";

/** Query for the paginated/searchable company-wide quotation list. */
export class ListQuotationsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 10;

  /** Free-text search over quotation number and client name. */
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(QuotationStatus)
  status?: QuotationStatus;

  /** Optionally narrow to a single client. */
  @IsOptional()
  @IsUUID()
  clientId?: string;
}
