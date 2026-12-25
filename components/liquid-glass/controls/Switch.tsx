"use client";

import { Switch as SwitchControl } from "@ui-sdk/react/switch";
import { useId } from "react";

export type SwitchProps = {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  label?: string;
  description?: string;
  color?: string;
  size?: "sm" | "md" | "lg";
  labelSide?: "left" | "right";
  disabled?: boolean;
  name?: string;
};

const dims = {
  sm: { w: 40, h: 22, knob: 18 },
  md: { w: 48, h: 28, knob: 22 },
  lg: { w: 58, h: 34, knob: 28 },
};

export function Switch({
  checked = false,
  onChange,
  label,
  description,
  color = "#e59a1a",
  size = "md",
  labelSide = "right",
  disabled = false,
  name,
}: SwitchProps) {
  const id = useId();
  const dim = dims[size];

  const control = (
    <SwitchControl
      id={id}
      checked={checked}
      onCheckedChange={(next) => onChange?.(next)}
      disabled={disabled}
      name={name}
      className="relative inline-flex shrink-0 cursor-pointer items-center rounded-full border border-white/60 transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45"
      style={{
        width: dim.w,
        height: dim.h,
        backgroundColor: checked ? color : "rgba(114, 81, 44, 0.22)",
      }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none block rounded-full bg-white shadow-sm transition-transform duration-200"
        style={{
          width: dim.knob,
          height: dim.knob,
          transform: `translateX(${checked ? dim.w - dim.knob - 4 : 2}px)`,
        }}
      />
    </SwitchControl>
  );

  if (!label) return <span className="inline-flex">{control}</span>;

  return (
    <div className={`inline-flex items-center gap-3 ${labelSide === "left" ? "flex-row-reverse" : ""}`}>
      {control}
      <label htmlFor={id} className="relative flex cursor-pointer flex-col select-none">
        <span className="text-[13px] font-bold text-brown">{label}</span>
        {description && <span className="mt-0.5 text-[12px] leading-5 text-muted">{description}</span>}
      </label>
    </div>
  );
}

export default Switch;
