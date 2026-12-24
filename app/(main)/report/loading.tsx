import { ThinkingOrb } from "@/components/fx/thinking-orb";

export default function ReportLoading() {
  return (
    <main className="page-shell py-8" aria-busy="true" aria-label="正在打开报备">
      <div className="mb-6 flex items-center justify-center">
        <ThinkingOrb label="正在加载报备记录…" size="md" />
      </div>
      <div className="niwa-skeleton mb-5 h-32" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="niwa-skeleton h-64" />
        <div className="niwa-skeleton h-64" />
      </div>
    </main>
  );
}
