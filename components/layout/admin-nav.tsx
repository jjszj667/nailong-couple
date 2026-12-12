"use client";

import { useRef } from "react";
import { ChevronDown } from "lucide-react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Boxes, CalendarHeart, ClipboardCheck, Coins, Database, Footprints, Gift, Heart, LayoutDashboard, Megaphone, Settings, SmilePlus, Trophy, Utensils } from "lucide-react";

const items = [
  ["/admin", "概览", LayoutDashboard],
  ["/admin/products", "商品管理", Boxes],
  ["/admin/orders", "订单", ClipboardCheck],
  ["/admin/wallet", "奶龙币", Coins],
  ["/admin/checkins", "她的签到", Utensils],
  ["/admin/moods", "心情", SmilePlus],
  ["/admin/wishes", "愿望", Heart],
  ["/admin/calendar", "纪念日", CalendarHeart],
  ["/admin/mysteries", "惊喜", Gift],
  ["/admin/achievements", "成就", Trophy],
  ["/admin/places", "足迹", Footprints],
  ["/admin/storage", "存储", Database],
  ["/admin/announcements", "留言", Megaphone],
  ["/admin/releases", "版本公告", Megaphone],
  ["/admin/settings", "设置", Settings],
] as const;

export function AdminNav() {
  const pathname = usePathname();
  const chooser = useRef<HTMLDetailsElement>(null);
  const current = items.find(([href]) => pathname === href || (href !== "/admin" && pathname.startsWith(href + "/")));
  const links = items.map(([href, label, Icon]) => (
    <Link key={href} href={href} aria-current={href === current?.[0] ? "page" : undefined}
      onNavigate={() => { if (chooser.current) chooser.current.open = false; }}>
      <Icon size={17} />{label}
    </Link>
  ));
  return (
    <aside className="admin-nav soft-card h-fit p-3 lg:sticky lg:top-6 lg:w-56">
      <Link href="/" className="mb-3 flex items-center gap-2 rounded-2xl px-3 py-2 text-sm font-semibold text-muted hover:bg-amber-50">
        <ArrowLeft className="size-4" />返回小世界
      </Link>
      <nav className="hidden lg:grid" aria-label="管理导航">{links}</nav>
      <details className="lg:hidden" ref={chooser}>
        <summary className="flex cursor-pointer items-center justify-between px-3 py-2 font-bold">{current?.[1] ?? "管理功能"}<ChevronDown size={18} /></summary>
        <nav className="grid grid-cols-2 sm:grid-cols-3" aria-label="管理导航">{links}</nav>
      </details>
    </aside>
  );
}
