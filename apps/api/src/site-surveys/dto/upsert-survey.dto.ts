import {
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  MaxLength,
} from "class-validator";
import { SurveyStatus } from "@prisma/client";

/** Create-or-update a client's single site survey (keyed by clientId). */
export class UpsertSurveyDto {
  @IsUUID()
  clientId!: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  monthlyBill?: number; // USD

  @IsOptional()
  @IsNumber()
  @Min(0)
  dailyUsageKwh?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  roofAreaM2?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(24)
  backupHours?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(24)
  generatorHoursPerDay?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(24)
  gridAvailabilityHours?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  appliances?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(120)
  batteryBackupPref?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  inverterPref?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  irradiance?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(360)
  azimuth?: number;

  @IsOptional()
  @IsEnum(SurveyStatus)
  status?: SurveyStatus;
}
