import { CollectionEditor } from "@/components/collection-editor";
import { ConfirmSubmitButton } from "@/components/ui/confirm-submit-button";
import { FeatureHero } from "@/components/feature-hero";
import { InViewItem, InViewStagger } from "@/components/fx/in-view-stagger";
import { TextEffect } from "@/components/fx/text-effect";
import { MapPin } from "lucide-react";
import { deletePlaceAction, savePlaceAction } from "@/app/actions";
import { getPlacesData } from "@/lib/life-data";
import { formatDate } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Flash } from "@/components/ui/flash";
import { MediaImage } from "@/components/ui/media-image";
import { SubmitButton } from "@/components/ui/submit-button";
import { ImagePicker } from "@/components/image-picker";
import type { Place } from "@/types/database";

export const metadata = { title: "我们的足迹" };

function PlaceForm({ place }: { place?: Place }) {
  return <form action={savePlaceAction} className="space-y-3"><input type="hidden" name="id" value={place?.id ?? ""} /><input type="hidden" name="existing_image" value={place?.image_url ?? ""} /><input name="title" aria-label="足迹标题" className="field" required maxLength={100} defaultValue={place?.title} placeholder="例如：第一次一起吃火锅" /><input name="place_name" aria-label="地点名称" className="field" required maxLength={120} defaultValue={place?.place_name} placeholder="地点名称" /><div className="place-fields"><label>到访日期<input name="visit_date" aria-label="到访日期" type="date" className="field" required defaultValue={place?.visit_date} /></label><label>地点类型<select name="place_type" aria-label="地点类型" className="field" defaultValue={place?.place_type ?? "date"}><option value="date">约会</option><option value="food">美食</option><option value="travel">旅行</option><option value="first">第一次</option><option value="other">其他</option></select></label></div><textarea name="description" aria-label="足迹说明" className="field min-h-24" maxLength={1000} defaultValue={place?.description} placeholder="这里发生了什么？" /><div><span className="mb-2 block text-xs font-semibold text-muted">照片（可选）</span><ImagePicker purpose="memory" label="选择地点照片" /></div><details><summary className="cursor-pointer text-xs font-bold text-muted">可选：保存经纬度</summary><div className="mt-3 grid grid-cols-2 gap-3"><input name="latitude" aria-label="纬度" type="number" step="0.000001" className="field" defaultValue={place?.latitude ?? ""} placeholder="纬度" /><input name="longitude" aria-label="经度" type="number" step="0.000001" className="field" defaultValue={place?.longitude ?? ""} placeholder="经度" /></div></details><SubmitButton pendingText="正在保存足迹…">保存足迹</SubmitButton></form>;
}

export default async function PlacesPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [places, flash] = await Promise.all([getPlacesData(), searchParams]);
  return <main data-feature="places" className="page-shell feature-page py-6 sm:py-10"><FeatureHero feature="places"><h1><TextEffect preset="blur">我们的足迹</TextEffect></h1><CollectionEditor key={places.length} title="添加足迹"><PlaceForm /></CollectionEditor></FeatureHero><Flash {...flash} />
    <div className="collection-layout">

      <InViewStagger className="places-trail relative space-y-5 before:absolute before:bottom-8 before:left-5 before:top-8 before:w-px before:bg-amber-200">{places.length ? places.map((place, index) => <InViewItem key={place.id} delay={Math.min(index * 0.04, 0.24)} className="relative pl-11"><span className="absolute left-1.5 top-7 z-10 flex size-7 items-center justify-center rounded-full bg-nailong text-brown shadow-[0_0_14px_rgba(255,204,51,0.7)] ring-4 ring-cream"><MapPin className="size-4" /></span><Card interactive><div className={place.signed_url ? "grid gap-4 sm:grid-cols-[8rem_1fr]" : "min-w-0"}>{place.signed_url && <MediaImage src={place.signed_url} alt={place.title} className="aspect-square w-full rounded-2xl" />}<div><p className="text-xs font-bold text-nailong-deep">{formatDate(place.visit_date)} · {place.place_name}</p><h2 className="mt-1 text-lg font-black text-brown">{place.title}</h2>{place.description && <p className="mt-2 text-sm leading-6 text-muted">{place.description}</p>}{place.latitude !== null && place.longitude !== null && <p className="mt-2 text-xs text-muted">坐标 {place.latitude}, {place.longitude}</p>}</div></div><div className="collection-actions"><details className="min-w-0 flex-1"><summary className="cursor-pointer text-sm font-bold text-nailong-deep">编辑足迹</summary><div className="mt-3"><PlaceForm place={place} /></div></details><form action={deletePlaceAction}><input type="hidden" name="place_id" value={place.id} /><ConfirmSubmitButton className="bg-red-50 px-3 text-red-700" message="这条足迹将移入最近删除，30 天内可以恢复。">删除足迹</ConfirmSubmitButton></form></div></Card></InViewItem>) : <EmptyState icon={MapPin} title="足迹时间轴还空空的" description="从第一次见面的地方开始记录吧。" />}</InViewStagger></div>
  </main>;
}
