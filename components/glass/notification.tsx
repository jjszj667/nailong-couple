"use client";

import { useEffect, useRef } from "react";
import { toast } from "@/components/liquid-glass/glass-toast";

export function SuccessNotice({ message, receipt }: { message: string; receipt?: string }) {
  const previous = useRef<string | undefined>(undefined);
  useEffect(() => {
    const id = receipt || message;
    if (previous.current === id) return;
    previous.current = id;
    toast.success(message);
  }, [message, receipt]);
  return null;
}
