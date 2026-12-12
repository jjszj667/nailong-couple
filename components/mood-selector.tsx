"use client";

import { GlassLens } from "@/components/liquid-glass/glass-lens";
import Image from "next/image";
import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Check, Heart } from "lucide-react";
import { saveMoodAction } from "@/app/actions";
import { MOODS, MOOD_TAGS } from "@/lib/life";
import type { Mood } from "@/types/database";
import { MoodIcon } from "@/components/mood-icon";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/utils";

const messages = [
  "不用急着好起来，先给自己一个拥抱。", "难过也可以被温柔接住，我在这里。",
  "今天有一点点累，那就慢慢来。", "平平淡淡，也是舒服的一天。",
  "一点点小确幸，也值得被记住。", "把这份好心情，分一点给喜欢的人。", "今天的快乐，值得一个大大的拥抱！",
];

export function MoodSelector({ date, mood, returnTo = "/", compact = false, preview = false }: { date: string; mood?: Mood | null; returnTo?: string; compact?: boolean; preview?: boolean }) {
  const group = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(mood?.value ?? "neutral");
  const [expanded, setExpanded] = useState(!compact);
  const [tags, setTags] = useState<string[]>(mood?.tags ?? []);
  const index = MOODS.findIndex((item) => item.value === value);
  const current = MOODS[index];
  function selectMood(next: typeof value) {
    setValue(next);
    setExpanded(true);
    const options = group.current;
    const option = options?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[MOODS.findIndex(item => item.value === next)];
    if (options && option && options.scrollWidth > options.clientWidth) {
      options.scrollLeft = option.offsetLeft - (options.clientWidth - option.offsetWidth) / 2;
    }
    window.dispatchEvent(new CustomEvent("niwa:mood", { detail: MOODS.find((item) => item.value === next)?.color }));
  }
  function onKey(event: KeyboardEvent<HTMLButtonElement>, i: number) {
    const next = event.key === "Home" ? 0 : event.key === "End" ? 6 : ["ArrowRight", "ArrowDown"].includes(event.key) ? (i + 1) % 7 : ["ArrowLeft", "ArrowUp"].includes(event.key) ? (i + 6) % 7 : -1;
    if (next < 0) return;
    event.preventDefault();
    selectMood(MOODS[next].value);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus();
  }
  const stage = (
    <div className="mood-stage">
      <span className="mood-orbit" aria-hidden="true" />
      <div key={value} className={`mood-character mood-energy-${index}`}><Image src={current.image} alt={`${current.label}的奶龙`} fill sizes="(max-width: 640px) 170px, 210px" className="object-contain" /></div>
      <div className="mood-stage-copy" aria-live="polite"><p className="mood-current-label">{current.label}</p><p>{messages[index]}</p></div>
    </div>
  );
  return <form action={preview ? undefined : saveMoodAction} className={cn("mood-composer", compact && "mood-quick")} style={{ "--mood-color": current.color } as CSSProperties}>
    <input type="hidden" name="date" value={date} /><input type="hidden" name="value" value={value} /><input type="hidden" name="return_to" value={returnTo} />
    {!compact && stage}
    <div ref={group} className="mood-options" data-glass-host="" role="radiogroup" aria-label="今天的心情">
      <GlassLens value={value} />
      {MOODS.map((item, i) => <button key={item.value} type="button" role="radio" aria-label={item.label} aria-checked={value === item.value} tabIndex={value === item.value ? 0 : -1} onClick={() => selectMood(item.value)} onKeyDown={(event) => onKey(event, i)} className={cn("mood-option", value === item.value && "is-selected")}>
        {value === item.value && <span data-glass-highlight="" aria-hidden="true" />}
        <MoodIcon image={item.image} label={item.label} className="mood-option-icon" sizes="64px" /><span>{item.label}</span><span className="mood-option-dot" aria-hidden="true" />
      </button>)}
    </div>
    <div className="mood-editor" hidden={!expanded}>
      {compact && stage}
      <fieldset className="mt-4"><legend className="text-sm font-semibold text-brown">是什么让你有这种感觉？ <span className="font-normal text-muted">{tags.length}/8 · 可选</span></legend>
      <div className="mood-tags mt-3 flex flex-wrap gap-2">{MOOD_TAGS.map((tag) => <label key={tag} className="relative cursor-pointer"><input type="checkbox" name="tags" value={tag} checked={tags.includes(tag)} disabled={!tags.includes(tag) && tags.length >= 8} onChange={(event) => setTags(event.target.checked ? [...tags, tag] : tags.filter((item) => item !== tag))} className="peer sr-only" /><span className="mood-tag"><Check className="size-3" />{tag}</span></label>)}</div>
    </fieldset>
    <label className="mt-6 block text-sm font-semibold text-brown">还有什么想说的？<span className="ml-2 font-normal text-muted">可选</span><textarea name="note" className="field mt-3 min-h-24 resize-y" maxLength={500} defaultValue={mood?.note ?? ""} placeholder="不必组织语言，写下此刻的感受就好。" /></label>
      <div className="mt-4 flex items-center gap-3">
        {compact && <button type="button" className="collapse-mood" onClick={() => {
          setExpanded(false);
          group.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
        }}>收起</button>}
        <SubmitButton className="flex-1" pendingText="正在收藏这份心情…"><Heart className="size-4" />{mood ? "更新今天的心情" : "收藏今天的心情"}</SubmitButton>
      </div>
    </div>
  </form>;
}
