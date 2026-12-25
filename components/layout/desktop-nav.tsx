"use client";

import { useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import { Boxes, CalendarDays, Camera, Home, MapPinned, ShoppingBag, type LucideIcon } from "lucide-react";
import { GlassLayer } from "@/components/liquid-glass/glass-layer";
import { useMotionLevel } from "@/components/fx/motion-preference";
import { cn } from "@/lib/utils";

function DockNavItem({
  href,
  label,
  Icon,
  active,
  mouseX,
}: {
  href: string;
  label: string;
  Icon: LucideIcon;
  active: boolean;
  mouseX: MotionValue<number>;
}) {
  const { level } = useMotionLevel();
  const ref = useRef<HTMLAnchorElement | null>(null);

  const distance = useTransform(mouseX, (val) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect || !Number.isFinite(val)) return 240;
    return Math.abs(val - (rect.left + rect.width / 2));
  });
  const rawScale = useTransform(distance, [0, 75, 160], [1.14, 1.05, 1]);
  const scale = useSpring(rawScale, { stiffness: 360, damping: 24, mass: 0.35 });

  return (
    <motion.div style={level === "full" ? { scale } : undefined} className="origin-bottom">
      <Link
        ref={ref}
        href={href}
        data-entry={`desktop-${href.slice(1)}`}
        data-journey={href.slice(1)}
        transitionTypes={["nav-forward"]}
        aria-current={active ? "page" : undefined}
        className={cn("desktop-nav-link", active && "is-active")}
      >
        {active && (
          <motion.span
            layoutId="desktop-nav-pill"
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            className="nav-indicator"
            data-glass-host=""
            aria-hidden="true"
          >
            <GlassLayer material="tinted" swell={false} />
          </motion.span>
        )}
        <Icon className="size-4" />
        {label}
      </Link>
    </motion.div>
  );
}

export function DesktopNav({ admin }: { admin: boolean }) {
  const route = usePathname();
  const pathname = process.env.NODE_ENV === "development" && route === "/design-preview" ? "/" : route;
  const mouseX = useMotionValue(Infinity);

  const items = [
    { href: "/", label: "首页", icon: Home },
    { href: "/checkin", label: admin ? "她的签到" : "签到", icon: Camera },
    { href: "/report", label: "报备", icon: MapPinned },
    { href: admin ? "/admin/products" : "/shop", label: admin ? "商品管理" : "商店", icon: admin ? Boxes : ShoppingBag },
    { href: "/calendar", label: "日历", icon: CalendarDays },
  ];

  return (
    <nav
      className="desktop-nav hidden items-center gap-1 md:flex"
      aria-label="桌面导航"
      onPointerMove={(event) => mouseX.set(event.clientX)}
      onPointerLeave={() => mouseX.set(Infinity)}
    >
      {items.map(({ href, label, icon }) => {
        const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <DockNavItem
            key={href}
            href={href}
            label={label}
            Icon={icon}
            active={active}
            mouseX={mouseX}
          />
        );
      })}
    </nav>
  );
}
