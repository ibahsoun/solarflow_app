import { IsOptional, IsString, IsUUID } from "class-validator";

export class ListProjectsQueryDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsUUID()
  assigneeId?: string;
}
