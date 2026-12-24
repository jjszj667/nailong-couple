export function makeupReward(normalReward: number, priorMakeups: number) {
  return priorMakeups === 0 ? Math.floor(normalReward / 2) : 0;
}

export function missedPenalty(streak: number, available: number) {
  const planned = streak <= 1 ? 0 : streak === 2 ? 3 : streak === 3 ? 4 : 5;
  return { planned, actual: Math.min(Math.max(available, 0), planned) };
}

export function completedByNormal(checkinKinds: readonly string[]) {
  return checkinKinds.includes("normal");
}

export function checkinSettlementCutoff(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const today = `${pick("year")}-${pick("month")}-${pick("day")}`;
  const rawHour = Number(pick("hour"));
  const hour = rawHour === 24 ? 0 : rawHour;
  if (hour >= 22) return today;
  return new Date(new Date(`${today}T12:00:00+08:00`).getTime() - 86_400_000)
    .toISOString()
    .slice(0, 10);
}

export function needsCheckinSettlement(
  nextDate: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!nextDate) return true;
  return nextDate <= checkinSettlementCutoff(now);
}
