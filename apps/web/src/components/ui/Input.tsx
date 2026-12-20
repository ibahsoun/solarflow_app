import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "../../lib/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  /** Inline error message; also flips the field to the error style. */
  error?: string;
  hint?: string;
  /** Icon rendered in the inline-start slot (mirrors in RTL via logical props). */
  startIcon?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, startIcon, id, className, disabled, ...props },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedById = error
    ? `${inputId}-error`
    : hint
      ? `${inputId}-hint`
      : undefined;

  return (
    <div className="flex flex-col gap-stack-xs">
      {label && (
        <label htmlFor={inputId} className="text-label-md text-on-surface-variant">
          {label}
        </label>
      )}
      <div className="relative">
        {startIcon && (
          <span className="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-stack-sm text-outline">
            <span className="[&>svg]:h-5 [&>svg]:w-5">{startIcon}</span>
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedById}
          className={cn(
            "h-10 w-full rounded border bg-surface-container-low text-body-md text-on-surface",
            "placeholder:text-outline transition",
            "px-stack-md py-stack-sm",
            Boolean(startIcon) && "ps-stack-xl",
            "focus:outline-none",
            error
              ? "border-error focus:border-error focus:shadow-[0_0_0_2px_rgba(186,26,26,0.25)]"
              : "border-outline-variant focus:border-primary focus:shadow-focus-primary",
            "disabled:cursor-not-allowed disabled:bg-surface-container disabled:opacity-60",
            className,
          )}
          {...props}
        />
      </div>
      {error ? (
        <p id={`${inputId}-error`} className="text-label-sm text-error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-label-sm text-on-surface-variant">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
