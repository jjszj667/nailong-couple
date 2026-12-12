"use client";

import { useState, type ReactNode } from "react";
import { Plus, X } from "lucide-react";
import { GlassDialog, GlassDialogContent, GlassDialogTitle } from "@/components/liquid-glass/glass-dialog";
import { GlassButton } from "@/components/liquid-glass/glass-button";

export function CollectionEditor({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <>
    <GlassButton material="tinted" className="bg-brown" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Plus size={16} />{title}
    </GlassButton>
    <GlassDialog open={open} onOpenChange={setOpen}>
      <GlassDialogContent aria-label={title} className="jj-event-dialog" tint={0.89}>
        <div className="jj-event-body collection-editor">
          <div className="more-title">
            <GlassDialogTitle>{title}</GlassDialogTitle>
            <button type="button" aria-label={`关闭${title}`} onClick={() => setOpen(false)}><X size={20} /></button>
          </div>
          {children}
        </div>
      </GlassDialogContent>
    </GlassDialog>
  </>;
}
