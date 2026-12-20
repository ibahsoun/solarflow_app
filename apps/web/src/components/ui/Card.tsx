import type { HTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Adds hover lift + a 1px primary-green border, per the mockups' interactive cards. */
  interactive?: boolean;
  /** Drop the default 24px padding (e.g. when the card wraps a table). */
  noPadding?: boolean;
}

export function Card({
  interactive = false,
  noPadding = false,
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "rounded border border-outline-variant bg-surface-container-lowest shadow-card",
        !noPadding && "p-stack-lg",
        interactive &&
          "cursor-pointer transition hover:-translate-y-0.5 hover:border-primary hover:shadow-card-hover",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
