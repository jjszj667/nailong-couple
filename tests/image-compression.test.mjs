import assert from "node:assert/strict";
import test from "node:test";
import { compressImage } from "../lib/image-compression.ts";

test("an exhausted photo budget rejects before decoding", async () => {
  const file = new File(["image"], "photo.png", { type: "image/png" });
  await assert.rejects(compressImage(file, "memory", 0), /请分两次上传/);
});
