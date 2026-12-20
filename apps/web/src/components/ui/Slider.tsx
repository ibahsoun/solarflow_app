import { useId } from "react";
import { cn } from "../../lib/cn";

export interface SliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Suffix shown next to the live value, e.g. "h" or "kWh". */
  unit?: string;
  disabled?: boolean;
  className?: string;
}

export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 24,
  step = 1,
  unit,
  disabled,
  className,
}: SliderProps) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-stack-xs", disabled && "opacity-60", className)}>
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-label-md text-on-surface-variant">
          {label}
        </label>
        <span className="text-label-md font-medium text-on-surface">
          {value}
          {unit ? ` ${unit}` : ""}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-surface-container-highest accent-primary"
      />
    </div>
  );
}
