"use client";

import { startTransition, useActionState, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  Camera,
  Check,
  LocateFixed,
  MapPinOff,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  SwitchCamera,
  Upload,
  X,
} from "lucide-react";
import { submitReportAction, type SubmitReportState } from "@/app/actions";
import { BorderTrail } from "@/components/fx/border-trail";
import { RewardFeedback } from "@/components/motion/reward-feedback";
import { compressImage, formatImageBytes } from "@/lib/image-compression";
import { REPORT_TAGS } from "@/lib/report-tags";
import { cn } from "@/lib/utils";
import type { ReportTag } from "@/types/database";

type GeoState =
  | { status: "manual"; address: string }
  | { status: "idle" }
  | { status: "locating" }
  | { status: "ready"; latitude: number; longitude: number; accuracy: number }
  | { status: "error"; message: string };

export function ReportComposer({
  initialTodayReward,
  schemaMissing = false,
  admin = false,
}: {
  initialTodayReward: number;
  schemaMissing?: boolean;
  admin?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraMode, setCameraMode] = useState<"live" | "fallback">("live");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoMeta, setPhotoMeta] = useState<string>("");
  const [compressing, setCompressing] = useState(false);
  const [geo, setGeo] = useState<GeoState>({ status: "idle" });
  const [tag, setTag] = useState<ReportTag>("eating");
  const [note, setNote] = useState("");
  const [requestId, setRequestId] = useState<string>(() => crypto.randomUUID());
  const [showFeedback, setShowFeedback] = useState(false);

  const panel = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const modal = panel.current;
    if (!open || !modal) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modal.showModal();
    return () => {
      modal.close();
      document.body.style.overflow = previous;
    };
  }, [open]);

  const cameraEpoch = useRef(0);
  const locationEpoch = useRef(0);
  const photoEpoch = useRef(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const stopCamera = useCallback(() => {
    cameraEpoch.current++;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const clearPreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPhotoPreview(null);
    setPhotoFile(null);
    setPhotoMeta("");
  }, []);

  const [state, formAction, isPending] = useActionState<SubmitReportState, FormData>(
    async (prev, fd) => {
      const result = await submitReportAction(prev, fd);
      if (result?.ok) {
        stopCamera();
        setShowFeedback(true);
        setOpen(false);
        clearPreview();
        setNote("");
        setRequestId(crypto.randomUUID());
        router.refresh();
      }
      return result;
    },
    null,
  );

  const requestLocation = useCallback(() => {
    const epoch = ++locationEpoch.current;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeo({
        status: "error",
        message: "当前浏览器不支持定位，请使用支持定位的现代浏览器并在 HTTPS 下打开。",
      });
      return;
    }
    setGeo({ status: "locating" });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (epoch !== locationEpoch.current) return;
        setGeo({
          status: "ready",
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: Math.round(position.coords.accuracy),
        });
      },
      (err) => {
        if (epoch !== locationEpoch.current) return;
        const message =
          err.code === err.PERMISSION_DENIED
            ? "定位权限被拒绝，请在浏览器设置中允许本网站获取位置后再试。"
            : err.code === err.TIMEOUT
              ? "定位超时，请移至信号较好位置后点此重试。"
              : "暂时获取不到位置，请检查系统定位开关后重试。";
        setGeo({ status: "error", message });
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }, []);

  const startCamera = useCallback(
    async (mode: "environment" | "user") => {
      stopCamera();
      const epoch = cameraEpoch.current;
      setCameraError(null);
      setCameraMode("live");
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCameraMode("fallback");
        setCameraError("当前环境无法直接调用摄像头，可改用系统相机拍照。");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 1280 },
          },
          audio: false,
        });
        if (cameraEpoch.current !== epoch || !videoRef.current || document.hidden) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      } catch {
        if (epoch !== cameraEpoch.current) return;
        stopCamera();
        setCameraMode("fallback");
        setCameraError("未能打开实时摄像头（可能未授权或非 HTTPS 环境），可点击下方拍照或选图。");
      }
    },
    [stopCamera],
  );

  // Each request belongs to a mounted viewfinder. A late grant must never revive it.
  useEffect(() => {
    if (!open || photoPreview) return;
    const sync = () => {
      if (document.hidden) stopCamera();
      else void startCamera(facingMode);
    };
    const frame = requestAnimationFrame(sync);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pagehide", stopCamera);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pagehide", stopCamera);
      stopCamera();
    };
  }, [open, photoPreview, facingMode, startCamera, stopCamera]);

  useEffect(() => () => {
    photoEpoch.current++;
    locationEpoch.current++;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  async function processPhoto(rawFile: File) {
    const epoch = ++photoEpoch.current;
    setCompressing(true);
    try {
      const compressed = await compressImage(rawFile, "memory");
      if (epoch !== photoEpoch.current) return;
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      const url = URL.createObjectURL(compressed.file);
      previewUrlRef.current = url;
      setPhotoFile(compressed.file);
      setPhotoPreview(url);
      setPhotoMeta(
        `${formatImageBytes(compressed.originalBytes)} → ${formatImageBytes(compressed.compressedBytes)}`,
      );
      stopCamera();
    } catch {
      if (epoch === photoEpoch.current) setCameraError("照片处理失败，请重试。");
    } finally {
      if (epoch === photoEpoch.current) setCompressing(false);
    }
  }

  function handleShutter() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (facingMode === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const epoch = ++photoEpoch.current;
    canvas.toBlob(
      (blob) => {
        if (!blob || photoEpoch.current !== epoch) return;
        const file = new File([blob], `report-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        void processPhoto(file);
      },
      "image/jpeg",
      0.9,
    );
  }

  function handleRetake() {
    clearPreview();
  }

  function handleOpen() {
    setShowFeedback(false);
    setRequestId(crypto.randomUUID());
    setOpen(true);
    setGeo({ status: "manual", address: "" });
  }

  function handleFlipCamera() {
    const next = facingMode === "environment" ? "user" : "environment";
    setFacingMode(next);
    stopCamera();
  }

  function handleClose() {
    photoEpoch.current++;
    locationEpoch.current++;
    setCompressing(false);
    clearPreview();
    stopCamera();
    setOpen(false);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!photoFile || !canSubmit) return;
    const fd = new FormData();
    fd.set("image", photoFile);
    if (geo.status === "ready") {
      fd.set("latitude", String(geo.latitude));
      fd.set("longitude", String(geo.longitude));
      fd.set("accuracy", String(geo.accuracy));
    } else if (geo.status === "manual") {
      fd.set("manual_address", geo.address.trim());
    }
    fd.set("tag", tag);
    fd.set("note", note.trim());
    fd.set("request_id", requestId);
    startTransition(() => {
      formAction(fd);
    });
  }

  const hasLocation = geo.status === "ready" || (geo.status === "manual" && geo.address.trim().length > 0);
  const canSubmit = Boolean(photoFile && hasLocation && !compressing && !isPending && !schemaMissing);
  const currentTodayReward = state?.ok && state.todayTotal !== undefined ? state.todayTotal : initialTodayReward;

  return (
    <div className="mb-6">
      <div className="relative flex flex-col items-center gap-3 rounded-3xl border border-amber-200/80 bg-white/80 p-5 shadow-[0_14px_38px_rgba(122,82,24,0.1)] backdrop-blur-md sm:flex-row sm:justify-between sm:p-6">
        <div className="text-center sm:text-left">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100/90 px-3 py-1 text-xs font-bold text-nailong-deep">
            <Sparkles className="size-3.5" />
            {admin ? "管理员报备不计奖励" : currentTodayReward >= 10 ? "今日奖励已满 · 10 / 10" : `每次 +2 奶龙币 · 今日 ${currentTodayReward} / 10`}
          </div>
          <p className="mt-2 text-sm text-muted">
            拍张此刻的照片带上位置，让 TA 随时放心。
          </p>
        </div>

        <motion.button
          type="button"
          onClick={handleOpen}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.95 }}
          data-ripple=""
          className="report-cta-btn group relative inline-flex min-h-14 items-center justify-center gap-2.5 overflow-hidden rounded-full bg-gradient-to-r from-[#ffcf40] via-[#ffb74d] to-[#ff8fa3] px-7 py-3.5 text-base font-black text-[#462909] shadow-[0_10px_28px_rgba(255,158,68,0.42)]"
        >
          <span
            aria-hidden="true"
            className="report-cta-ring pointer-events-none absolute -inset-1 rounded-full opacity-75"
          />
          <BorderTrail size={72} duration={3.2} />
          <Camera className="relative z-10 size-5 transition-transform duration-300 group-hover:rotate-[-8deg] group-hover:scale-110" />
          <span className="relative z-10">立即拍照报备</span>
        </motion.button>
      </div>

      {showFeedback && state?.ok && (
        <div className="mt-4">
          <RewardFeedback
            kind="report"
            admin={admin}
            amount={state.reward}
            receipt={state.receipt}
          />
        </div>
      )}

      {open && createPortal(<dialog
        ref={panel}
        aria-label="拍照报备"
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-transparent"
        onCancel={event => {
          event.preventDefault();
          if (!isPending) handleClose();
        }}
      >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-[70] flex items-end justify-center bg-black/65 p-0 backdrop-blur-md sm:items-center sm:p-4"
            data-glass-skip=""
          >
            <motion.div
              initial={{ y: 48, scale: 0.96, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              exit={{ y: 36, scale: 0.96, opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 28 }}
              className="flex max-h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[30px] border border-white/50 bg-[#fffdf7] shadow-2xl sm:rounded-[30px]"
            >
              <div className="flex items-center justify-between border-b border-amber-100 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-full bg-amber-100 text-nailong-deep">
                    <Camera className="size-4" />
                  </span>
                  <h2 className="text-base font-black text-brown">现在在哪里？</h2>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleClose}
                  aria-label="关闭报备面板"
                  className="flex size-9 items-center justify-center rounded-full bg-stone-100 text-stone-600 hover:bg-stone-200"
                >
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                {/* 定位状态条 */}
                <div
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold",
                    geo.status === "ready"
                      ? "border-emerald-200 bg-emerald-50/90 text-emerald-800"
                      : geo.status === "error"
                        ? "border-red-200 bg-red-50/90 text-red-700"
                        : "border-amber-200 bg-amber-50/80 text-amber-900",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {geo.status === "error" ? (
                      <MapPinOff className="size-4 shrink-0" />
                    ) : (
                      <LocateFixed
                        className={cn("size-4 shrink-0", geo.status === "locating" && "animate-spin")}
                      />
                    )}
                    <span className="leading-5">
                      {geo.status === "locating" && "正在获取当前位置…"}
                      {geo.status === "ready" && `将发送坐标 · 精度约 ±${geo.accuracy}m`}
                      {geo.status === "error" && geo.message}
                      {geo.status === "idle" && "等待定位…"}
                      {geo.status === "manual" && "手动填写地点，不发送坐标"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={requestLocation}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-bold text-brown shadow-xs"
                  >
                    <RefreshCw className="size-3" />
                    {geo.status === "manual" ? "使用定位" : "重新定位"}
                  </button>
                </div>

                {geo.status === "manual" ? (
                  <input
                    className="field"
                    name="manual_address"
                    aria-label="地点名称"
                    placeholder="地点名称，如家里、公司"
                    required
                    maxLength={200}
                    value={geo.address}
                    onChange={(event) => setGeo({ status: "manual", address: event.target.value })}
                  />
                ) : (
                  <button
                    type="button"
                    className="min-h-10 text-sm font-bold text-nailong-deep"
                    onClick={() => {
                      locationEpoch.current++;
                      setGeo({ status: "manual", address: "" });
                    }}
                  >
                    只发地名，不发坐标
                  </button>
                )}

                {/* 取景器 / 预览 */}
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl border border-amber-200/70 bg-stone-950">
                  {photoPreview ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photoPreview}
                        alt="报备照片预览"
                        className="size-full object-cover"
                      />
                      <div className="absolute inset-x-3 bottom-3 flex items-center justify-between">
                        <span className="rounded-full bg-black/55 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                          {photoMeta || "已就绪"}
                        </span>
                        <button
                          type="button"
                          onClick={handleRetake}
                          className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-bold text-brown shadow-md"
                        >
                          <RotateCcw className="size-3.5" />
                          重拍
                        </button>
                      </div>
                    </>
                  ) : cameraMode === "live" ? (
                    <>
                      <video
                        data-glass-skip=""
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className={cn(
                          "size-full object-cover",
                          facingMode === "user" && "scale-x-[-1]",
                        )}
                      />
                      <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-5">
                        <label
                          className="flex size-10 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md"
                          title="从系统相机或相册选取"
                        >
                          <Upload className="size-4" />
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(e) => {
                              const picked = e.target.files?.[0];
                              if (picked) void processPhoto(picked);
                            }}
                          />
                        </label>
                        <motion.button
                          type="button"
                          onClick={handleShutter}
                          whileTap={{ scale: 0.88 }}
                          aria-label="拍照"
                          className="flex size-16 items-center justify-center rounded-full border-4 border-white bg-white/25 p-1 shadow-lg backdrop-blur-xs"
                        >
                          <span className="size-full rounded-full bg-white" />
                        </motion.button>
                        <button
                          type="button"
                          onClick={handleFlipCamera}
                          aria-label="切换前后摄像头"
                          className="flex size-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md"
                        >
                          <SwitchCamera className="size-4" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex size-full flex-col items-center justify-center gap-3 p-5 text-center text-white">
                      <Camera className="size-10 text-amber-300" />
                      <p className="text-xs leading-5 text-white/80">
                        {cameraError || "点下方按钮打开系统相机拍照"}
                      </p>
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-nailong px-5 py-2.5 text-sm font-black text-brown shadow-md">
                        <Camera className="size-4" />
                        拍照 / 选择照片
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => {
                            const picked = e.target.files?.[0];
                            if (picked) void processPhoto(picked);
                          }}
                        />
                      </label>
                    </div>
                  )}

                  {compressing && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-xs font-bold text-white backdrop-blur-xs">
                      正在压缩照片…
                    </div>
                  )}
                </div>

                {/* 状态标签 */}
                <div>
                  <span className="mb-2 block text-xs font-bold text-muted">此刻状态</span>
                  <div className="flex flex-wrap gap-2">
                    {REPORT_TAGS.map((item) => {
                      const active = tag === item.value;
                      return (
                        <motion.button
                          key={item.value}
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          onClick={() => setTag(item.value)}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors",
                            active
                              ? "border-amber-400 bg-nailong text-brown shadow-xs"
                              : "border-amber-200/70 bg-white text-muted hover:border-amber-300",
                          )}
                        >
                          <span>{item.emoji}</span>
                          <span>{item.label}</span>
                          {active && <Check className="size-3" />}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* 一句话备注 */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="report-note" className="text-xs font-bold text-muted">
                      一句话备注（可选）
                    </label>
                    <span className="text-[11px] text-muted">{note.length}/140</span>
                  </div>
                  <textarea
                    id="report-note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={140}
                    rows={2}
                    placeholder="比如：刚下地铁准备买杯奶茶～"
                    className="field min-h-16 resize-none text-sm"
                  />
                </div>

                {state && !state.ok && (
                  <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700">
                    {state.message}
                  </p>
                )}

                {schemaMissing && (
                  <p role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900">
                    报备功能暂不可用，请稍后再试。
                  </p>
                )}

                <button
                  type="submit"
                  disabled={!canSubmit}
                  data-ripple=""
                  className="submit-button flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#ffcf40] to-[#ffb13b] py-3.5 text-sm font-black text-brown shadow-md disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="size-4" />
                  {isPending
                    ? "正在上传报备…"
                    : !hasLocation
                      ? geo.status === "manual" ? "请填写地点" : "请定位或手动填写地点"
                      : !photoFile
                        ? "请先拍一张照片"
                        : "发送报备"}
                </button>
              </form>
            </motion.div>
          </motion.div>
      </dialog>, document.body)}
    </div>
  );
}
