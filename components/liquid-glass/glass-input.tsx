"use client";

import { useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { X } from "lucide-react";
import type { GlassMaterial, GlassOptics } from "./glass-layer";

export type GlassInputSize = "sm" | "md" | "lg";

export type GlassInputProps = {
  size?: GlassInputSize;
  start?: ReactNode;
  end?: ReactNode;
  clearable?: boolean;
  clearLabel?: string;
  shake?: boolean;
  material?: GlassMaterial;
  tint?: number;
  blur?: number;
  optics?: GlassOptics;
  className?: string;
  inputClassName?: string;
  onValueChange?: (value: string) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "className">;

const sizes: Record<GlassInputSize, string> = {
  sm: "h-8 px-3 text-[16px] sm:text-[13px] [&_svg]:size-3.5",
  md: "h-10 px-4 text-[16px] sm:text-sm [&_svg]:size-4",
  lg: "h-12 px-4 text-[16px] [&_svg]:size-[18px]",
};

export function GlassInput({
  size = "md",
  start,
  end,
  clearable = true,
  clearLabel = "清空",
  material = "clear",
  className = "",
  inputClassName = "",
  value,
  defaultValue,
  onChange,
  onValueChange,
  disabled,
  readOnly,
  ...rest
}: GlassInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const controlled = value !== undefined;
  const [inner, setInner] = useState(() => String(defaultValue ?? ""));
  const currentText = controlled ? String(value ?? "") : inner;
  const showClear = clearable && !disabled && !readOnly && currentText.length > 0;

  return (
    <div
      data-glass-host=""
      data-glass-ready=""
      onClick={(event) => {
        if (event.target === event.currentTarget) inputRef.current?.focus();
      }}
      className={`relative flex items-center gap-2.5 rounded-full ${
        material === "clear"
          ? "border border-black/10 bg-white/75 shadow-xs backdrop-blur-md focus-within:border-amber-400 focus-within:ring-2 focus-within:ring-amber-300/50"
          : ""
      } ${sizes[size]} ${disabled ? "opacity-50" : ""} ${className}`}
    >
      {start && (
        <span
          className="flex shrink-0 items-center text-muted"
          onClick={() => inputRef.current?.focus()}
        >
          {start}
        </span>
      )}
      <input
        ref={inputRef}
        value={controlled ? value : inner}
        disabled={disabled}
        readOnly={readOnly}
        onChange={(event) => {
          if (!controlled) setInner(event.target.value);
          onChange?.(event);
          onValueChange?.(event.target.value);
        }}
        className={`min-w-0 flex-1 bg-transparent text-brown placeholder:text-muted/70 outline-none ${inputClassName}`}
        {...rest}
      />
      {end && <span className="flex shrink-0 items-center text-muted">{end}</span>}
      {showClear && (
        <button
          type="button"
          aria-label={clearLabel}
          onClick={() => {
            if (!controlled) setInner("");
            onValueChange?.("");
            if (inputRef.current) {
              const nativeValueSetter = Object.getOwnPropertyDescriptor(
                window.HTMLInputElement.prototype,
                "value",
              )?.set;
              nativeValueSetter?.call(inputRef.current, "");
              inputRef.current.dispatchEvent(new Event("input", { bubbles: true }));
              inputRef.current.focus();
            }
          }}
          className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-black/8 text-muted transition hover:bg-black/15 hover:text-brown"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export default GlassInput;
