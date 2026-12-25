"use client";

import { SegmentedControl, SegmentedControlItem } from "@ui-sdk/react/segmented-control";
import type { ReactNode } from "react";
import { GlassLens } from "./glass-lens";

export type GlassTabOption<T extends string> = {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  "aria-label"?: string;
};

export type GlassTabsProps<T extends string> = {
  options: readonly GlassTabOption<T>[];
  value: T | null;
  onValueChange: (value: T) => void;
  "aria-label": string;
  orientation?: "horizontal" | "vertical";
  name?: string;
  size?: "sm" | "md" | "lg";
  highlightClassName?: string;
  className?: string;
};

const sizes = {
  sm: "h-7 px-3 text-xs gap-1.5 [&_svg]:size-3.5",
  md: "h-8 px-3.5 text-[13px] gap-1.5 [&_svg]:size-4",
  lg: "h-10 px-4 text-sm gap-2 [&_svg]:size-4",
};

const stacked = {
  sm: "rounded-[18px]",
  md: "rounded-[20px]",
  lg: "rounded-[24px]",
};

export function GlassTabs<T extends string>({
  options,
  value,
  onValueChange,
  orientation = "horizontal",
  name,
  size = "md",
  highlightClassName = "bg-white shadow-xs",
  className = "",
  ...aria
}: GlassTabsProps<T>) {
  const vertical = orientation === "vertical";
  const corners = /(^|\s)!?rounded-/.test(className) ? "" : vertical ? stacked[size] : "rounded-full";
  return (
    <SegmentedControl<T>
      aria-label={aria["aria-label"]}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onValueChange(next);
      }}
      orientation={orientation}
      name={name}
      data-glass-host=""
      className={`relative isolate inline-flex ${vertical ? "flex-col items-stretch" : "items-center"} gap-1 ${corners} bg-black/[0.05] p-1 ${className}`}
    >
      <GlassLens value={value} orientation={orientation} />
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <SegmentedControlItem
            key={option.value}
            value={option.value}
            aria-label={option["aria-label"]}
            className={`relative inline-flex cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap transition-colors duration-150 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] [&_svg]:shrink-0 ${sizes[size]} ${
              selected ? "text-neutral-900" : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            {selected && (
              <span
                aria-hidden="true"
                data-glass-highlight=""
                className={`absolute inset-0 rounded-full ${highlightClassName}`}
              />
            )}
            {option.icon && <span className="relative z-20 flex">{option.icon}</span>}
            {option.label !== undefined && option.label !== null && option.label !== "" && (
              <span className="relative z-20">{option.label}</span>
            )}
          </SegmentedControlItem>
        );
      })}
    </SegmentedControl>
  );
}

export default GlassTabs;
