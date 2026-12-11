"use client";

import { GlassLayer } from "@/components/liquid-glass/glass-layer";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, CalendarDays, Camera, Home, ShoppingBag, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";
import { useLayoutEffect, useRef } from "react";

const userItems = [
  { href: "/", label: "首页", icon: Home },
  { href: "/checkin", label: "签到", icon: Camera },
  { href: "/shop", label: "商店", icon: ShoppingBag },
  { href: "/calendar", label: "日历", icon: CalendarDays },
  { href: "/profile", label: "我的", icon: UserRound },
];

const adminItems = [
  { href: "/", label: "首页", icon: Home },
  { href: "/checkin", label: "她的签到", icon: Camera },
  { href: "/admin/products", label: "商品管理", icon: Boxes },
  { href: "/calendar", label: "日历", icon: CalendarDays },
  { href: "/profile", label: "我的", icon: UserRound },
];

export function MobileNav({ profile }: { profile: Profile }) {
  const route = usePathname();
  const pathname = route === "/design-preview" ? "/" : route;
  const items = profile.role === "admin" ? adminItems : userItems;
  const selected = items.findIndex(({ href }) => pathname === href || (href !== "/" && pathname.startsWith(href + "/")));
  const indicator = useRef<HTMLSpanElement>(null);
  const previous = useRef(selected);
  useLayoutEffect(() => {
    const node = indicator.current;
    const distance = previous.current - selected;
    const entering = previous.current < 0;
    previous.current = selected;
    if (!node || !distance || entering || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const direction = Math.sign(distance);
    node.animate([
      { transform: `translateX(${distance * 100}%) scale(1)` },
      { transform: `translateX(${distance * 42}%) scale(1.32,.86)`, offset: .34 },
      { transform: `translateX(${-direction * 6}%) scale(.96,1.05)`, offset: .78 },
      { transform: "none" },
    ], { duration: 440, easing: "cubic-bezier(.22,.68,.32,1)" });
  }, [selected]);
  return (
    <nav className="mobile-nav fixed inset-x-0 bottom-0 z-50 border-t border-line/80 bg-milk/95 px-2 pb-[max(0.45rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-8px_30px_rgba(94,70,28,0.08)] backdrop-blur-xl md:hidden" aria-label="主要导航">
      <div className="relative isolate mx-auto grid max-w-md grid-cols-5">
        {selected >= 0 && <span ref={indicator} className="nav-indicator" style={{ left: `${selected * 20}%` }} data-glass-host="" aria-hidden="true">
          <GlassLayer material="tinted" swell={false} />
        </span>}
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : (pathname === href || pathname.startsWith(`${href}/`));
          return (
            <Link key={href} href={href} data-entry={`bottom-${href.slice(1)}`} data-journey={href.slice(1)} transitionTypes={["nav-forward"]} aria-current={active ? "page" : undefined} className={cn("flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-medium text-muted", active && "text-brown")}>
              <Icon className={cn("size-5", active && "text-nailong-deep")} strokeWidth={active ? 2.6 : 2} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
