"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { AnimatedDialog, closeAnimatedDialog } from "@/components/ui/animated-dialog";
import { MediaImage } from "@/components/ui/media-image";

type Print = { src: string; caption: string; date: string };

export function GlassAlbum({ photos, children }: { photos: Print[]; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [index, setIndex] = useState<number | null>(null);
  const photo = index == null ? null : photos[index];
  useEffect(() => {
    if (photo && !dialog.current?.open) dialog.current?.showModal();
  }, [photo]);
  function move(step: number) {
    setIndex(value => ((value ?? 0) + step + photos.length) % photos.length);
  }
  return (
    <div className="album" onClick={event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest<HTMLAnchorElement>("a[data-photo]");
      if (!link || !dialog.current?.showModal) return;
      const next = Number(link.dataset.photo);
      if (!photos[next]?.src) return;
      event.preventDefault();
      setIndex(next);
    }}>
      {children}
      <AnimatedDialog ref={dialog} className="album-viewer" onClose={() => setIndex(null)} aria-label="回忆大图" onKeyDown={event => {
        if (event.key === "ArrowLeft") move(-1);
        if (event.key === "ArrowRight") move(1);
      }}>
        {photo && index != null && <>
          <div className="album-bar">
            <a aria-label="在新窗口查看原图" href={photo.src} target="_blank" rel="noreferrer"><ArrowUpRight /></a>
            <span aria-live="polite">{index + 1} / {photos.length}</span>
            <button type="button" aria-label="关闭大图" onClick={() => void closeAnimatedDialog(dialog.current)}><X /></button>
          </div>
          <div className="album-slide" onPointerDown={event => {
            if (!event.isPrimary) { start.current = null; return; }
            start.current = { x: event.clientX, y: event.clientY };
            event.currentTarget.setPointerCapture(event.pointerId);
          }} onPointerCancel={() => { start.current = null; }} onPointerUp={event => {
            const down = start.current;
            start.current = null;
            if (!down) return;
            const x = event.clientX - down.x;
            if (Math.abs(x) > Math.max(48, Math.abs(event.clientY - down.y))) move(x < 0 ? 1 : -1);
          }}>
            <MediaImage key={photo.src} src={photo.src} className="size-full object-contain" alt={photo.caption} />
          </div>
          <div className="album-bar">
            <button type="button" aria-label="上一张" disabled={photos.length < 2} onClick={() => move(-1)}><ChevronLeft /></button>
            <div><p>{photo.caption}</p><small>{photo.date}</small></div>
            <button type="button" aria-label="下一张" disabled={photos.length < 2} onClick={() => move(1)}><ChevronRight /></button>
          </div>
        </>}
      </AnimatedDialog>
    </div>
  );
}
