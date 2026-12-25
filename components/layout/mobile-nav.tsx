"use client";

import { GlassLayer } from "@/components/liquid-glass/glass-layer";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, Camera, Home, MapPinned, ShoppingBag, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";
import { motion } from "motion/react";

const userItems = [
  { href: "/", label: "首页", icon: Home, featured: false },
  { href: "/checkin", label: "签到", icon: Camera, featured: false },
  { href: "/report", label: "报备", icon: MapPinned, featured: true },
  { href: "/shop", label: "商店", icon: ShoppingBag, featured: false },
  { href: "/profile", label: "我的", icon: UserRound, featured: false },
];

const adminItems = [
  { href: "/", label: "首页", icon: Home, featured: false },
  { href: "/checkin", label: "她的签到", icon: Camera, featured: false },
  { href: "/report", label: "报备", icon: MapPinned, featured: true },
  { href: "/admin/products", label: "商品", icon: Boxes, featured: false },
  { href: "/profile", label: "我的", icon: UserRound, featured: false },
];

export function MobileNav({ profile }: { profile: Profile }) {
  const route = usePathname();
  const pathname = process.env.NODE_ENV === "development" && route === "/design-preview" ? "/" : route;
  const items = profile.role === "admin" ? adminItems : userItems;
  return (
    <nav className="mobile-nav fixed inset-x-0 bottom-0 z-50 border-t border-line/80 bg-milk/95 px-2 pb-[max(0.45rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-8px_30px_rgba(94,70,28,0.08)] backdrop-blur-xl md:hidden" aria-label="主要导航">
      <div className="relative isolate mx-auto grid max-w-md grid-cols-5 items-end">
        {items.map(({ href, label, icon: Icon, featured }) => {
          const active = href === "/" ? pathname === "/" : (pathname === href || pathname.startsWith(`${href}/`));
          if (featured) {
            return (
              <Link
                key={href}
                href={href}
                data-entry="bottom-report"
                data-journey="report"
                transitionTypes={["nav-forward"]}
                aria-current={active ? "page" : undefined}
                className="relative -mt-5 flex flex-col items-center justify-center gap-0.5 !bg-transparent pb-0.5 text-[11px] font-black text-brown"
              >
                <motion.span
                  whileTap={{ scale: 0.88 }}
                  className={cn(
                    "report-nav-orb relative flex size-13 items-center justify-center rounded-full bg-gradient-to-br from-[#ffda58] via-[#ffb443] to-[#ff8fa3] text-[#462909] shadow-[0_8px_22px_rgba(255,154,68,0.48)] ring-4 ring-[#fffdf5]",
                    active && "ring-[#ffe38a]",
                  )}
                >
                  <span aria-hidden="true" className="report-nav-pulse pointer-events-none absolute inset-0 rounded-full" />
                  <Icon className="relative z-10 size-6" strokeWidth={2.5} />
                </motion.span>
                <span>{label}</span>
              </Link>
            );
          }
          return (
            <Link key={href} href={href} data-entry={`bottom-${href.slice(1)}`} data-journey={href.slice(1)} transitionTypes={["nav-forward"]} aria-current={active ? "page" : undefined} className={cn("relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-medium text-muted", active && "text-brown")}>
              {active && (
                <motion.span
                  layoutId="mobile-nav-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 28 }}
                  className="nav-indicator !inset-0 !w-full"
                  data-glass-host=""
                  aria-hidden="true"
                >
                  <GlassLayer material="tinted" swell={false} />
                </motion.span>
              )}
              <motion.span whileTap={{ scale: 1.24, y: -2 }} transition={{ type: "spring", stiffness: 500, damping: 20 }} className="relative z-10">
                <Icon className={cn("size-5", active && "text-nailong-deep")} strokeWidth={active ? 2.6 : 2} />
              </motion.span>
              <span className="relative z-10 truncate">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
