import { IsEmail, IsString, MaxLength, MinLength } from "class-validator";
import type { RegisterRequest } from "@solarflow/shared";

export class RegisterDto implements RegisterRequest {
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  companyName!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(160)
  name!: string;

  @IsEmail()
  email!: string;

  /** Same bounds as InviteUserDto — bcrypt truncates past 72 bytes. */
  @IsString()
  @MinLength(6)
  @MaxLength(72)
  password!: string;
}
