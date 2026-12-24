"use client";

import dynamic from "next/dynamic";

const DynamicReportMapInner = dynamic(
  () => import("@/components/report/report-map-inner").then((mod) => mod.ReportMapInner),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-44 w-full items-center justify-center rounded-2xl border border-amber-200/70 bg-amber-50/50 text-xs text-muted">
        正在准备地图…
      </div>
    ),
  },
);

export const hasAmapClientKey = Boolean(process.env.NEXT_PUBLIC_AMAP_KEY?.trim());

export function ReportMap({
  latitude,
  longitude,
  label,
}: {
  latitude: number;
  longitude: number;
  label?: string;
}) {
  if (!hasAmapClientKey) return null;
  return <DynamicReportMapInner latitude={latitude} longitude={longitude} label={label} />;
}
