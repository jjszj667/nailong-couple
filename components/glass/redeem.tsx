"use client";

import { useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { GlassDialog, GlassDialogContent, GlassDialogDescription, GlassDialogTitle, GlassDialogClose, GlassDialogFooter } from "@/components/liquid-glass/glass-dialog";
import { GlassSlideToConfirm } from "@/components/liquid-glass/glass-slide-to-confirm";
import { GlassButton } from "@/components/liquid-glass/glass-button";

export function RedeemConfirm({ message, className, children }: { message: string; className?: string; children: ReactNode }) {
  const { pending } = useFormStatus();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const sent = useRef(false);
  function confirm() {
    const submitter = button.current;
    if (pending || sent.current || !submitter?.form || !open) return;
    sent.current = true;
    setOpen(false);
    submitter.form.requestSubmit(submitter);
  }
  return <>
    <GlassButton ref={button} size="lg" material="tinted" type="submit" className={`bg-brown text-white ${className ?? ""}`}
      aria-busy={pending} disabled={pending} onClick={event => {
        event.preventDefault();
        sent.current = false;
        setOpen(true);
      }}>{pending ? "正在提交…" : children}</GlassButton>
    <GlassDialog container={typeof document === "undefined" ? undefined : document.body} open={open} onOpenChange={setOpen}>
      <GlassDialogContent className="jj-redeem" aria-label="确认操作" tint={0.86}>
        <GlassDialogTitle>确认操作</GlassDialogTitle>
        <GlassDialogDescription className="jj-redeem-copy">{message}</GlassDialogDescription>
        <GlassSlideToConfirm className="w-full" fillClassName="bg-amber-300 text-brown" size="md"
          onConfirm={confirm} disabled={!open || pending} pendingLabel="提交中" successLabel="已确认" errorLabel="请重试">
          滑动申请兑换
        </GlassSlideToConfirm>
        <GlassDialogFooter>
          <GlassDialogClose>先不操作</GlassDialogClose>
          <button type="button" className="jj-confirm-text" disabled={pending} onClick={confirm}>确认继续</button>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  </>;
}
