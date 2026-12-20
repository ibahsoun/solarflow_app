import { IsIn } from "class-validator";

export class SendQuotationDto {
  @IsIn(["email", "whatsapp"])
  channel!: "email" | "whatsapp";
}
