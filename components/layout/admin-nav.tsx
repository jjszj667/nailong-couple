"use client";

import { useRef } from "react";
import { ChevronDown } from "lucide-react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Boxes, CalendarHeart, ClipboardCheck, Coins, Database, Footprints, Gift, Heart, LayoutDashboard, Megaphone, Settings, SmilePlus, Trophy, Utensils } from "lucide-react";

const groups = [
  { title: "日常", items: [
    ["/admin", "概览", LayoutDashboard],
    ["/admin/checkins", "她的签到", Utensils],
    ["/admin/moods", "心情", SmilePlus],
    ["/admin/announcements", "留言", Megaphone],
  ] },
  { title: "兑换", items: [
    ["/admin/products", "商品管理", Boxes],
    ["/admin/orders", "订单", ClipboardCheck],
    ["/admin/wallet", "奶龙币", Coins],
    ["/admin/mysteries", "惊喜", Gift],
    ["/admin/wishes", "愿望", Heart],
  ] },
  { title: "纪念", items: [
    ["/admin/calendar", "纪念日", CalendarHeart],
    ["/admin/achievements", "成就", Trophy],
    ["/admin/places", "足迹", Footprints],
  ] },
  { title: "维护", items: [
    ["/admin/storage", "存储", Database],
    ["/admin/releases", "版本公告", Megaphone],
    ["/admin/settings", "设置", Settings],
  ] },
] as const;

export function AdminNav() {
  const pathname = usePathname();
  const chooser = useRef<HTMLDetailsElement>(null);
  const matches = (href: string) => pathname === href || (href !== "/admin" && pathname.startsWith(href + "/"));
  const current = groups.flatMap(group => [...group.items]).find(([href]) => matches(href));
  const links = groups.map(group => (
    <section key={group.title}>
      <h2 className="px-3 pb-1 pt-3 text-xs font-semibold text-muted">{group.title}</h2>
      <nav className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1" aria-label={group.title}>
        {group.items.map(([href, label, Icon]) => (
          <Link key={href} href={href} aria-current={matches(href) ? "page" : undefined}
            onNavigate={() => { if (chooser.current) chooser.current.open = false; }}>
            <Icon size={17} />{label}
          </Link>
        ))}
      </nav>
    </section>
  ));
  return (
    <aside className="admin-nav soft-card h-fit p-3 lg:sticky lg:top-6 lg:w-56">
      <Link href="/" className="mb-3 flex items-center gap-2 rounded-2xl px-3 py-2 text-sm font-semibold text-muted hover:bg-amber-50">
        <ArrowLeft className="size-4" />返回小世界
      </Link>
      <div className="hidden lg:block">{links}</div>
      <details className="lg:hidden" ref={chooser}>
        <summary className="flex cursor-pointer items-center justify-between px-3 py-2 font-bold">{current?.[1] ?? "管理功能"}<ChevronDown size={18} /></summary>
        {links}
      </details>
    </aside>
  );
}
