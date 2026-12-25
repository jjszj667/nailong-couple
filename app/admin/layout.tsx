import { RouteCompanion } from "@/components/nailong-companion";
import { PageMotion } from "@/components/page-motion";
import { PushDeviceGuard } from "@/components/push-settings-card";
import { requireAdmin } from "@/lib/auth";
import { AdminNav } from "@/components/layout/admin-nav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireAdmin();
  return <div className="admin-area min-h-screen"><PushDeviceGuard userId={profile.id} /><div className="page-shell py-5 sm:py-8"><div className="admin-heading mb-6"><RouteCompanion className="size-20" /><div><h1 className="mt-1 text-2xl font-black text-brown">奶龙管理后台</h1></div></div><div className="grid gap-6 lg:grid-cols-[auto_1fr]"><AdminNav /><main className="min-w-0"><PageMotion>{children}</PageMotion></main></div></div></div>;
}
