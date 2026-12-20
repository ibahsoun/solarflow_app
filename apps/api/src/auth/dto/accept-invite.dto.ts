import { IsString, MaxLength, MinLength } from "class-validator";
import type { AcceptInviteRequest } from "@solarflow/shared";

export class AcceptInviteDto implements AcceptInviteRequest {
  @IsString()
  @MinLength(6)
  @MaxLength(72)
  password!: string;
}
