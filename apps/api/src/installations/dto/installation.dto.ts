import { Type } from "class-transformer";
import {
  IsDate,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from "class-validator";
import { InstallationStatus } from "@prisma/client";

export class CreateInstallationDto {
  @IsUUID()
  projectId!: string;

  @IsOptional()
  @IsUUID()
  technicianId?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  scheduledDate?: Date;
}

export class AssignInstallationDto {
  @ValidateIf((o: AssignInstallationDto) => o.technicianId !== null)
  @IsOptional()
  @IsUUID()
  technicianId?: string | null;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  scheduledDate?: Date;
}

export class UpdateInstallationDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsOptional()
  @IsEnum(InstallationStatus)
  status?: InstallationStatus;
}
