"use client";

import { HomeJournal } from "@/components/home-journal";
import { toast } from "@/components/liquid-glass/glass-toast";

export function PreviewJournal({ today }: { today: string }) {
  return (
    <div onSubmitCapture={event => {
      event.preventDefault();
      toast.success("预览模式，不会保存到小屋");
    }}>
      <HomeJournal today={today} partner="小满" moods={[]} preview />
    </div>
  );
}
