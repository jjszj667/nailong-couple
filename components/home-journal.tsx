import type { ReactNode } from "react";
import type { Mood } from "@/types/database";
import { ChevronDown, Heart } from "lucide-react";
import { saveDailyNoteAction } from "@/app/actions";
import { moodMeta, recentDates } from "@/lib/life";
import { MoodIcon } from "@/components/mood-icon";
import { MoodSelector } from "@/components/mood-selector";
import { MoodTrend } from "@/components/mood-trend";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card } from "@/components/ui/card";
import { HomeExplore } from "@/components/home-explore";

type JournalProps = {
  today: string;
  mood?: Mood | null;
  note?: string;
  partner?: string;
  partnerMood?: Mood;
  partnerNote?: string;
  moods: Mood[];
  letter?: ReactNode;
  memory?: ReactNode;
  sidebar?: ReactNode;
  preview?: boolean;
};

export function HomeJournal({
  today, mood, note, partner, partnerMood, partnerNote, moods, letter, memory, sidebar, preview,
}: JournalProps) {
  const meta = mood && moodMeta(mood.value);
  const partnerMeta = partnerMood && moodMeta(partnerMood.value);
  return (
    <section className="home-journal">
      <div className="journal-column">
        {letter}
        <Card id="mood" className="journal-mood">
          <div className="summary-title">
            <h2>{mood ? "今日心情" : "今天心情怎么样？"}</h2>
            <Heart data-mood-heart data-arrival="mood" size={19} aria-hidden="true" />
          </div>
          {mood && meta ? <>
            <div className="mood-record">
              <MoodIcon image={meta.image} label={meta.label} className="size-16" sizes="64px" />
              <div>
                <b>{meta.label}</b>
                {mood.note && <p>{mood.note}</p>}
                {mood.tags.length > 0 && <small>{mood.tags.join(" · ")}</small>}
              </div>
            </div>
            <details className="journal-details">
              <summary>编辑今天的心情 <ChevronDown /></summary>
              <MoodSelector date={today} mood={mood} />
            </details>
          </> : <MoodSelector date={today} compact preview={preview} />}
          {partner && <div className="partner-line">
            <span>{partner}的心情</span>
            {partnerMeta && <MoodIcon image={partnerMeta.image} label={partnerMeta.label} className="size-8" sizes="32px" />}
            {partnerMeta?.label ?? "还没记录"}
          </div>}
          {moods.length > 0 && <details className="journal-details">
            <summary>最近 7 天 <ChevronDown /></summary>
            <MoodTrend moods={moods} dates={recentDates(7, today)} compact />
          </details>}
        </Card>

        <Card className="journal-note">
          <h2><label htmlFor="daily-note">今日一句</label></h2>
          <form action={preview ? undefined : saveDailyNoteAction}>
            <input type="hidden" name="date" value={today} />
            <input type="hidden" name="return_to" value="/" />
            <textarea id="daily-note" data-arrival="daily-note" name="content" className="field" maxLength={240} required
              defaultValue={note ?? ""} placeholder="今天想留下什么？" />
            <SubmitButton pendingText="正在保存…">{note ? "更新这句话" : "留在今天"}</SubmitButton>
          </form>
          {partner && <div className="partner-line">
            <span>{partner}的留言</span><p>{partnerNote || "还没留言"}</p>
          </div>}
        </Card>
        {memory}
      </div>
      <div className="journal-column">
        <HomeExplore />
        {sidebar}
      </div>
    </section>
  );
}
