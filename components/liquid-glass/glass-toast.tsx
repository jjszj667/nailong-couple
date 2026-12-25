"use client";

import {
  Toast,
  ToastAction,
  ToastClose,
  ToastDescription,
  ToastRegion,
  ToastTitle,
  type ToastData,
  type ToastItem,
  type ToastRegionProps,
} from "@ui-sdk/react/toast";
import type { ComponentProps, ReactNode } from "react";
import { CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import type { GlassOptics } from "./glass-layer";

export { createToaster, toast } from "@ui-sdk/react/toast";
export type { ToastData as GlassToastData } from "@ui-sdk/react/toast";

export type GlassToasterProps = {
  children?: (toast: ToastData<ReactNode>, item: ToastItem<ReactNode>) => ReactNode;
  gather?: boolean;
  offset?: number;
  title?: ReactNode;
  labels?: { less?: string; clear?: string };
  tint?: number;
  blur?: number;
  optics?: GlassOptics;
  className?: string;
} & Pick<
  ToastRegionProps,
  "toaster" | "side" | "align" | "maxVisible" | "expanded" | "shortcut" | "pendingAnnouncement" | "container" | "aria-label"
>;

export type GlassToastProps = {
  children?: ReactNode;
  icon?: ReactNode;
  className?: string;
} & Omit<ComponentProps<typeof Toast>, "children" | "className" | "render" | "style">;

export function GlassToast({ children, icon, className = "", ...rest }: GlassToastProps) {
  return (
    <Toast
      data-glass-ready=""
      className={`relative flex items-start gap-3 rounded-[22px] border border-amber-200/85 bg-[#fffdf7]/95 px-4 py-3 text-sm text-brown shadow-lg backdrop-blur-xl ${className}`}
      {...rest}
    >
      {icon !== null && (
        <span className="mt-0.5 shrink-0 text-nailong-deep">
          {icon ?? <CheckCircle2 className="size-4 text-green-700" />}
        </span>
      )}
      <div className="min-w-0 flex-1">
        {children ?? (
          <>
            <ToastTitle className="font-bold text-brown" />
            <ToastDescription className="mt-0.5 text-xs text-muted" />
            <ToastAction className="mt-2 inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-brown" />
          </>
        )}
      </div>
      <ToastClose
        aria-label="关闭通知"
        className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-black/5 hover:text-brown"
      >
        <X className="size-3.5" />
      </ToastClose>
    </Toast>
  );
}

export function GlassToaster({
  children,
  side = "top",
  align = "center",
  maxVisible = 2,
  gather: _gather,
  offset: _offset,
  title: _title,
  labels: _labels,
  tint: _tint,
  blur: _blur,
  optics: _optics,
  className = "",
  ...rest
}: GlassToasterProps) {
  void _gather;
  void _offset;
  void _title;
  void _labels;
  void _tint;
  void _blur;
  void _optics;
  const pos =
    side === "bottom"
      ? "bottom-4"
      : "top-4";
  const horiz =
    align === "start"
      ? "left-4"
      : align === "end"
        ? "right-4"
        : "left-1/2 -translate-x-1/2";

  return (
    <ToastRegion
      side={side}
      align={align}
      maxVisible={maxVisible}
      className={`fixed ${pos} ${horiz} z-[100] flex w-[min(22.5rem,calc(100vw-2rem))] flex-col gap-2 outline-none ${className}`}
      {...rest}
    >
      {(data: ToastData<ReactNode>, item: ToastItem<ReactNode>) => {
        if (children) return children(data, item);
        const typeIcon =
          data.type === "error" ? (
            <TriangleAlert className="size-4 text-red-600" />
          ) : data.type === "success" ? (
            <CheckCircle2 className="size-4 text-green-700" />
          ) : (
            <Info className="size-4 text-nailong-deep" />
          );
        return <GlassToast icon={typeIcon} />;
      }}
    </ToastRegion>
  );
}

export default GlassToaster;
