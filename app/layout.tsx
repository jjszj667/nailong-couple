import type { Metadata } from "next";
import { Noto_Sans_SC } from "next/font/google";
import { GlassToaster } from "@/components/liquid-glass/glass-toast";
import { ArrivalWave } from "@/components/glass/celebration";
import "./globals.css";
import "./niwa.css";
import "./mobile-motion.css";
import "./home-journeys.css";
import "./glass.css";
import "./lagoon.css";
import "./interior.css";
import "@/components/fx/fx.css";
import { MotionEnvironment } from "@/components/motion/environment";
import { MotionPreferenceProvider } from "@/components/fx/motion-preference";
import { GlobalFx } from "@/components/fx/global-fx";

const notoSans = Noto_Sans_SC({
  variable: "--font-noto-sans-sc",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "JJ的快乐小屋",
    template: "%s｜JJ的快乐小屋",
  },
  description: "记录今天的心情、吃饭、愿望与纪念日，把两个人的小事收藏成快乐。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" data-scroll-behavior="smooth" className={`${notoSans.variable} h-full antialiased`}>
      <body className="min-h-full">
        <MotionPreferenceProvider>
          <MotionEnvironment />
          <GlobalFx />
          {children}
          <ArrivalWave />
          <GlassToaster gather={false} side="top" align="center" aria-label="小屋通知" title="小屋通知" labels={{ less: "收起", clear: "清空" }} maxVisible={2} />
        </MotionPreferenceProvider>
      </body>
    </html>
  );
}
