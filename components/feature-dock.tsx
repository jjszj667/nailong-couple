"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import {
  type LucideIcon, BookHeart, CalendarHeart, Camera, Coins, Heart, LayoutGrid, MapPin, NotebookPen, MessageCircleHeart,
  ReceiptText, ShieldCheck, Sparkles, Trophy, X,
} from "lucide-react";
import { AnimatedDialog, closeAnimatedDialog } from "@/components/ui/animated-dialog";

const collections = [
  ["/memories", "回忆相册", Camera],
  ["/wishes", "愿望清单", Sparkles],
  ["/places", "我们的足迹", MapPin],
  ["/story", "我们的故事", BookHeart],
] as const;

export function FeatureDock({ admin, today }: { admin: boolean; today: string }) {
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const groups: { title: string; items: readonly (readonly [string, string, LucideIcon])[] }[] = [
    { title: "记录", items: [
      ["/calendar", "我们的日历", CalendarHeart],
      ["/#mood", "今日心情", Heart],
      ["/#daily-note", "今日一句", MessageCircleHeart],
      [`/daily/${today}`, "奶龙日报", NotebookPen],
      ["/achievements", "情侣成就", Trophy],
    ] },
    { title: "收藏", items: collections },
    { title: admin ? "管理" : "兑换", items: admin
      ? [["/admin", "管理后台", ShieldCheck], ["/admin/orders", "订单管理", ReceiptText]]
      : [["/wallet", "奶龙币", Coins], ["/orders", "我的兑换", ReceiptText]] },
  ];

  return <>
    <button type="button" aria-label="更多功能" aria-haspopup="dialog"
      className="more-trigger" onClick={() => dialog.current?.showModal()}>
      <LayoutGrid size={19} /><span>更多</span>
    </button>
    <AnimatedDialog className="more-dialog" aria-label="更多功能" ref={dialog}>
      <div className="more-title">
        <h2>更多功能</h2>
        <button type="button" aria-label="关闭更多功能" onClick={() => void closeAnimatedDialog(dialog.current)}><X size={20} /></button>
      </div>
      <nav aria-label="小屋所有功能">
        {groups.map(({ title, items }) => (
          <section key={title}>
            <h3>{title}</h3>
            <div>
              {items.map(([href, label, Icon]) => {
                const feature = href.startsWith("/#") ? href.slice(2) : href.split("/")[1];
                return <Link key={href} href={href} data-entry={`dock-${feature}`} data-journey={feature}
                  transitionTypes={["nav-forward"]} onNavigate={() => dialog.current?.close()}
                  aria-current={pathname === href ? "page" : undefined}>
                  <Icon size={21} />{label}
                </Link>;
              })}
            </div>
          </section>
        ))}
      </nav>
    </AnimatedDialog>
  </>;
}
