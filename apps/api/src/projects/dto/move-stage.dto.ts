import { IsEnum } from "class-validator";
import { ProjectStage } from "@prisma/client";

export class MoveStageDto {
  @IsEnum(ProjectStage)
  stage!: ProjectStage;
}
