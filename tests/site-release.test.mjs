import { test } from "node:test";
import assert from "node:assert/strict";
import { currentRelease, siteRelease, withSiteRelease } from "../lib/site-release.ts";

const older = { ...siteRelease, id: "previous", version: "previous", published_at: "2026-10-03T00:00:00Z" };
const newer = { ...siteRelease, id: "future", version: "future", published_at: "2027-01-01T00:00:00Z" };

test("site update appears once in a chronological release log", () => {
  assert.deepEqual(withSiteRelease([newer, older]), [newer, siteRelease, older]);
  const native = { ...siteRelease, id: "admin" };
  assert.deepEqual(withSiteRelease([native]), [native]);
  assert.equal(currentRelease(native, true), null);
});

test("keep mandatory notices and let later admin announcements supersede the bundled one", () => {
  const forced = { ...older, is_forced: true };
  assert.equal(currentRelease(forced, false), forced);
  assert.equal(currentRelease(forced, true), siteRelease);
  assert.equal(currentRelease(older, false), siteRelease);
  assert.equal(currentRelease(newer, false), newer);
  assert.equal(currentRelease(newer, true), null);
});
