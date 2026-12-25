import type { ReactNode } from "react";
import type { DailyNote, Mood, MoodResponse } from "@/types/database";
import { ChevronDown, Heart, MessageCircleHeart, Send } from "lucide-react";
import { replyToDailyNoteAction, respondToMoodAction, saveDailyNoteAction } from "@/app/actions";
import { moodMeta, recentDates } from "@/lib/life";
import { MoodIcon } from "@/components/mood-icon";
import { MoodSelector } from "@/components/mood-selector";
import { MoodTrend } from "@/components/mood-trend";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card } from "@/components/ui/card";
import { Coin } from "@/components/ui/coin";
import { HomeExplore } from "@/components/home-explore";

const QUICK_MOOD_REPLIES = ["抱抱你 ❤️", "辛苦啦，摸摸头", "今晚陪你聊聊", "想吃什么告诉我", "我在呢 🫂"];

type JournalProps = {
  today: string;
  mood?: Mood | null;
  note?: string;
  ownNote?: DailyNote | null;
  partner?: string;
  partnerMood?: Mood;
  partnerMoodResponse?: MoodResponse | null;
  partnerNote?: string;
  partnerNoteRow?: DailyNote | null;
  canRewardPartnerMood?: boolean;
  moods: Mood[];
  letter?: ReactNode;
  memory?: ReactNode;
  sidebar?: ReactNode;
  preview?: boolean;
};

