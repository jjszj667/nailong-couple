import { CollectionEditor } from "@/components/collection-editor";
import { ConfirmSubmitButton } from "@/components/ui/confirm-submit-button";
import { GlassSelect } from "@/components/liquid-glass/glass-select";
import { WishDetails } from "@/components/glass/details";
import { FeatureHero } from "@/components/feature-hero";
import { InViewItem, InViewStagger } from "@/components/fx/in-view-stagger";
import { TextEffect } from "@/components/fx/text-effect";
import { WishStamp } from "@/components/wish-stamp";
import { Heart } from "lucide-react";
import { deleteWishAction, saveWishAction } from "@/app/actions";
import { getWishesData } from "@/lib/life-data";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Flash } from "@/components/ui/flash";
import { MediaImage } from "@/components/ui/media-image";
import { SubmitButton } from "@/components/ui/submit-button";
import type { Wish } from "@/types/database";
import { ImagePicker } from "@/components/image-picker";

export const metadata = { title: "愿望清单" };

const categoryLabels: Record<string, string> = { food: "想吃", travel: "想去", gift: "想要", activity: "想一起做", movie: "想看", other: "小愿望" };

function WishForm({ wish }: { wish?: Wish & { signed_url?: string | null } }) {
  return <form action={saveWishAction} className="space-y-3"><input type="hidden" name="id" value={wish?.id ?? ""} /><input type="hidden" name="existing_image" value={wish?.image_url ?? ""} /><input name="title" aria-label="愿望标题" className="field" required maxLength={100} defaultValue={wish?.title} placeholder="例如：想吃海底捞" /><textarea name="description" aria-label="愿望说明" className="field min-h-20" maxLength={800} defaultValue={wish?.description} placeholder="再说一点点（可选）" /><div className="grid gap-3">
    <GlassSelect tempo="quick" className="jj-select" name="category" label="愿望分类" defaultValue={wish?.category ?? "food"} options={Object.entries(categoryLabels).map(([value, label]) => ({value, label}))} />
    <GlassSelect tempo="quick" className="jj-select" name="status" label="状态" defaultValue={wish?.status ?? "active"} options={[{value: "active", label: "想要实现"}, {value: "completed", label: "愿望实现啦"}, {value: "archived", label: "先收起来"}]} />
  </div><div><span className="mb-2 block text-xs font-semibold text-muted">配一张照片（可选）</span><ImagePicker purpose="memory" label="选择愿望照片" /></div><SubmitButton pendingText="正在保存…">{wish ? "保存修改" : "收进愿望清单"}</SubmitButton></form>;
}

export default async function WishesPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; stamp?: string }> }) {
  const [wishes, flash] = await Promise.all([getWishesData(), searchParams]);
  return <main data-feature="wishes" className="page-shell feature-page py-6 sm:py-10"><FeatureHero feature="wishes"><h1><TextEffect preset="blur">愿望清单</TextEffect></h1><CollectionEditor key={wishes.length} title="写愿望"><WishForm /></CollectionEditor></FeatureHero><Flash {...flash} />
    <div className="collection-layout">
      <InViewStagger className="wish-notes space-y-4">{wishes.length ? wishes.map((wish) => <InViewItem key={wish.id}><Card interactive id={`wish-${wish.id}`} className={wish.status === "completed" ? "border-green-200 bg-green-50/70" : ""}><div className="flex gap-3">{wish.signed_url && <MediaImage src={wish.signed_url} alt={wish.title} className="size-16 sm:size-24 shrink-0 rounded-2xl" />}<div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-brown">{categoryLabels[wish.category]}</span></div><h2 className="mt-2 text-lg font-black text-brown">{wish.title}</h2>{wish.description && <p className="mt-1 text-sm leading-6 text-muted">{wish.description}</p>}</div></div><div className="collection-actions"><WishDetails><WishForm wish={wish} /></WishDetails>{wish.status === "completed" && <WishStamp id={wish.id} completedAt={wish.completed_at} fresh={flash.stamp === wish.id} />}<form action={deleteWishAction}><input type="hidden" name="wish_id" value={wish.id} /><ConfirmSubmitButton className="bg-red-50 px-3 text-red-700" message="删除后会永久移出愿望清单，无法从最近删除中恢复。">删除愿望</ConfirmSubmitButton></form></div></Card></InViewItem>) : <EmptyState icon={Heart} title="愿望清单还空空的" description="先写下一件最近最想一起完成的小事吧。" />}</InViewStagger>
    </div>
  </main>;
}
