import { IsObject } from "class-validator";

/** Opaque JSON blob of in-progress form state for autosave-to-draft. */
export class AutosaveDraftDto {
  @IsObject()
  autosaveDraft!: Record<string, unknown>;
}
