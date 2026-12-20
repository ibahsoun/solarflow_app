import { useId, useRef, useState, type DragEvent } from "react";
import { cn } from "../../lib/cn";
import { IconExport } from "../icons";

export interface ImageUploadZoneProps {
  label: string;
  /** Helper / constraint text, e.g. "Up to 5 images". */
  helperText?: string;
  accept?: string;
  /** Number already uploaded (keys live on the survey; previews come later). */
  uploadedCount?: number;
  uploading?: boolean;
  disabled?: boolean;
  /** Shown instead of the dropzone affordance when disabled. */
  disabledHint?: string;
  onSelect: (files: File[]) => void;
}

export function ImageUploadZone({
  label,
  helperText,
  accept = "image/*",
  uploadedCount = 0,
  uploading = false,
  disabled = false,
  disabledHint,
  onSelect,
}: ImageUploadZoneProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const pick = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    onSelect(Array.from(list));
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    pick(e.dataTransfer.files);
  };

  return (
    <div className="flex flex-col gap-stack-xs">
      <div className="flex items-center justify-between">
        <span className="text-label-md text-on-surface-variant">{label}</span>
        {uploadedCount > 0 && (
          <span className="text-label-sm text-primary">{uploadedCount}</span>
        )}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex flex-col items-center justify-center gap-stack-sm rounded-lg border border-dashed p-stack-lg text-center transition",
          disabled
            ? "cursor-not-allowed border-outline-variant bg-surface-container/40"
            : "cursor-pointer border-outline hover:border-primary hover:bg-surface-container-low",
          dragging && "border-primary bg-primary/5",
        )}
        onClick={() => !disabled && inputRef.current?.click()}
        role="button"
        aria-disabled={disabled}
        tabIndex={disabled ? -1 : 0}
      >
        <IconExport className="h-6 w-6 rotate-180 text-on-surface-variant" />
        {disabled ? (
          <p className="text-label-md text-on-surface-variant">{disabledHint}</p>
        ) : (
          <>
            <p className="text-label-md text-on-surface">
              {uploading ? "…" : label}
            </p>
            {helperText && (
              <p className="text-label-sm text-on-surface-variant">{helperText}</p>
            )}
          </>
        )}
        <input
          id={inputId}
          ref={inputRef}
          type="file"
          accept={accept}
          multiple
          className="hidden"
          disabled={disabled}
          onChange={(e) => {
            pick(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
