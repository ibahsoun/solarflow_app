import { forwardRef, useId, type SelectHTMLAttributes } from "react";
import { cn } from "../../lib/cn";
import { IconChevronDown } from "../icons";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "children"> {
  label?: string;
  error?: string;
  hint?: string;
  options: SelectOption[];
  /** Placeholder option shown when no value is selected. */
  placeholder?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, hint, options, placeholder, id, className, disabled, value, ...props },
  ref,
) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const describedById = error
    ? `${selectId}-error`
    : hint
      ? `${selectId}-hint`
      : undefined;

  return (
    <div className="flex flex-col gap-stack-xs">
      {label && (
        <label htmlFor={selectId} className="text-label-md text-on-surface-variant">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          disabled={disabled}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedById}
          className={cn(
            "h-10 w-full appearance-none rounded border bg-surface-container-low text-body-md text-on-surface",
            "ps-stack-md pe-stack-xl py-stack-sm transition",
            "focus:outline-none",
            error
              ? "border-error focus:border-error focus:shadow-[0_0_0_2px_rgba(186,26,26,0.25)]"
              : "border-outline-variant focus:border-primary focus:shadow-focus-primary",
            "disabled:cursor-not-allowed disabled:bg-surface-container disabled:opacity-60",
            className,
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute inset-y-0 end-0 flex items-center pe-stack-sm text-on-surface-variant">
          <IconChevronDown className="h-5 w-5" />
        </span>
      </div>
      {error ? (
        <p id={`${selectId}-error`} className="text-label-sm text-error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${selectId}-hint`} className="text-label-sm text-on-surface-variant">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
