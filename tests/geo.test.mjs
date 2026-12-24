import assert from "node:assert/strict";
import test from "node:test";
import { amapMarkerUrl, reportRewardFor, wgs84ToGcj02 } from "../lib/geo.ts";

test("wgs84ToGcj02 converts Beijing Tiananmen accurately", () => {
  // 北京天安门 WGS-84 参考坐标 -> GCJ-02 约 (39.908722, 116.397499)
  const wgsLat = 39.907333;
  const wgsLng = 116.391244;
  const result = wgs84ToGcj02(wgsLat, wgsLng);

  const dLat = result.lat - wgsLat;
  const dLng = result.lng - wgsLng;
  assert.ok(Math.abs(dLat - 0.001404) < 1e-4, `unexpected dLat: ${dLat}`);
  assert.ok(Math.abs(dLng - 0.006244) < 1e-4, `unexpected dLng: ${dLng}`);
  assert.ok(Math.abs(result.lat - 39.908737) < 1e-5, `lat mismatch: ${result.lat}`);
  assert.ok(Math.abs(result.lng - 116.397488) < 1e-5, `lng mismatch: ${result.lng}`);
});

test("wgs84ToGcj02 leaves coordinates outside China unchanged", () => {
  const tokyo = wgs84ToGcj02(35.6762, 139.6503);
  assert.deepEqual(tokyo, { lat: 35.6762, lng: 139.6503 });

  const newYork = wgs84ToGcj02(40.7128, -74.006);
  assert.deepEqual(newYork, { lat: 40.7128, lng: -74.006 });
});

test("amapMarkerUrl builds a valid Gaode marker deep link", () => {
  const url = amapMarkerUrl(39.908737, 116.397488, "天安门");
  assert.equal(
    url,
    "https://uri.amap.com/marker?position=116.397488,39.908737&name=%E5%A4%A9%E5%AE%89%E9%97%A8&coordinate=gaode&callnative=1",
  );
});

test("reportRewardFor caps daily report rewards at 10 coins", () => {
  assert.equal(reportRewardFor(0), 2);
  assert.equal(reportRewardFor(8), 2);
  assert.equal(reportRewardFor(9), 1);
  assert.equal(reportRewardFor(10), 0);
  assert.equal(reportRewardFor(12), 0);
});
