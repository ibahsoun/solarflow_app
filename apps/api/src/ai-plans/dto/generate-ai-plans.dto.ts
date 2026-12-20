import { IsUUID } from "class-validator";

export class GenerateAiPlansDto {
  @IsUUID()
  clientId!: string;

  @IsUUID()
  siteSurveyId!: string;
}
