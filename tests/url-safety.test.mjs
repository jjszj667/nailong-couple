import test from "node:test";
import assert from "node:assert/strict";
import { safeReturnTo } from "../lib/url-safety.ts";

test("preserves local paths, query strings and hashes", () => {
  for (const path of ["/", "/calendar/2026-12-24", "/日常?q=a%2Fb#today", "/?view=month"]) {
    assert.equal(safeReturnTo(path, "/fallback"), path);
  }
});

test("rejects external, ambiguous and non-string return targets", () => {
  for (const value of [
    null, undefined, new File([], "x"), "", "calendar", " //example.org",
    "//example.org", "///example.org", "https://example.org", "http:foo",
    "javascript:void(0)", "/\\example.org", "/foo\\bar", "/\n/example.org",
    "/\t/example.org", "/foo\0", "/%2fexample.org", "/%255cexample.org",
    "/%0d%0a/example.org", "/a/..//example.org", "/%2e%2e//example.org",
  ]) assert.equal(safeReturnTo(value, "/calendar"), "/calendar");
});
