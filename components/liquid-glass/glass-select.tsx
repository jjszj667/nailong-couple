"use client";

import { Select, SelectContent, SelectItem, SelectLabel, SelectList, SelectTrigger, SelectValue } from "@ui-sdk/react/select";
import type { ReactNode } from "react";
import type { GlassTempo } from "./glass-layer";

export type GlassSelectOption = { value: string; label: ReactNode; disabled?: boolean };

export type GlassSelectProps = {
  label: ReactNode;
  options: GlassSelectOption[];
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  name?: string;
  tempo?: GlassTempo;
  className?: string;
};

export function GlassSelect({
  label,
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  disabled,
  name,
  className = "",
}: GlassSelectProps) {
  const controlled = value !== undefined ? { value } : {};
  const initial = defaultValue !== undefined ? { defaultValue } : {};

  return (
    <Select
      {...controlled}
      {...initial}
      onValueChange={(next: unknown) => onValueChange?.((next as string | null) ?? null)}
      placeholder={placeholder}
      disabled={disabled}
      name={name}
    >
      <div className={`flex w-64 flex-col gap-2 ${className}`}>
        <SelectLabel className="text-sm font-medium text-neutral-900">{label}</SelectLabel>
        <SelectTrigger
          data-glass-host=""
          data-glass-ready=""
          className="flex h-12 w-full cursor-pointer items-center justify-between rounded-full border border-black/10 bg-white/75 pr-4 pl-5 text-[15px] font-medium text-neutral-900 shadow-xs backdrop-blur-md outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <SelectValue />
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4 shrink-0 opacity-60"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </SelectTrigger>
      </div>
      <SelectContent
        sideOffset={8}
        className="z-[90] rounded-3xl border border-amber-200/80 bg-[#fffdf7]/95 p-1.5 text-[15px] text-neutral-900 shadow-xl backdrop-blur-xl outline-none"
      >
        <SelectList className="max-h-72 overflow-y-auto rounded-[18px] outline-none">
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              disabled={option.disabled}
              className="relative flex h-10 cursor-pointer items-center rounded-2xl px-3.5 font-medium outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-amber-100/80 data-[selected]:bg-amber-200/70 data-[selected]:font-semibold"
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectList>
      </SelectContent>
    </Select>
  );
}

export default GlassSelect;
