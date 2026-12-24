import { ThinkingOrb } from "@/components/fx/thinking-orb";

export default function AdminLoading() {
  return (
    <div aria-label="管理数据加载中" aria-busy="true" className="space-y-5">
      <div className="flex justify-center py-2">
        <ThinkingOrb label="正在加载管理数据…" size="sm" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="niwa-skeleton h-32" />
        <div className="niwa-skeleton h-32" />
        <div className="niwa-skeleton h-56 sm:col-span-2" />
      </div>
    </div>
  );
}
