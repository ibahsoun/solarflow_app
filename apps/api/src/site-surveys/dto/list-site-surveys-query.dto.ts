import { Type } from "class-transformer";
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from "class-validator";
import { SurveyStatus } from "@prisma/client";

/** Query for the paginated/searchable company-wide site-survey list. */
export class ListSiteSurveysQueryDto {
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

  /** Free-text search over client name. */
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(SurveyStatus)
  status?: SurveyStatus;
}
