"use client";

import { useState } from "react";
import { LocateFixed } from "lucide-react";

export function PlaceLocationFields({ latitude, longitude }: {
  latitude?: number | null;
  longitude?: number | null;
}) {
  const [lat, setLat] = useState(String(latitude ?? ""));
  const [lng, setLng] = useState(String(longitude ?? ""));
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  function locate() {
    if (!navigator.geolocation) {
      setMessage("当前浏览器不支持定位，可以手动填写。");
      return;
    }
    setPending(true);
    setMessage("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLat(coords.latitude.toFixed(6));
        setLng(coords.longitude.toFixed(6));
        setPending(false);
        setMessage("已填入当前位置");
      },
      () => {
        setPending(false);
        setMessage("未能定位，可以重试或手动填写。");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <div className="space-y-2 text-xs text-muted">
      <button type="button" disabled={pending} onClick={locate}
        className="inline-flex min-h-10 items-center gap-2 rounded-full bg-amber-100 px-4 font-bold text-brown disabled:opacity-60">
        <LocateFixed className="size-4" />
        {pending ? "正在定位…" : "获取当前定位"}
      </button>
      <p role="status">{message}</p>
      <details>
        <summary className="cursor-pointer font-bold">手动修改经纬度（可选）</summary>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label>纬度<input name="latitude" type="number" min={-90} max={90} step="any" className="field"
            readOnly={pending} value={lat} onChange={(event) => setLat(event.target.value)} /></label>
          <label>经度<input name="longitude" type="number" min={-180} max={180} step="any" className="field"
            readOnly={pending} value={lng} onChange={(event) => setLng(event.target.value)} /></label>
        </div>
      </details>
    </div>
  );
}
