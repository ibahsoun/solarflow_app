import { useEffect, type ReactNode } from "react";
import { cn } from "../../lib/cn";
import { IconClose } from "../icons";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/** Lightweight centered dialog with scrim. Closes on backdrop click or Escape. */
export function Modal({ open, onClose, title, children, footer, className }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-gutter">
      <div className="absolute inset-0 bg-on-surface/40" aria-hidden="true" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "relative w-full max-w-lg rounded-lg border border-outline-variant bg-surface-container-lowest p-stack-lg shadow-overlay",
          className,
        )}
      >
        <div className="flex items-start justify-between gap-stack-md">
          <h2 className="text-title-lg text-on-surface">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-on-surface-variant hover:text-on-surface"
          >
            <IconClose className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-stack-md">{children}</div>
        {footer && <div className="mt-stack-lg flex justify-end gap-stack-sm">{footer}</div>}
      </div>
    </div>
  );
}
