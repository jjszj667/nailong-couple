"use client";

import { NailongCompanion } from "@/components/nailong-companion";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, LoaderCircle } from "lucide-react";
import { compressImage, formatImageBytes } from "@/lib/image-compression";

export function MultiImagePicker() {
  const [previews, setPreviews] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      previews.forEach((preview) => URL.revokeObjectURL(preview));
    },
    [previews],
  );

  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form || !processing) return;
    const block = (event: SubmitEvent) => {
      event.preventDefault();
      window.alert("照片还在处理中，请稍等一下。");
    };
    form.addEventListener("submit", block);
    return () => form.removeEventListener("submit", block);
  }, [processing]);

  return (
    <label data-processing={processing} data-ready={Boolean(previews.length)} aria-busy={processing} className="upload-zone block cursor-pointer rounded-3xl border-2 border-dashed border-line bg-white/70 p-3 transition hover:border-nailong-deep">
      {previews.length ? (
        <span className="grid grid-cols-3 gap-2">
          {previews.map((preview, index) => (
            // Blob previews are local-only and do not need Next image optimization.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={preview}
              src={preview}
              alt={`待上传照片 ${index + 1}`}
              className="aspect-square w-full rounded-2xl object-cover"
            />
          ))}
        </span>
      ) : (
        <span className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-2xl bg-amber-50 text-center text-muted">
          <NailongCompanion pose="camera" className="upload-character" />
          <span className="font-bold text-brown">选择 1～9 张生活照片</span>
          <span className="text-xs">支持手机照片，一次最多 9 张</span>
        </span>
      )}
      {status && <span role="status" className="mt-3 flex items-center justify-center gap-2 text-xs font-bold text-nailong-deep">{processing ? <LoaderCircle className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}{status}</span>}
      {error && <span className="mt-3 block text-center text-xs font-bold text-red-600">{error}</span>}
      <input
        ref={inputRef}
        name="images"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
        disabled={processing}
        multiple
        required
        className="sr-only"
        onChange={async (event) => {
          const input = event.currentTarget;
          previews.forEach((preview) => URL.revokeObjectURL(preview));
          const files = Array.from(input.files ?? []).slice(0, 9);
          if ((input.files?.length ?? 0) > 9) {
            input.value = "";
            setPreviews([]);
            window.alert("每次最多选择 9 张照片。");
            return;
          }
          input.value = "";
          setPreviews([]);
          setError(null);
          setProcessing(true);
          setStatus(`正在处理 1/${files.length}…`);
          try {
            const compressed = [];
            let remaining = 4 * 1024 * 1024;
            for (let index = 0; index < files.length; index += 1) {
              setStatus(`正在处理 ${index + 1}/${files.length}…`);
              const image = await compressImage(files[index], "memory", Math.floor(remaining / (files.length - index)));
              remaining -= image.file.size;
              compressed.push(image);
            }
            const transfer = new DataTransfer();
            compressed.forEach((item) => transfer.items.add(item.file));
            input.files = transfer.files;
            setPreviews(compressed.map((item) => URL.createObjectURL(item.file)));
            setProcessing(false);
            const before = compressed.reduce((sum, item) => sum + item.originalBytes, 0);
            const after = compressed.reduce((sum, item) => sum + item.compressedBytes, 0);
            setStatus(`处理完成：${formatImageBytes(before)} → ${formatImageBytes(after)}`);
            window.setTimeout(() => setStatus(null), 2200);
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : "图片处理失败，请重试。");
            setProcessing(false);
            setStatus(null);
          }
        }}
      />
    </label>
  );
}
