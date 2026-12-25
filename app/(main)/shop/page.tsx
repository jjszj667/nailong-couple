import { FeatureHero } from "@/components/feature-hero";
import { InViewItem, InViewStagger } from "@/components/fx/in-view-stagger";
import { TextEffect } from "@/components/fx/text-effect";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Gift, Heart, ReceiptText, ShoppingBag } from "lucide-react";
import { getShopData } from "@/lib/data";
import { requireUser } from "@/lib/auth";
import { getPublicImageUrl } from "@/lib/utils";
import { Coin } from "@/components/ui/coin";
import { Card } from "@/components/ui/card";
import { MediaImage } from "@/components/ui/media-image";
import { StatusBadge } from "@/components/ui/status-badge";
import { Flash } from "@/components/ui/flash";
import { EmptyState } from "@/components/ui/empty-state";
import { SharedVisual } from "@/components/motion/route-transition";

export const metadata = { title: "奖励商城" };

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { profile } = await requireUser();
  if (profile.role === "admin") redirect("/admin/products");
  const [data, flash] = await Promise.all([getShopData(), searchParams]);
  const balance = data.wallet?.available_balance ?? 0;
  return (
    <main data-feature="shop" className="page-shell feature-page py-7 sm:py-10">
      <FeatureHero feature="shop"><h1><TextEffect preset="blur">快乐商店</TextEffect></h1><div className="shop-balance">可用 <Coin value={balance} /></div></FeatureHero>
      <Flash error={flash.error} />
      <nav className="mb-5 grid grid-cols-2 gap-3 text-sm font-bold" aria-label="我的兑换与愿望">
        <Link href="/orders" className="soft-card flex min-h-12 items-center justify-center gap-2">
          <ReceiptText size={18} />我的兑换与惊喜
        </Link>
        <Link href="/wishes" className="soft-card flex min-h-12 items-center justify-center gap-2">
          <Heart size={18} />愿望清单
        </Link>
      </nav>
      {data.products.length ? (
        <InViewStagger className="shop-grid grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.products.map((product) => {
            const short = Math.max(0, product.price - balance);
            return (
              <InViewItem key={product.id}>
                <Link
                  href={`/shop/${product.id}`}
                  transitionTypes={["nav-forward"]}
                  className="group block h-full"
                >
                  <Card interactive className="shop-product h-full overflow-hidden p-3">
                  <div className="relative">
                    <SharedVisual name={`product-${product.id}`}><MediaImage
                      src={getPublicImageUrl(
                        "product-images",
                        product.image_url,
                      )}
                      alt={product.name}
                      className="aspect-[4/3] w-full rounded-[1.35rem]"
                    /></SharedVisual>
                    {product.is_featured && (
                      <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-bold text-orange shadow-sm">
                        推荐
                      </span>
                    )}
                    {product.product_type === "mystery" && (
                      <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-brown/90 px-2.5 py-1 text-xs font-bold text-white shadow-sm">
                        <Gift className="size-3" />
                        惊喜箱
                      </span>
                    )}
                  </div>
                  <div className="p-2 pt-4">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-lg font-black text-brown">
                        {product.name}
                      </h2>
                      <StatusBadge status={product.status} context="life" />
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted">
                      {product.product_type === "mystery"
                        ? product.mystery_hint || "里面是什么？兑换以后才知道。"
                        : product.description}
                    </p>
                    <div className="mt-4 flex items-end justify-between">
                      <div>
                        <Coin value={product.price} />
                        <p className="mt-1 text-xs text-muted">
                          {short === 0
                            ? "现在就可以兑换"
                            : `还差 ${short} 奶龙币`}
                        </p>
                      </div>
                      <span className="shop-arrow flex size-10 items-center justify-center rounded-full bg-amber-100 text-nailong-deep">
                        <ArrowRight className="size-4" />
                      </span>
                    </div>
                  </div>
                  </Card>
                </Link>
              </InViewItem>
            );
          })}
        </InViewStagger>
      ) : (
        <EmptyState icon={ShoppingBag} title="奖励小铺还没有上新" description="等管理员准备好新的快乐奖励，就会出现在这里。" size="lg" />
      )}
    </main>
  );
}
