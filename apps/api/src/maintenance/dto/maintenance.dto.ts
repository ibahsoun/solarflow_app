import { Type } from "class-transformer";
import {
  IsDate,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from "class-validator";
import { ComplaintPriority, ComplaintStatus, HealthStatus } from "@prisma/client";

export class UpdateMaintenanceDto {
  @IsOptional()
  @IsEnum(HealthStatus)
  healthStatus?: HealthStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  technicianNotes?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  lastServiceDate?: Date;

  // Admin-only fields (ignored for technicians in the service).
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  warrantyStart?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  warrantyEnd?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  installDate?: Date;
}

export class CreateVisitDto {
  @Type(() => Date)
  @IsDate()
  date!: Date;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsOptional()
  @IsUUID()
  technicianId?: string;
}

export class CreateComplaintDto {
  @IsUUID()
  clientId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsEnum(ComplaintPriority)
  priority?: ComplaintPriority;
}

export class UpdateComplaintDto {
  @IsOptional()
  @IsEnum(ComplaintStatus)
  status?: ComplaintStatus;

  @IsOptional()
  @IsEnum(ComplaintPriority)
  priority?: ComplaintPriority;
}
