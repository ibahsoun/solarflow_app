import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Right-aligned (inline-end in RTL) action buttons. */
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({ title, subtitle, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-wrap items-start justify-between gap-stack-md",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="text-headline-lg text-on-surface">{title}</h1>
        {subtitle && (
          <p className="mt-stack-xs text-body-md text-on-surface-variant">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-stack-sm">{actions}</div>}
    </header>
  );
}
