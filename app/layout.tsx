import type { Metadata, Viewport } from "next";
import { GlassToaster } from "@/components/liquid-glass/glass-toast";
import { ArrivalWave } from "@/components/glass/celebration";
import "./globals.css";
import "./niwa.css";
import "./mobile-motion.css";
import "./glass.css";
import "./lagoon.css";
import "./interior.css";
import "@/components/fx/fx.css";
import { MotionEnvironment } from "@/components/motion/environment";
import { MotionPreferenceProvider } from "@/components/fx/motion-preference";

export const viewport: Viewport = {
  themeColor: "#fff8e8",
};

export const metadata: Metadata = {
  title: {
    default: "JJ的快乐小屋",
    template: "%s｜JJ的快乐小屋",
  },
  description: "记录今天的心情、吃饭、愿望与纪念日，把两个人的小事收藏成快乐。",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "快乐小屋",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" data-scroll-behavior="smooth" className="h-full antialiased">
      <body className="min-h-full">
        <MotionPreferenceProvider>
          <MotionEnvironment />
          {children}
          <ArrivalWave />
          <GlassToaster
            gather={false}
            side="top"
            align="center"
            aria-label="小屋通知"
            title="小屋通知"
            labels={{ less: "收起", clear: "清空" }}
            maxVisible={2}
          />
        </MotionPreferenceProvider>
      </body>
    </html>
  );
}
