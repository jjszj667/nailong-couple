import { FeatureHero } from "@/components/feature-hero";
import { InViewItem, InViewStagger } from "@/components/fx/in-view-stagger";
import { TextEffect } from "@/components/fx/text-effect";
import Link from "next/link";
import { ArrowRight, ReceiptText } from "lucide-react";
import { getOrders } from "@/lib/data";
import { formatDate } from "@/lib/utils";
import { Coin } from "@/components/ui/coin";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Flash } from "@/components/ui/flash";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "我的兑换" };

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const [orders, flash] = await Promise.all([getOrders(), searchParams]);
  return (
    <main data-feature="orders" className="page-shell feature-page py-7 sm:py-10">
      <FeatureHero feature="orders"><h1><TextEffect preset="blur">我的兑换</TextEffect></h1></FeatureHero>
      <Flash {...flash} />
      {orders.length ? (
        <InViewStagger className="space-y-3">
          {orders.map((order) => (
            <InViewItem key={order.id}>
              <Link href={`/orders/${order.id}`} className="block">
                <Card interactive className="mb-3 flex items-center gap-4 p-4 transition hover:-translate-y-0.5">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-nailong-deep">
                    <ReceiptText className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate font-bold text-brown">
                        {order.product_name_snapshot}
                      </h2>
                      <StatusBadge status={order.status} context="life" />
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      申请于 {formatDate(order.created_at, true)}
                    </p>
                  </div>
                  <Coin value={order.price_snapshot} className="shrink-0 text-sm" />
                  <ArrowRight className="size-4 shrink-0 text-muted" />
                </Card>
              </Link>
            </InViewItem>
          ))}
        </InViewStagger>
      ) : (
        <EmptyState icon={ReceiptText} title="还没有兑换过东西" description="看到喜欢的奖励时再来。" size="lg" action={<Link href="/shop" className="pill-button">去商店看看</Link>} />
      )}
    </main>
  );
}
