"use client";

import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { cn } from "@/lib/utils";

export function SubmitButton({
  children,
  pendingText = "正在送出…",
  className,
  name,
  value,
}: {
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <GlassButton size="lg" material="tinted" pull={false}
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      aria-busy={pending}
      className={cn("jj-submit bg-brown text-white", pending && "button-pending", className)}
    >
      {pending ? <><LoaderCircle className="size-4 animate-spin" />{pendingText}</> : children}
    </GlassButton>
  );
}
