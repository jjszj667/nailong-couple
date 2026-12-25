"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Check, ChevronRight, LoaderCircle } from "lucide-react";

export type GlassSlideState = "idle" | "pending" | "success";
export type GlassSlideSize = "sm" | "md" | "lg" | "xl";

export type GlassSlideToConfirmProps = {
  children: string;
  onConfirm: () => unknown;
  onConfirmError?: (error: unknown) => void;
  pendingLabel?: string;
  successLabel?: string;
  errorLabel?: string;
  threshold?: number;
  resetAfter?: number;
  hint?: boolean;
  shimmer?: boolean;
  icon?: ReactNode;
  size?: GlassSlideSize;
  fillClassName?: string;
  fill?: boolean;
  mirror?: boolean;
  disabled?: boolean;
  className?: string;
};

const heights: Record<GlassSlideSize, number> = {
  sm: 44,
  md: 52,
  lg: 58,
  xl: 64,
};

export function GlassSlideToConfirm({
  children,
  onConfirm,
  onConfirmError,
  pendingLabel = "提交中",
  successLabel = "已确认",
  errorLabel,
  threshold = 0.82,
  resetAfter = 0,
  icon,
  size = "md",
  fillClassName = "bg-amber-300 text-brown",
  disabled = false,
  className = "",
}: GlassSlideToConfirmProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; maxTravel: number } | null>(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<GlassSlideState>("idle");
  const [failed, setFailed] = useState(false);

  const height = heights[size];
  const pad = 4;
  const thumbSize = height - pad * 2;

  async function triggerConfirm() {
    if (disabled || status !== "idle") return;
    setProgress(1);
    setStatus("pending");
    setFailed(false);
    try {
      await onConfirm();
      setStatus("success");
      if (resetAfter > 0) {
        setTimeout(() => {
          setStatus("idle");
          setProgress(0);
        }, resetAfter);
      }
    } catch (error) {
      setFailed(true);
      setStatus("idle");
      setProgress(0);
      onConfirmError?.(error);
    }
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (disabled || status !== "idle" || event.button !== 0 || !trackRef.current) return;
    const box = trackRef.current.getBoundingClientRect();
    const localX = event.clientX - box.left;
    if (localX > thumbSize + 24) return;
    const maxTravel = Math.max(1, box.width - thumbSize - pad * 2);
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, maxTravel };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId || status !== "idle") return;
    const ratio = Math.min(1, Math.max(0, (event.clientX - drag.startX) / drag.maxTravel));
    setProgress(ratio);
    if (ratio >= 0.98) {
      dragRef.current = null;
      void triggerConfirm();
    }
  }

  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.type !== "pointercancel" && progress >= threshold) {
      void triggerConfirm();
    } else {
      setProgress(0);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled || status !== "idle") return;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = Math.min(1, progress + 0.1);
      if (next >= 1) void triggerConfirm();
      else setProgress(next);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      setProgress(Math.max(0, progress - 0.1));
    } else if (event.key === "Home") {
      event.preventDefault();
      setProgress(0);
    } else if (event.key === "End" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      void triggerConfirm();
    }
  }

  const label =
    status === "pending"
      ? pendingLabel
      : status === "success"
        ? successLabel
        : failed && errorLabel
          ? errorLabel
          : children;
  const percent = Math.round(progress * 100);

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={children}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-disabled={disabled || undefined}
      data-glass-ready=""
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onKeyDown={onKeyDown}
      style={{ height }}
      className={`relative flex cursor-pointer touch-none items-center overflow-hidden rounded-full border border-amber-200/80 bg-black/[0.06] select-none outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] ${
        disabled ? "cursor-not-allowed opacity-45" : ""
      } ${className}`}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 rounded-full transition-[width] duration-75 ${fillClassName}`}
        style={{
          width: progress > 0 ? `calc(${progress * 100}% + ${(1 - progress) * (thumbSize + pad * 2)}px)` : 0,
          opacity: progress > 0 ? 0.9 : 0,
        }}
      />
      <span
        data-glass-slide="label"
        className="pointer-events-none relative z-10 w-full px-12 text-center text-sm font-bold text-brown"
      >
        {label}
      </span>
      <span
        aria-hidden="true"
        style={{
          width: thumbSize,
          height: thumbSize,
          top: pad,
          left: `calc(${pad}px + (100% - ${thumbSize + pad * 2}px) * ${progress})`,
        }}
        className="pointer-events-none absolute z-20 flex items-center justify-center rounded-full bg-white text-brown shadow-md transition-[left] duration-75"
      >
        {status === "pending" ? (
          <LoaderCircle className="size-4 animate-spin" />
        ) : status === "success" ? (
          <Check className="size-4 text-green-700" />
        ) : (
          icon ?? <ChevronRight className="size-4" />
        )}
      </span>
    </div>
  );
}

export default GlassSlideToConfirm;
