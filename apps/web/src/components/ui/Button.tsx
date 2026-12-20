import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "../../lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost";
export type ButtonSize = "sm" | "md";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner and blocks interaction while keeping the label for width stability. */
  loading?: boolean;
  /** Icon rendered before the label (after, in RTL — it's the inline-start slot). */
  startIcon?: ReactNode;
  /** Square icon-only button (e.g. table row actions, topbar). */
  iconOnly?: boolean;
}

const base =
  "inline-flex items-center justify-center gap-stack-sm rounded font-medium " +
  "transition select-none focus:outline-none focus-visible:shadow-focus-primary " +
  "disabled:opacity-50 disabled:pointer-events-none";

const variantClasses: Record<ButtonVariant, string> = {
  // Solar green, white text, rich diagonal gradient from the lighter container tone.
  primary:
    "text-primary-on bg-gradient-to-br from-primary-container to-primary " +
    "shadow-card hover:shadow-card-hover hover:brightness-[1.05] active:brightness-95",
  // Navy/indigo outline.
  secondary:
    "border border-tertiary text-tertiary bg-surface-container-lowest " +
    "hover:bg-tertiary/5 active:bg-tertiary/10",
  ghost:
    "text-on-surface-variant hover:bg-surface-container active:bg-surface-container-high",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-stack-sm text-label-sm",
  md: "h-10 px-stack-md text-label-md",
};

const iconOnlySize: Record<ButtonSize, string> = {
  sm: "h-8 w-8 px-0",
  md: "h-10 w-10 px-0",
};

function Spinner({ className }: { className?: string }) {
  return (
    <svg
      className={cn("animate-spin", className)}
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    loading = false,
    startIcon,
    iconOnly = false,
    disabled,
    className,
    children,
    type = "button",
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        base,
        variantClasses[variant],
        iconOnly ? iconOnlySize[size] : sizeClasses[size],
        className,
      )}
      {...props}
    >
      {loading ? <Spinner /> : startIcon}
      {!iconOnly && children}
    </button>
  );
});