export function HomeJournal({
  today,
  mood,
  note,
  ownNote,
  partner,
  partnerMood,
  partnerMoodResponse,
  partnerNote,
  partnerNoteRow,
  canRewardPartnerMood = false,
  moods,
  letter,
  memory,
  sidebar,
  preview,
}: JournalProps) {
  const meta = mood && moodMeta(mood.value);
  const partnerMeta = partnerMood && moodMeta(partnerMood.value);
  const effectivePartnerNote = partnerNoteRow?.content ?? partnerNote;

  return (
    <section className="home-journal">
      <div className="journal-column">
        {letter}
        <Card id="mood" className="journal-mood">
          <div className="summary-title">
            <h2>{mood ? "今日心情" : "今天心情怎么样？"}</h2>
            <Heart data-mood-heart data-arrival="mood" size={19} aria-hidden="true" />
          </div>
          {mood && meta ? (
            <>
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
            </>
          ) : (
            <MoodSelector date={today} compact preview={preview} />
          )}

          {partner && (
            <div className="mt-4 rounded-2xl bg-rose-50/75 p-3.5">
              <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-brown">
                <span className="text-xs text-muted">{partner}的心情</span>
                {partnerMeta && <MoodIcon image={partnerMeta.image} label={partnerMeta.label} className="size-7" sizes="28px" />}
                <span>{partnerMeta?.label ?? "还没记录"}</span>
              </div>
              {partnerMood?.note && (
                <p className="mt-1.5 text-sm leading-6 text-brown">“{partnerMood.note}”</p>
              )}
              {partnerMoodResponse && (
                <div className="mt-2 rounded-xl bg-white/85 px-3 py-2 text-xs text-brown">
                  <span className="font-bold text-rose-500">你的回信：</span>
                  <span>{partnerMoodResponse.content}</span>
                  {partnerMoodResponse.coin_reward > 0 && (
                    <span className="ml-1.5 inline-flex items-center">
                      · <Coin value={partnerMoodResponse.coin_reward} className="text-xs" />
                    </span>
                  )}
                </div>
              )}
              {!preview && partnerMood && (
                <details className="mt-2.5">
                  <summary className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-rose-600">
                    <MessageCircleHeart className="size-3.5" />
                    {partnerMoodResponse ? "修改给 TA 的回应" : `回应 ${partner} 的心情`}
                  </summary>
                  <form action={respondToMoodAction} className="mt-2.5 space-y-2.5 rounded-2xl bg-white/90 p-3">
                    <input type="hidden" name="mood_id" value={partnerMood.id} />
                    <input type="hidden" name="return_to" value="/#mood" />
                    <div className="flex flex-wrap gap-1.5" aria-label="快捷暖心回应">
                      {QUICK_MOOD_REPLIES.map((text) => (
                        <button
                          key={text}
                          type="submit"
                          name="quick_content"
                          value={text}
                          className="rounded-full border border-rose-200 bg-rose-50/80 px-2.5 py-1 text-xs font-semibold text-brown transition hover:bg-rose-100"
                        >
                          {text}
                        </button>
                      ))}
                    </div>
                    <textarea
                      name="content"
                      className="field min-h-16 text-sm"
                      maxLength={300}
                      defaultValue={partnerMoodResponse?.content ?? ""}
                      placeholder={`写句想对 ${partner} 说的话…`}
                    />
                    {canRewardPartnerMood && (
                      <label className="flex items-center justify-between gap-2 text-xs font-bold text-brown">
                        <span>顺手塞点奶龙币（可选，仅首次生效）</span>
                        <input
                          name="coin_reward"
                          type="number"
                          min={0}
                          step={1}
                          defaultValue={partnerMoodResponse?.coin_reward ?? 0}
                          readOnly={Boolean(partnerMoodResponse?.reward_transaction_id)}
                          className="field w-24 py-1.5 text-xs"
                        />
                      </label>
                    )}
                    <SubmitButton className="w-full" pendingText="正在送出…">
                      <MessageCircleHeart className="size-4" />
                      {partnerMoodResponse ? "更新回应" : "送出暖心回应"}
                    </SubmitButton>
                  </form>
                </details>
              )}
            </div>
          )}

          {moods.length > 0 && (
            <details className="journal-details">
              <summary>最近 7 天 <ChevronDown /></summary>
              <MoodTrend moods={moods} dates={recentDates(7, today)} compact />
            </details>
          )}
        </Card>

        <Card className="journal-note">
          <h2><label htmlFor="daily-note">今日一句</label></h2>
          <form action={preview ? undefined : saveDailyNoteAction}>
            <input type="hidden" name="date" value={today} />
            <input type="hidden" name="return_to" value="/" />
            <textarea
              id="daily-note"
              data-arrival="daily-note"
              name="content"
              className="field"
              maxLength={240}
              required
              defaultValue={ownNote?.content ?? note ?? ""}
              placeholder="今天想留下什么？"
            />
            <SubmitButton pendingText="正在保存…">{(ownNote?.content ?? note) ? "更新这句话" : "留在今天"}</SubmitButton>
          </form>

          {ownNote?.reply_content && (
            <p className="mt-2.5 rounded-2xl bg-amber-50/85 px-3.5 py-2 text-xs text-brown">
              <span className="font-bold text-nailong-deep">{partner ?? "TA"} 回复你：</span>
              “{ownNote.reply_content}”
            </p>
          )}

          {partner && (
            <div className="mt-3 rounded-2xl bg-amber-50/70 p-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-bold text-nailong-deep">{partner}的今日一句</span>
              </div>
              <p className="mt-1 text-sm leading-6 text-brown">
                {effectivePartnerNote ? `“${effectivePartnerNote}”` : "今天还没留言"}
              </p>
              {partnerNoteRow?.reply_content && (
                <p className="mt-1.5 text-xs text-muted">
                  <span className="font-bold text-brown">你的回复：</span>“{partnerNoteRow.reply_content}”
                </p>
              )}
              {!preview && partnerNoteRow && (
                <form action={replyToDailyNoteAction} className="mt-2.5 flex items-center gap-2">
                  <input type="hidden" name="note_id" value={partnerNoteRow.id} />
                  <input type="hidden" name="return_to" value="/#daily-note" />
                  <input
                    name="reply"
                    maxLength={200}
                    required
                    defaultValue={partnerNoteRow.reply_content ?? ""}
                    placeholder={`回一句给 ${partner}…`}
                    className="field min-h-9 flex-1 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-brown px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    <Send className="size-3" />
                    回复
                  </button>
                </form>
              )}
            </div>
          )}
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
