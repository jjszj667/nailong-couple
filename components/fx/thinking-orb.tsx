"use client";

import { cn } from "@/lib/utils";

/**
 * 思考小球加载器（参照 Libraries.dev Thinking Orbs），用于替代静态转圈加载态。
 */
export function ThinkingOrb({
  label = "正在准备小屋…",
  size = "md",
  className,
}: {
  label?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dim =
    size === "sm"
      ? "size-8"
      : size === "lg"
        ? "size-16"
        : "size-12";

  return (
    <div
      className={cn("inline-flex items-center gap-3", className)}
      role="status"
      aria-live="polite"
    >
      <span className={cn("fx-orb-shell shrink-0", dim)} aria-hidden="true">
        <span className="fx-orb-ring absolute -inset-1.5 rounded-full" />
        <span className="fx-orb-core size-full" />
      </span>
      {label && (
        <span className="text-sm font-semibold text-muted">{label}</span>
      )}
    </div>
  );
}
