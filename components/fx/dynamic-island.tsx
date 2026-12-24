"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, CheckCircle2, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * 药丸形动态岛顶部提示（参照 Cult UI Dynamic Island），支持从紧凑态弹簧展开。
 */
export function DynamicIsland({
  open,
  tone = "success",
  title,
  subtitle,
  icon,
  action,
  durationMs = 5000,
  onClose,
}: {
  open: boolean;
  tone?: "success" | "error" | "info";
  title: string;
  subtitle?: string | null;
  icon?: ReactNode;
  action?: ReactNode;
  durationMs?: number;
  onClose?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!open) return;
    const expandTimer = window.setTimeout(() => setExpanded(true), 70);
    const closeTimer =
      durationMs > 0 && onClose
        ? window.setTimeout(() => onClose(), durationMs)
        : undefined;
    return () => {
      window.clearTimeout(expandTimer);
      if (closeTimer) window.clearTimeout(closeTimer);
      setExpanded(false);
    };
  }, [open, durationMs, onClose]);

  const badgeTone =
    tone === "error"
      ? "bg-red-500 text-white"
      : tone === "info"
        ? "bg-gradient-to-br from-[#ffcf40] to-[#ff8fa3] text-[#462909]"
        : "bg-emerald-400 text-emerald-950";

  const DefaultIcon =
    tone === "error" ? AlertCircle : tone === "info" ? Sparkles : CheckCircle2;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[85] flex justify-center px-3">
      <AnimatePresence>
        {open && (
          <motion.div
            layout
            role={tone === "error" ? "alert" : "status"}
            initial={{ y: -28, scale: 0.72, opacity: 0, filter: "blur(6px)" }}
            animate={{
              y: 0,
              scale: 1,
              opacity: 1,
              filter: "blur(0px)",
            }}
            exit={{ y: -24, scale: 0.8, opacity: 0, filter: "blur(5px)" }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            className={cn(
              "pointer-events-auto flex items-center gap-2.5 overflow-hidden rounded-full border border-white/25 bg-[#241b11]/92 py-2 pl-2.5 pr-2.5 text-white shadow-[0_14px_38px_rgba(24,16,6,0.34)] backdrop-blur-xl",
              expanded ? "max-w-sm" : "max-w-[52px]",
            )}
          >
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full shadow-xs",
                badgeTone,
              )}
            >
              {icon ?? <DefaultIcon className="size-4" />}
            </span>
            {expanded && (
              <motion.div
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.18 }}
                className="min-w-0 flex-1 pr-1"
              >
                <p className="truncate text-xs font-extrabold">{title}</p>
                {subtitle && (
                  <p className="truncate text-[11px] text-white/75">{subtitle}</p>
                )}
              </motion.div>
            )}
            {expanded && action}
            {expanded && onClose && (
              <button
                type="button"
                aria-label="关闭提示"
                onClick={onClose}
                className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"
              >
                <X className="size-3.5" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
