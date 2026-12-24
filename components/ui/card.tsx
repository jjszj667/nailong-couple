import type { HTMLAttributes } from "react";
import { TiltCard } from "@/components/fx/tilt-card";
import { cn } from "@/lib/utils";

export function Card({
  className,
  interactive = false,
  ...props
}: HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  if (interactive) {
    return (
      <TiltCard className={cn("soft-card p-5 sm:p-6", className)} {...props} />
    );
  }
  return <div className={cn("soft-card p-5 sm:p-6", className)} {...props} />;
}
