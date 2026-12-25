"use client";

import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
  type AlertDialogProps,
} from "@ui-sdk/react/alert-dialog";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  type DialogProps,
} from "@ui-sdk/react/dialog";
import {
  Children,
  createContext,
  useContext,
  type ComponentProps,
  type CSSProperties,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from "react";
import { GlassButton, type GlassButtonProps } from "./glass-button";
import type { GlassOptics } from "./glass-layer";

export { createAlertDialogController, createConfirm } from "@ui-sdk/react/alert-dialog";
export { createDialogController } from "@ui-sdk/react/dialog";

export type GlassDialogProps =
  | (Omit<DialogProps, "presentation"> & { alert?: false })
  | (AlertDialogProps & { alert: true });

export type GlassDialogTriggerProps = {
  children?: ReactNode;
  asChild?: boolean;
  className?: string;
} & Pick<GlassButtonProps, "material" | "size" | "icon" | "iconPosition" | "tint" | "pull"> &
  Omit<ComponentProps<typeof DialogTrigger>, "children" | "className" | "render">;

export type GlassDialogContentProps = {
  children?: ReactNode;
  className?: string;
  dim?: number;
  tint?: number;
  blur?: number;
  optics?: GlassOptics;
} & Omit<ComponentProps<typeof DialogContent>, "children" | "className" | "render">;

export type GlassDialogCloseProps = {
  variant?: "quiet" | "solid" | "destructive";
  className?: string;
} & Omit<ComponentProps<typeof DialogClose>, "className" | "render">;

const AlertCtx = createContext(false);

export function GlassDialog(props: GlassDialogProps) {
  if (props.alert) {
    const { alert, ...rest } = props;
    void alert;
    return (
      <AlertCtx.Provider value={true}>
        <AlertDialog {...rest} />
      </AlertCtx.Provider>
    );
  }
  const { alert, ...rest } = props;
  void alert;
  return (
    <AlertCtx.Provider value={false}>
      <Dialog {...rest} />
    </AlertCtx.Provider>
  );
}

export function GlassDialogTrigger({
  children,
  asChild = false,
  material,
  size,
  icon,
  iconPosition,
  tint,
  pull,
  className = "",
  ...rest
}: GlassDialogTriggerProps) {
  const isAlert = useContext(AlertCtx);
  const rendered = asChild ? (
    (Children.only(children) as ReactElement)
  ) : (
    <GlassButton
      material={material}
      size={size}
      icon={icon}
      iconPosition={iconPosition}
      tint={tint}
      pull={pull}
      className={className}
    >
      {children}
    </GlassButton>
  );
  if (isAlert) {
    const { controller: _ignored, ...alertRest } = rest;
    void _ignored;
    return <AlertDialogTrigger render={rendered} {...alertRest} />;
  }
  return <DialogTrigger render={rendered} {...rest} />;
}

export function GlassDialogContent({
  children,
  className = "",
  dim = 0.32,
  tint = 0.88,
  blur = 16,
  ...rest
}: GlassDialogContentProps) {
  const isAlert = useContext(AlertCtx);
  const BackdropComp = isAlert ? AlertDialogBackdrop : DialogBackdrop;
  const ContentComp = isAlert ? AlertDialogContent : DialogContent;
  const corners = /(^|\s)!?rounded-/.test(className) ? "" : "rounded-[32px]";
  const style: CSSProperties = {
    backgroundColor: `rgba(255, 253, 245, ${Math.min(1, Math.max(0, tint))})`,
    backdropFilter: `blur(${Math.max(0, blur)}px) saturate(1.45)`,
  };

  return (
    <>
      <BackdropComp
        className="fixed inset-0 z-[80] transition-opacity duration-200"
        style={{
          backgroundColor: `rgba(45, 34, 22, ${Math.min(1, Math.max(0, dim))})`,
          backdropFilter: "blur(5px)",
        }}
      />
      <ContentComp
        data-glass-host=""
        data-glass-ready=""
        style={style}
        className={`fixed top-1/2 left-1/2 z-[85] w-[min(28rem,calc(100vw-1.5rem))] -translate-x-1/2 -translate-y-1/2 border border-white/80 p-5 text-brown shadow-2xl outline-none ${corners} ${className}`}
        {...rest}
      >
        {children}
      </ContentComp>
    </>
  );
}

export function GlassDialogTitle({
  className = "",
  ...rest
}: ComponentProps<typeof DialogTitle>) {
  const isAlert = useContext(AlertCtx);
  const Comp = isAlert ? AlertDialogTitle : DialogTitle;
  return <Comp className={`text-lg font-black text-brown ${className}`} {...rest} />;
}

export function GlassDialogDescription({
  className = "",
  ...rest
}: ComponentProps<typeof DialogDescription>) {
  const isAlert = useContext(AlertCtx);
  const Comp = isAlert ? AlertDialogDescription : DialogDescription;
  return <Comp className={`mt-2 text-sm leading-6 text-muted ${className}`} {...rest} />;
}

export function GlassDialogFooter({
  className = "",
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={`mt-5 flex flex-wrap items-center justify-end gap-2.5 ${className}`} {...rest} />;
}

export function GlassDialogClose({
  variant = "quiet",
  className = "",
  ...rest
}: GlassDialogCloseProps) {
  const isAlert = useContext(AlertCtx);
  const Comp = isAlert ? AlertDialogClose : DialogClose;
  const tones = {
    quiet: "bg-stone-100/90 text-brown hover:bg-stone-200/90",
    solid: "bg-brown text-white hover:opacity-95",
    destructive: "bg-red-50 text-red-600 hover:bg-red-100",
  };
  return (
    <Comp
      className={`inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-full px-4 py-2 text-sm font-bold transition outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] ${tones[variant]} ${className}`}
      {...rest}
    />
  );
}
