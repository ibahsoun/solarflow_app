import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

/**
 * Tone-on-tone status chip: desaturated same-hue background + high-contrast
 * same-hue text. Semantic tones map to the SolarFlow palette:
 *   success → solar green   (e.g. Installed, Optimized, In Stock)
 *   info    → navy/indigo    (e.g. Survey, Scheduled)
 *   warning → sun yellow     (e.g. Lead, Pending, Alert, Low Stock)
 *   danger  → error red      (e.g. Critical, Urgent)
 *   neutral → grey           (fallback / quoted)
 */
export type StatTone = "success" | "info" | "warning" | "danger" | "neutral";

export interface StatChipProps {
  tone?: StatTone;
  children: ReactNode;
  /** Leading dot in the chip's hue. */
  dot?: boolean;
  className?: string;
}

const toneClasses: Record<StatTone, string> = {
  success: "bg-primary/10 text-primary",
  info: "bg-tertiary/10 text-tertiary",
  warning: "bg-secondary/15 text-secondary",
  danger: "bg-error/10 text-error",
  neutral: "bg-on-surface/10 text-on-surface-variant",
};

export function StatChip({ tone = "neutral", children, dot = true, className }: StatChipProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-stack-xs rounded-full px-stack-sm py-[2px] text-label-sm font-medium whitespace-nowrap",
        toneClasses[tone],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />}
      {children}
    </span>
  );
}
