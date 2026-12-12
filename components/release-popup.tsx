"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { siteRelease } from "@/lib/site-release";
import { Sparkles, X } from "lucide-react";
import { acknowledgeReleaseAction } from "@/app/actions";
import type { ReleaseAnnouncement } from "@/types/database";
import { AnimatedDialog, closeAnimatedDialog } from "@/components/ui/animated-dialog";
import { NailongCompanion } from "@/components/nailong-companion";

const dismissed = new Set<string>();

export function UpdateNotice() {
  return <ReleasePopup release={siteRelease} userId="" manual />;
}

export function ReleasePopup({ release, userId, manual = false }: {
  release: ReleaseAnnouncement | null; userId: string; manual?: boolean;
}) {
  const [open, setOpen] = useState(Boolean(release));
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const bundled = release?.id === siteRelease.id;
  const storageKey = `jj-read:${userId}:${release?.id}`;
  useEffect(() => {
    if (!release || !open || manual || dialog.current?.open) return;
    if (bundled) {
      if (dismissed.has(storageKey)) return;
      try { if (localStorage.getItem(storageKey) === "yes") return; }
      catch { /* Use the in-memory receipt if storage is unavailable. */ }
    }
    dialog.current?.showModal();
  }, [release, open, bundled, manual, storageKey]);

  useEffect(() => {
    if (!release || manual) return;
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("couple-release-read");
    channel.onmessage = (event) => {
      if (event.data?.releaseId === release.id && event.data?.userId === userId) {
        void closeAnimatedDialog(dialog.current).then(() => setOpen(false));
      }
    };
    return () => channel.close();
  }, [release, userId, manual]);

  if (!release || !open) return null;
  function acknowledge() {
    if (!release || pending) return;
    if (manual) {
      void closeAnimatedDialog(dialog.current);
      return;
    }
    startTransition(async () => {
      try {
        if (bundled) {
          dismissed.add(storageKey);
          try { localStorage.setItem(storageKey, "yes"); } catch { /* Session only. */ }
        }
        const available = bundled || await acknowledgeReleaseAction(release.id);
        if (available && typeof BroadcastChannel !== "undefined") {
          const channel = new BroadcastChannel("couple-release-read");
          channel.postMessage({ releaseId: release.id, userId });
          channel.close();
        }
        await closeAnimatedDialog(dialog.current);
        setOpen(false);
        if (!bundled) router.refresh();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "保存已读状态失败，请重试。");
      }
    });
  }

  return <>
    {manual && <button className="release-link" type="button" aria-haspopup="dialog"
      onClick={() => dialog.current?.showModal()}>更新公告</button>}
    <AnimatedDialog ref={dialog} aria-labelledby="release-title" onCancel={(event) => {
      event.preventDefault();
      if (!release.is_forced) acknowledge();
    }} onClick={(event) => {
      if (event.target !== event.currentTarget) return;
      const box = event.currentTarget.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
        event.preventDefault();
        if (!release.is_forced) acknowledge();
      }
    }} className="release-notice text-brown">
        {!release.is_forced && (
          <button type="button" aria-label="关闭更新公告" onClick={acknowledge}
            disabled={pending} className="absolute right-4 top-4 rounded-full p-2 text-muted hover:bg-amber-50">
            <X className="size-5" />
          </button>
        )}
        <div className="release-heading">
          <NailongCompanion pose="cheer" className="size-20" />
          <div>
            <span><Sparkles size={15} /> v{release.version}</span>
            <h2 id="release-title">{release.title}</h2>
            {!bundled && release.published_at && <time>{new Date(release.published_at).toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai" })}</time>}
          </div>
        </div>
        <div className="release-text">{release.content}</div>
        {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
        <button type="button" onClick={acknowledge} disabled={pending}
          className="pill-button mt-5 w-full disabled:opacity-60">
          {pending ? "正在保存…" : "我知道了"}
        </button>
    </AnimatedDialog>
  </>;
}
