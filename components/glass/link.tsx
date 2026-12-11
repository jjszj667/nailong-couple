"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";

// Build the child on the client so the glass button receives the Link itself, not an RSC slot.
export function GlassLink({ className = "", ...props }: ComponentProps<typeof Link>) {
  return <GlassButton asChild material="tinted" size="lg" className={`bg-brown text-white ${className}`}>
    <Link {...props} />
  </GlassButton>;
}
