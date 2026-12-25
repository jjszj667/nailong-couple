"use client";

import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
  createAccordionController,
} from "@ui-sdk/react/accordion";
import { createContext, useContext, useState, type ComponentProps, type ReactNode } from "react";
import { ChevronDown, X } from "lucide-react";
import type { GlassOptics, GlassTempo } from "./glass-layer";

export { createAccordionController };

export type GlassAccordionVariant = "pills" | "tiles";

export type GlassAccordionProps = {
  children?: ReactNode;
  className?: string;
  variant?: GlassAccordionVariant;
  bounce?: boolean;
  tempo?: GlassTempo;
  tint?: number;
  blur?: number;
  optics?: GlassOptics;
} & Omit<ComponentProps<typeof Accordion>, "children" | "className" | "render">;

const AccordionCloseCtx = createContext<{ hasOpen: boolean; closeAll: () => void }>({
  hasOpen: false,
  closeAll: () => {},
});

export function GlassAccordion({
  children,
  className = "",
  value,
  defaultValue,
  onValueChange,
  ...rest
}: GlassAccordionProps) {
  const controlled = value !== undefined;
  const [internal, setInternal] = useState<string[]>(() =>
    Array.isArray(defaultValue) ? defaultValue.map(String) : [],
  );
  const active = controlled ? (Array.isArray(value) ? value.map(String) : []) : internal;

  const setNext = (next: string[]) => {
    if (!controlled) setInternal(next);
    onValueChange?.(next as never, undefined as never);
  };

  return (
    <AccordionCloseCtx.Provider value={{ hasOpen: active.length > 0, closeAll: () => setNext([]) }}>
      <Accordion
        value={active}
        onValueChange={(next) => setNext(Array.isArray(next) ? next.map(String) : [])}
        className={`relative ${className}`}
        {...rest}
      >
        {children}
      </Accordion>
    </AccordionCloseCtx.Provider>
  );
}

export function GlassAccordionList({
  children,
  className = "",
  ...rest
}: ComponentProps<"div">) {
  return (
    <div className={`space-y-2 ${className}`} {...rest}>
      {children}
    </div>
  );
}

export function GlassAccordionItem({
  children,
  className = "",
  ...rest
}: ComponentProps<typeof AccordionItem>) {
  return (
    <AccordionItem
      data-glass-ready=""
      className={`overflow-hidden rounded-3xl border border-amber-200/70 bg-white/75 backdrop-blur-md transition ${className}`}
      {...rest}
    >
      {children}
    </AccordionItem>
  );
}

export function GlassAccordionTrigger({
  children,
  className = "",
  ...rest
}: Omit<ComponentProps<typeof AccordionTrigger>, "children"> & { children?: ReactNode }) {
  return (
    <AccordionHeader className="m-0">
      <AccordionTrigger
        className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 px-4 py-2.5 text-left text-sm font-bold text-brown outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] ${className}`}
        {...rest}
      >
        <span>{children}</span>
        <ChevronDown className="size-4 shrink-0 text-muted transition-transform duration-200 [[aria-expanded=true]_&]:rotate-180" />
      </AccordionTrigger>
    </AccordionHeader>
  );
}

export function GlassAccordionContent({
  children,
  className = "",
  ...rest
}: ComponentProps<typeof AccordionPanel>) {
  return (
    <AccordionPanel
      data-glass-accordion-panel=""
      className={`border-t border-line/60 px-4 py-3.5 text-sm text-brown ${className}`}
      {...rest}
    >
      {children}
    </AccordionPanel>
  );
}

export function GlassAccordionClose({
  children,
  className = "",
  ...rest
}: ComponentProps<"button">) {
  const { hasOpen, closeAll } = useContext(AccordionCloseCtx);
  if (!hasOpen) return null;
  return (
    <button
      type="button"
      onClick={(event) => {
        rest.onClick?.(event);
        closeAll();
      }}
      className={`inline-flex size-8 cursor-pointer items-center justify-center rounded-full bg-white/85 text-muted shadow-xs hover:text-brown ${className}`}
      {...rest}
    >
      {children ?? <X className="size-4" />}
    </button>
  );
}
