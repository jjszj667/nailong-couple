import assert from "node:assert/strict";
import test from "node:test";
import {
  checkinSettlementCutoff,
  completedByNormal,
  makeupReward,
  missedPenalty,
  needsCheckinSettlement,
} from "../lib/checkin-rules.ts";

test("two on-time or one on-time with makeup both complete the day", () => {
  assert.equal(completedByNormal(["normal", "normal"]), true);
  assert.equal(completedByNormal(["normal", "makeup"]), true);
  assert.equal(completedByNormal(["makeup", "makeup"]), false);
});

test("first makeup gets integer half, second gets zero", () => {
  assert.equal(makeupReward(10, 0), 5);
  assert.equal(makeupReward(9, 0), 4);
  assert.equal(makeupReward(10, 1), 0);
});

test("missing-day penalty is capped, never makes balance negative", () => {
  assert.deepEqual([1, 2, 3, 4, 20].map((day) => missedPenalty(day, 100).planned), [0, 3, 4, 5, 5]);
  assert.deepEqual(missedPenalty(4, 2), { planned: 5, actual: 2 });
  assert.deepEqual(missedPenalty(4, 0), { planned: 5, actual: 0 });
  assert.deepEqual(missedPenalty(1, 99), { planned: 0, actual: 0 });
});

test("checkin settlement cutoff flips at 22:00 Asia/Shanghai", () => {
  const before22 = new Date("2026-12-24T21:59:59+08:00");
  const at22 = new Date("2026-12-24T22:00:00+08:00");
  const midnight = new Date("2026-12-25T00:05:00+08:00");

  assert.equal(checkinSettlementCutoff(before22), "2026-12-23");
  assert.equal(checkinSettlementCutoff(at22), "2026-12-24");
  assert.equal(checkinSettlementCutoff(midnight), "2026-12-24");

  assert.equal(needsCheckinSettlement("2026-12-24", before22), false);
  assert.equal(needsCheckinSettlement("2026-12-23", before22), true);
  assert.equal(needsCheckinSettlement("2026-12-24", at22), true);
  assert.equal(needsCheckinSettlement("2026-12-25", at22), false);
  assert.equal(needsCheckinSettlement(null, before22), true);
});
