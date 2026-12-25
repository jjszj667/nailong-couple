"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { ChevronDown, Dices, MapPin, Plus, Sparkles, X } from "lucide-react";
import { buildMealPool, pickRandomMeal, type MealIdea } from "@/lib/meal-roulette";
import { Card } from "@/components/ui/card";

const STORAGE_KEY = "jj-custom-meals";
const EMPTY_CUSTOMS: string[] = [];
let cachedRaw: string | null | undefined;
let cachedCustoms: string[] = EMPTY_CUSTOMS;

function readCustomsSnapshot(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedCustoms;
    cachedRaw = raw;
    const parsed = JSON.parse(raw || "[]");
    cachedCustoms = Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string").slice(0, 20)
      : EMPTY_CUSTOMS;
    return cachedCustoms;
  } catch {
    return EMPTY_CUSTOMS;
  }
}

function subscribeCustoms(notify: () => void) {
  function onStorage(event: StorageEvent) {
    if (!event.key || event.key === STORAGE_KEY) notify();
  }
  window.addEventListener(STORAGE_KEY, notify);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(STORAGE_KEY, notify);
    window.removeEventListener("storage", onStorage);
  };
}

export function MealRoulette({ savedPlaces }: { savedPlaces: string[] }) {
  const customs = useSyncExternalStore(subscribeCustoms, readCustomsSnapshot, () => EMPTY_CUSTOMS);
  const [draft, setDraft] = useState("");
  const [picked, setPicked] = useState<MealIdea | null>(null);
  const [rolling, setRolling] = useState(false);

  const pool = useMemo(() => buildMealPool(savedPlaces, customs), [savedPlaces, customs]);

  function saveCustoms(next: string[]) {
    try {
      const raw = JSON.stringify(next);
      localStorage.setItem(STORAGE_KEY, raw);
      cachedRaw = raw;
      cachedCustoms = next;
    } catch {
      cachedCustoms = next;
    }
    window.dispatchEvent(new Event(STORAGE_KEY));
  }

  function spin() {
    if (rolling || pool.length === 0) return;
    setRolling(true);
    let ticks = 0;
    const target = pickRandomMeal(pool, picked?.label);
    const timer = window.setInterval(() => {
      ticks += 1;
      setPicked(pool[ticks % pool.length]);
      if (ticks >= 8) {
        window.clearInterval(timer);
        setPicked(target);
        setRolling(false);
      }
    }, 65);
  }

  function addCustom() {
    const clean = draft.trim().slice(0, 30);
    if (!clean || customs.includes(clean)) return;
    saveCustoms([clean, ...customs].slice(0, 20));
    setDraft("");
  }

  return (
    <Card className="mb-4 py-3.5">
      <details className="journal-details">
        <summary className="flex cursor-pointer items-center justify-between gap-2 text-sm font-black text-brown">
          <span className="inline-flex items-center gap-2">
            <Dices className="size-4 text-nailong-deep" />
            今天吃什么？摇一摇决定
            {picked && !rolling && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-brown">
                {picked.label}
              </span>
            )}
          </span>
          <ChevronDown className="size-4 text-muted" />
        </summary>

        <div className="mt-3.5 space-y-3 border-t border-line pt-3">
          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl bg-amber-50/85 p-4 sm:flex-row">
            <div className="text-center sm:text-left">
              <p className="text-xs font-bold text-muted">
                已联动 {savedPlaces.length} 个美食足迹 · 共 {pool.length} 个备选
              </p>
              <p className="mt-1 text-lg font-black text-brown" aria-live="polite">
                {picked ? (
                  <span className="inline-flex items-center gap-1.5">
                    {picked.source === "place" && <MapPin className="size-4 text-rose-500" />}
                    {picked.source === "custom" && <Sparkles className="size-4 text-nailong-deep" />}
                    {picked.label}
                  </span>
                ) : (
                  "纠结吃哪家？点右边摇一个！"
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={spin}
              disabled={rolling}
              className="pill-button shrink-0 px-5"
            >
              <Dices className={`size-4 ${rolling ? "animate-spin" : ""}`} />
              {rolling ? "正在摇…" : picked ? "换一个" : "摇一摇吃什么"}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addCustom();
                }
              }}
              maxLength={30}
              placeholder="加一个你们常吃的店或菜名…"
              className="field min-h-9 flex-1 px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={addCustom}
              className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-stone-100 px-3 py-1.5 text-xs font-bold text-brown hover:bg-stone-200"
            >
              <Plus className="size-3.5" />
              加入盲盒
            </button>
          </div>

          {customs.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {customs.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-brown shadow-2xs"
                >
                  {item}
                  <button
                    type="button"
                    aria-label={`移除${item}`}
                    onClick={() => saveCustoms(customs.filter((x) => x !== item))}
                    className="text-muted hover:text-brown"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </details>
    </Card>
  );
}
