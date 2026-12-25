"use client";

import { useRef } from "react";
import { ChevronDown, ArrowLeft, Boxes, ClipboardCheck, Coins, Heart, LayoutDashboard, Settings } from "lucide-react";
import { usePathname } from "next/navigation";
import Link from "next/link";

const items = [
  ["/admin", "概览", LayoutDashboard],
  ["/admin/orders", "订单审核", ClipboardCheck],
  ["/admin/products", "商品管理", Boxes],
  ["/admin/wallet", "奶龙币调整", Coins],
  ["/admin/wishes", "愿望秘密准备", Heart],
  ["/admin/settings", "系统设置", Settings],
] as const;

export function AdminNav() {
  const pathname = usePathname();
  const chooser = useRef<HTMLDetailsElement>(null);
  const matches = (href: string) => pathname === href || (href !== "/admin" && pathname.startsWith(href + "/"));
  const current = items.find(([href]) => matches(href));
  const links = (
    <nav className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1" aria-label="管理导航">
      {items.map(([href, label, Icon]) => (
        <Link
          key={href}
          href={href}
          aria-current={matches(href) ? "page" : undefined}
          onNavigate={() => { if (chooser.current) chooser.current.open = false; }}
        >
          <Icon size={17} />
          {label}
        </Link>
      ))}
    </nav>
  );
  return (
    <aside className="admin-nav soft-card h-fit p-3 lg:sticky lg:top-6 lg:w-56">
      <Link href="/" className="mb-3 flex items-center gap-2 rounded-2xl px-3 py-2 text-sm font-semibold text-muted hover:bg-amber-50">
        <ArrowLeft className="size-4" />返回小世界
      </Link>
      <div className="hidden lg:block">{links}</div>
      <details className="lg:hidden" ref={chooser}>
        <summary className="flex cursor-pointer items-center justify-between px-3 py-2 font-bold">
          {current?.[1] ?? "管理功能"}
          <ChevronDown size={18} />
        </summary>
        {links}
      </details>
    </aside>
  );
}
