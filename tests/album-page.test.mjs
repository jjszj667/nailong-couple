import test from "node:test";
import assert from "node:assert/strict";
import { albumBoundary, albumPage, readAlbumCursor } from "../lib/album-page.ts";

const photo = (index, source = "memory") => ({
  date: "2026-12-25",
  createdAt: "2026-12-25T03:04:05.12+00:00",
  sourceId: "00000000-0000-4000-8000-" + String(index).padStart(12, "0"),
  source,
});

test("merged album moves both ways across checkin, memory and report sources", () => {
  const sources = ["checkin", "memory", "report"];
  const rows = Array.from({ length: 53 }, (_, i) => photo(53 - i, sources[i % 3]));
  const first = albumPage(rows.slice(0, 25).reverse(), null);
  assert.equal(first.previous, null);
  assert.deepEqual(first.items, rows.slice(0, 24));
  const cursor = readAlbumCursor(first.next);
  assert.equal(cursor.sourceId, rows[23].sourceId);
  assert.equal(cursor.createdAt, "2026-12-25T03:04:05.120000Z");
  assert.match(albumBoundary(cursor, "memory"), /^photo_date\.lt\./);
  assert.match(albumBoundary(cursor, "checkin"), /^checkin_date\.lt\./);
  assert.match(albumBoundary(cursor, "report"), /^report_date\.lt\./);
  const second = albumPage(rows.slice(24), cursor);
  const last = albumPage(rows.slice(48), readAlbumCursor(second.next));
  assert.equal(last.next, null);
  assert.deepEqual([...first.items, ...second.items, ...last.items], rows);
  const back = readAlbumCursor(last.previous);
  assert.match(albumBoundary(back, "report"), /^report_date\.gt\./);
  assert.deepEqual(albumPage(rows.slice(0, 48), back), second);
  assert.deepEqual(albumPage(rows.slice(0, 24), readAlbumCursor(second.previous)), first);
});

test("album sorts by day, microsecond and id, with no phantom page at 24", () => {
  const rows = Array.from({ length: 24 }, (_, i) => photo(i));
  rows[0].createdAt = "2026-12-25T03:04:05.120001+00:00";
  rows[23].date = "2026-12-24";
  const { items, next } = albumPage(rows, null);
  assert.equal(items[0], rows[0]);
  assert.equal(items.at(-1), rows[23]);
  assert.equal(next, null);
});

test("malformed album boundaries cannot become query filters", () => {
  const { next } = albumPage(Array.from({ length: 25 }, (_, i) => photo(i)), null);
  for (const value of [undefined, [], "", next + ",id.gt.0", next.replace("12-25", "02-30"), next.replace("older", "bad")]) {
    assert.equal(readAlbumCursor(value), null);
  }
});
