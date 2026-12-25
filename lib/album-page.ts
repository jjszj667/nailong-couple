export const ALBUM_PAGE_SIZE = 24;

type AlbumKey = {
  date: string;
  createdAt: string;
  sourceId: string;
  source: "checkin" | "memory";
};

// PostgREST returns UTC timestamps with variable fractional precision.
// Keep microseconds so multiple photos uploaded together have a stable order.
function sortKey(row: AlbumKey) {
  const fraction = row.createdAt.match(/\.(\d+)/)?.[1] ?? "";
  return [row.date, row.createdAt.slice(0, 19), fraction.padEnd(6, "0"), row.sourceId, row.source].join("~");
}

export function readAlbumCursor(value?: string) {
  if (typeof value !== "string" || value.length > 100) return null;
  const [direction, date, time, fraction, sourceId, source, ...extra] = value.split("~");
  if (extra.length || (direction !== "older" && direction !== "newer") ||
    (source !== "checkin" && source !== "memory") ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(time) ||
    !/^\d{6}$/.test(fraction) ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(sourceId)) return null;
  if (![date + "T00:00:00", time].every(stamp => {
    const parsed = new Date(stamp + "Z");
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 19) === stamp && !stamp.startsWith("0000");
  })) return null;
  return { newer: direction === "newer", date, createdAt: time + "." + fraction + "Z", sourceId, source };
}

type Cursor = NonNullable<ReturnType<typeof readAlbumCursor>>;

// Both tables use the same compound boundary, even if one supplied all 24 rows.
export function albumBoundary(cursor: Cursor, source: AlbumKey["source"]) {
  const column = source === "checkin" ? "checkin_date" : "photo_date";
  const { date, createdAt, sourceId, newer } = cursor;
  const op = newer ? "gt" : "lt";
  const inclusive = newer ? source > cursor.source : source < cursor.source;
  return [
    `${column}.${op}.${date}`,
    `and(${column}.eq.${date},created_at.${op}.${createdAt})`,
    `and(${column}.eq.${date},created_at.eq.${createdAt},id.${op}${inclusive ? "e" : ""}.${sourceId})`,
  ].join(",");
}

export function albumPage<T extends AlbumKey>(rows: T[], cursor: Cursor | null) {
  const newer = Boolean(cursor?.newer);
  const more = rows.length > ALBUM_PAGE_SIZE;
  const sorted = rows.slice().sort((a, b) => {
    const left = sortKey(a), right = sortKey(b);
    if (left === right) return 0;
    return (left < right) === newer ? -1 : 1;
  });
  const items = sorted.slice(0, ALBUM_PAGE_SIZE);
  if (newer) items.reverse();
  const first = items[0], last = items.at(-1);
  return {
    items,
    previous: first && (newer ? more : cursor) ? "newer~" + sortKey(first) : null,
    next: last && (newer ? cursor : more) ? "older~" + sortKey(last) : null,
  };
}
