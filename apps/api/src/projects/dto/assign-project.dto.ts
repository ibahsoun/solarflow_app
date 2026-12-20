import { IsUUID, ValidateIf } from "class-validator";

export class AssignProjectDto {
  /** Technician user id, or null to unassign. */
  @ValidateIf((o: AssignProjectDto) => o.technicianId !== null)
  @IsUUID()
  technicianId!: string | null;
}
