import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";
import { UserRole, UserStatus } from "@prisma/client";
import type { CreateInviteRequest } from "@solarflow/shared";

export class CreateInviteDto implements CreateInviteRequest {
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  name!: string;

  @IsEmail()
  email!: string;

  @IsEnum(UserRole)
  role!: UserRole;
}

export class UpdateUserAccessDto {
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;
}
