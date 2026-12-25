"use client";

import { useEffect, useRef, useState } from "react";
import { siteRelease } from "@/lib/site-release";
import { Sparkles, X } from "lucide-react";
import type { ReleaseAnnouncement } from "@/types/database";
import { AnimatedDialog, closeAnimatedDialog } from "@/components/ui/animated-dialog";
import { NailongCompanion } from "@/components/nailong-companion";

const dismissed = new Set<string>();

export function UpdateNotice({ label = "更新公告", className = "release-link" }: { label?: string; className?: string }) {
  return <ReleasePopup release={siteRelease} userId="" manual label={label} className={className} />;
}

export function ReleasePopup({
  release,
  userId,
  manual = false,
  label = "更新公告",
  className = "release-link",
}: {
  release: ReleaseAnnouncement | null;
  userId: string;
  manual?: boolean;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(Boolean(release));
  const dialog = useRef<HTMLDialogElement>(null);
  const storageKey = `jj-read:${userId}:${release?.id}`;

  useEffect(() => {
    if (!release || !open || manual || dialog.current?.open) return;
    if (dismissed.has(storageKey)) return;
    try {
      if (localStorage.getItem(storageKey) === "yes") return;
    } catch {
      /* Use the in-memory receipt if storage is unavailable. */
    }
    dialog.current?.showModal();
  }, [release, open, manual, storageKey]);

  useEffect(() => {
    if (!release || manual || typeof BroadcastChannel === "undefined") return;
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
    if (!release) return;
    if (manual) {
      void closeAnimatedDialog(dialog.current);
      return;
    }
    dismissed.add(storageKey);
    try {
      localStorage.setItem(storageKey, "yes");
    } catch {
      /* Session only. */
    }
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel("couple-release-read");
      channel.postMessage({ releaseId: release.id, userId });
      channel.close();
    }
    void closeAnimatedDialog(dialog.current).then(() => setOpen(false));
  }

  return (
    <>
      {manual && (
        <button className={className} type="button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
          {label}
        </button>
      )}
      <AnimatedDialog
        ref={dialog}
        aria-labelledby="release-title"
        onCancel={(event) => {
          event.preventDefault();
          acknowledge();
        }}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const box = event.currentTarget.getBoundingClientRect();
          if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
            event.preventDefault();
            acknowledge();
          }
        }}
        className="release-notice text-brown"
      >
        <button
          type="button"
          aria-label="关闭更新公告"
          onClick={acknowledge}
          className="absolute right-4 top-4 rounded-full p-2 text-muted hover:bg-amber-50"
        >
          <X className="size-5" />
        </button>
        <div className="release-heading">
          <NailongCompanion pose="cheer" className="size-20" />
          <div>
            <span><Sparkles size={15} /> v{release.version}</span>
            <h2 id="release-title">{release.title}</h2>
          </div>
        </div>
        <div className="release-text">{release.content}</div>
        <button type="button" onClick={acknowledge} className="pill-button mt-5 w-full">
          我知道了
        </button>
      </AnimatedDialog>
    </>
  );
}
