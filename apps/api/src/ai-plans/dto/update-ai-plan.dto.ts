import {
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MaxLength,
} from "class-validator";

/** Human overrides to the AI draft (every numeric field is editable, §129). */
export class UpdateAiPlanDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  systemSizeKw?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  panelCount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  inverterSizeKw?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  batteryKwh?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  estTotalCost?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  estMonthlySavings?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  paybackYears?: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  installationNotes?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  features?: string[];
}
