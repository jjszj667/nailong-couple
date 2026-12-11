"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { GlassDateReel } from "@/components/liquid-glass/glass-date-reel";
import { GlassDialog, GlassDialogContent, GlassDialogTrigger, GlassDialogTitle, GlassDialogClose, GlassDialogFooter } from "@/components/liquid-glass/glass-dialog";
import { GlassSelect } from "@/components/liquid-glass/glass-select";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";

export function DateWheel({ value, onChange }: { value: string; onChange: (date: string) => void }) {
  return <div className="jj-wheel">
    <GlassDateReel mode="date" locale="zh-CN" aria-label="滚动选择日期" value={value}
      intro={false} min="1900-01-01" max="2199-12-31"
      onValueChange={next => { if (next) onChange(next); }} />
  </div>;
}

export function MemoryDateFilter({ initial, today }: { initial?: string; today: string }) {
  const [date, setDate] = useState(() => {
    if (!initial || !/^\d{4}-\d{2}-\d{2}$/.test(initial)) return "";
    const time = Date.parse(initial);
    return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === initial ? initial : "";
  });
  const [draft, setDraft] = useState(date || today);
  return <div className="min-w-0 flex-1">
    <input type="hidden" name="date" value={date} />
    <GlassDialog container={typeof document === "undefined" ? undefined : document.body} onOpenChange={open => { if (open) setDraft(date || today); }}>
      <GlassDialogTrigger size="lg" className="w-full" icon={<CalendarDays />}>{date || "按日期查找"}</GlassDialogTrigger>
      <GlassDialogContent className="jj-date-dialog">
        <GlassDialogTitle>想回到哪一天？</GlassDialogTitle>
        <DateWheel value={draft} onChange={setDraft} />
        <GlassDialogFooter>
          <GlassDialogClose onClick={() => setDate("")}>不限日期</GlassDialogClose>
          <GlassDialogClose className="jj-solid" onClick={() => setDate(draft)}>选好啦</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  </div>;
}

const types = [
  { value: "anniversary", label: "纪念日" }, { value: "birthday", label: "生日" },
  { value: "travel", label: "旅行" }, { value: "date", label: "约会" }, { value: "special", label: "特别的一天" },
];

export function EventOptions({ initialType = "anniversary", initialRepeat = "none" }: { initialType?: string; initialRepeat?: string }) {
  const [repeat, setRepeat] = useState(initialRepeat);
  return <div className="jj-event-options">
    <GlassSelect tempo="quick" name="event_type" label="类型" defaultValue={initialType} options={types} className="jj-select" />
    <div className="grid gap-2">
      <span className="text-sm font-medium">重复</span>
      <GlassTabs aria-label="重复" size="lg" value={repeat} onValueChange={setRepeat}
        options={[{value:"none", label:"仅这一次"}, {value:"yearly", label:"每年重复"}]}
        highlightClassName="bg-amber-200" className="jj-repeat" />
      <input type="hidden" name="repeat_type" value={repeat} />
    </div>
  </div>;
}
