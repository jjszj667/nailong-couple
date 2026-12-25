import "server-only";

import { requireAdmin } from "@/lib/auth";
import { isMissingReportSchemaError } from "@/lib/report-tags";
import { createClient } from "@/lib/supabase/server";

export type StorageObjectInfo = {
  bucket: string;
  path: string;
  objectId: string;
  size: number;
  createdAt: string | null;
};

const buckets = ["checkin-images", "life-images", "report-images", "product-images", "avatars"] as const;

async function listFolder(bucket: string, prefix = "", depth = 0): Promise<StorageObjectInfo[]> {
  if (depth > 8) return [];
  const supabase = await createClient();
  const result: StorageObjectInfo[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await supabase.storage.from(bucket).list(prefix, { limit: 100, offset, sortBy: { column: "name", order: "asc" } });
    if (error) {
      if (bucket === "report-images" && isMissingReportSchemaError(error)) return [];
      throw error;
    }
    const items = data ?? [];
    for (const item of items) {
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      if (!item.id && !item.metadata) {
        result.push(...(await listFolder(bucket, path, depth + 1)));
      } else {
        result.push({ bucket, path, objectId: item.id ?? "", size: Number(item.metadata?.size ?? 0), createdAt: item.created_at ?? null });
      }
    }
    if (items.length < 100) break;
  }
  return result;
}

// Bound requests by actual object names. Never classify a truncated batch as orphaned.
async function getReferencedPaths(files: StorageObjectInfo[]) {
  const supabase = await createClient();
  const references = new Set<string>();
  const sources = {
    "checkin-images": ["checkins", "image_url"],
    "report-images": ["couple_reports", "image_url"],
    "product-images": ["products", "image_url"],
    avatars: ["profiles", "avatar_url"],
  } as const;
  await Promise.all(buckets.map(async (bucket) => {
    const paths = files.filter(item => item.bucket === bucket).map(item => item.path);
    for (let i = 0; i < paths.length; i += 40) {
      const batch = paths.slice(i, i + 40);
      if (bucket === "life-images") {
        // RLS hides a partner's trash even from the storage administrator.
        const { data, error } = await supabase.rpc("referenced_life_paths", { paths: batch });
        if (error) throw error;
        if (!Array.isArray(data)) throw new Error("无法确认生活图片引用。");
        for (const path of data) references.add(bucket + "/" + path);
        continue;
      }
      const [table, column] = sources[bucket];
      const { data, error, count } = await supabase.from(table)
        .select(column === "image_url" ? "path:image_url" : "path:avatar_url", { count: "exact" }).in(column, batch);
      if (error) throw error;
      if (!data || count !== data.length) throw new Error("图片引用查询不完整，已停止清理。");
      for (const row of data) references.add(bucket + "/" + row.path);
    }
  }));
  return references;
}

function thresholdFor(item: StorageObjectInfo) {
  if (item.bucket === "avatars") return 200 * 1024;
  if (item.bucket === "checkin-images") return 500 * 1024;
  if (item.bucket === "report-images") return 500 * 1024;
  if (item.bucket === "product-images") return 500 * 1024;
  return 800 * 1024;
}

export async function getStorageAdminData() {
  await requireAdmin();
  const supabase = await createClient();
  const [filesByBucket, settingRes] = await Promise.all([
    Promise.all(buckets.map((bucket) => listFolder(bucket))),
    supabase.from("system_settings").select("*").eq("key", "warning_storage_mb").maybeSingle(),
  ]);
  const files = filesByBucket.flat();
  const references = await getReferencedPaths(files);
  const now = Date.now();
  const recentBoundary = now - 30 * 86_400_000;
  const totalSize = files.reduce((sum, item) => sum + item.size, 0);
  const recent = files.filter((item) => item.createdAt && new Date(item.createdAt).getTime() >= recentBoundary);
  return {
    files,
    totalSize,
    averageSize: files.length ? Math.round(totalSize / files.length) : 0,
    recentCount: recent.length,
    recentSize: recent.reduce((sum, item) => sum + item.size, 0),
    largest: [...files].sort((a, b) => b.size - a.size).slice(0, 10),
    oversized: files.filter((item) => item.size > thresholdFor(item)).sort((a, b) => b.size - a.size),
    orphans: files.filter(item => !references.has(item.bucket + "/" + item.path) &&
      Boolean(item.objectId && item.createdAt && Date.parse(item.createdAt) < now - 86_400_000)),
    warningMb: Number(settingRes.data?.value ?? 800),
    bucketStats: buckets.map((bucket) => {
      const matches = files.filter((item) => item.bucket === bucket);
      return { bucket, count: matches.length, size: matches.reduce((sum, item) => sum + item.size, 0) };
    }),
  };
}

// Match the exact objects shown in the confirmation screen, then recheck references.
export async function deleteConfirmedOrphans(confirmed: Set<string>) {
  const { orphans } = await getStorageAdminData();
  const supabase = await createClient();
  let removed = 0;
  let attempted = 0;
  for (const bucket of buckets) {
    const files = orphans.filter(item => item.bucket === bucket &&
      confirmed.has(JSON.stringify([item.objectId, bucket, item.path])));
    for (let index = 0; index < files.length; index += 40) {
      const batch = files.slice(index, index + 40);
      const refs = await getReferencedPaths(batch);
      const paths = batch.filter(item => !refs.has(bucket + "/" + item.path)).map(item => item.path);
      if (!paths.length) continue;
      attempted += paths.length;
      try {
        const result = await supabase.storage.from(bucket).remove(paths);
        if (!result.error) removed += result.data?.length ?? 0;
      } catch { /* Report this batch as unconfirmed. */ }
    }
  }
  return { removed, skipped: confirmed.size - attempted, failed: attempted - removed };
}
