import { AlertTriangle, ChevronDown, HardDrive, ScanSearch, Trash2 } from "lucide-react";
import {
  cleanupExpiredTrashAction,
  cleanupOrphanStorageAction,
  saveRelationshipAction,
  updateSettingsAction,
  updateStorageWarningAction,
} from "@/app/actions";
import { getAdminSettings } from "@/lib/data";
import { getRelationshipData } from "@/lib/life-data";
import { getStorageAdminData } from "@/lib/storage-admin";
import { Card } from "@/components/ui/card";
import { ConfirmSubmitButton } from "@/components/ui/confirm-submit-button";
import { EmptyState } from "@/components/ui/empty-state";
import { Flash } from "@/components/ui/flash";
import { SubmitButton } from "@/components/ui/submit-button";

function size(bytes: number) {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(2)} MB`
    : `${Math.round(bytes / 1024)} KB`;
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const [settings, relationship, storage, flash] = await Promise.all([
    getAdminSettings(),
    getRelationshipData(),
    getStorageAdminData(),
    searchParams,
  ]);
  const value = (key: string) =>
    settings.find((item) => item.key === key)?.value ?? 0;
  const fields = [
    ["lunch_reward", "午间限时签到奖励"],
    ["dinner_reward", "晚间限时签到奖励"],
    ["daily_complete_reward", "完整签到奖励"],
    ["streak_7_reward", "连续 7 天奖励"],
    ["streak_30_reward", "连续 30 天奖励"],
    ["mood_checkin_reward", "每日首次心情奖励"],
  ] as const;
  const storageOverWarning = storage.totalSize >= storage.warningMb * 1024 * 1024;

  return (
    <div>
      <div className="mb-5">
        <h2 className="text-xl font-black text-brown">系统设置</h2>
      </div>
      <Flash {...flash} />
      <div className="space-y-6">
        <Card>
          <h3 className="mb-4 font-black text-brown">我们的纪念日</h3>
          <form action={saveRelationshipAction} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-brown">
                关系标题
                <input
                  name="relationship_title"
                  className="field mt-2"
                  defaultValue={relationship.settings?.title ?? "我们认识"}
                  maxLength={30}
                  required
                />
              </label>
              <label className="block text-sm font-semibold text-brown">
                开始日期
                <input
                  name="relationship_start_date"
                  type="date"
                  className="field mt-2"
                  defaultValue={relationship.settings?.start_date ?? ""}
                  required
                />
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["a", "b"] as const).map((side) => (
                <label
                  key={side}
                  className="block text-sm font-semibold text-brown"
                >
                  关系成员 {side.toUpperCase()}
                  <select
                    name={`partner_${side}_id`}
                    className="field mt-2"
                    defaultValue={
                      side === "a"
                        ? (relationship.settings?.partner_a_id ?? "")
                        : (relationship.settings?.partner_b_id ?? "")
                    }
                  >
                    <option value="">暂不指定</option>
                    {relationship.profiles.map((profile) => (
                      <option key={profile.id} value={profile.id}>
                        {profile.nickname}（{profile.role}）
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <SubmitButton pendingText="保存中…">保存关系设置</SubmitButton>
          </form>
        </Card>

        <Card>
          <h3 className="mb-4 font-black text-brown">奶龙币奖励规则</h3>
          <form action={updateSettingsAction} className="space-y-4">
            {fields.map(([key, label]) => (
              <label
                key={key}
                className="grid items-center gap-2 rounded-2xl bg-amber-50 p-4 sm:grid-cols-[1fr_10rem]"
              >
                <span className="text-sm font-bold text-brown">{label}</span>
                <input
                  name={key}
                  type="number"
                  min={0}
                  step={1}
                  className="field"
                  defaultValue={value(key)}
                  required
                />
              </label>
            ))}
            <SubmitButton pendingText="正在保存规则…">保存全部设置</SubmitButton>
          </form>
        </Card>

        <Card id="storage" className="scroll-mt-24">
          <details className="journal-details" open={storageOverWarning || storage.orphans.length > 0}>
            <summary className="flex cursor-pointer items-center justify-between font-black text-brown">
              <span>存储与回收站维护（已用 {size(storage.totalSize)} · {storage.files.length} 个文件）</span>
              <ChevronDown className="size-4" />
            </summary>
            <div className="mt-4 space-y-5">
              {storageOverWarning && (
                <div className="flex items-start gap-3 rounded-2xl border border-orange-200 bg-orange-50 p-4 text-sm text-brown">
                  <AlertTriangle className="mt-0.5 size-5 shrink-0 text-orange" />
                  <p>当前总占用已超过提醒阈值 {storage.warningMb} MB，建议检查超大文件或过期回收站。</p>
                </div>
              )}

              <div className="grid gap-2 sm:grid-cols-2">
                {storage.bucketStats.map((item) => (
                  <div key={item.bucket} className="flex justify-between rounded-2xl bg-stone-50 px-4 py-3 text-sm">
                    <span className="font-bold text-brown">{item.bucket}</span>
                    <span className="text-muted">{item.count} 个 · {size(item.size)}</span>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 xl:grid-cols-2">
                <div className="rounded-2xl border border-line p-4">
                  <h4 className="font-black text-brown">超出建议大小</h4>
                  {storage.oversized.length ? (
                    <div className="mt-3 max-h-60 space-y-2 overflow-auto">
                      {storage.oversized.map((item) => (
                        <div key={`${item.bucket}/${item.path}`} className="rounded-2xl bg-orange-50 p-3 text-xs">
                          <p className="break-all font-bold text-brown">{item.path}</p>
                          <p className="mt-1 text-muted">{item.bucket} · {size(item.size)}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState icon={HardDrive} title="没有超大文件" description="现有图片都在建议阈值内。" variant="technical" size="sm" />
                  )}
                </div>

                <div className="rounded-2xl border border-line p-4">
                  <h4 className="font-black text-brown">孤立文件扫描</h4>
                  <p className="mt-1 text-xs leading-5 text-muted">仅列出上传超过 24 小时且无引用的可见文件。回收站记录也算有效引用。</p>
                  {storage.orphans.length ? (
                    <>
                      <div className="mt-3 max-h-52 space-y-2 overflow-auto">
                        {storage.orphans.map((item) => (
                          <div key={`${item.bucket}/${item.path}`} className="rounded-2xl bg-stone-50 p-3 text-xs">
                            <p className="break-all font-bold text-brown">{item.path}</p>
                            <p className="mt-1 text-muted">{item.bucket} · {size(item.size)}</p>
                          </div>
                        ))}
                      </div>
                      <form action={cleanupOrphanStorageAction} className="mt-4">
                        <input type="hidden" name="confirmation" value="DELETE_ORPHANS" />
                        {storage.orphans.map((item) => (
                          <input
                            key={item.objectId}
                            type="hidden"
                            name="candidate"
                            value={JSON.stringify([item.objectId, item.bucket, item.path])}
                          />
                        ))}
                        <ConfirmSubmitButton
                          message={`将永久删除扫描出的 ${storage.orphans.length} 个孤立文件，不可恢复，确定继续吗？`}
                          className="bg-red-600 text-white"
                        >
                          <Trash2 className="size-4" />确认清理孤立文件
                        </ConfirmSubmitButton>
                      </form>
                    </>
                  ) : (
                    <EmptyState icon={ScanSearch} title="没有发现孤立文件" description="目前没有达到清理条件的文件。" variant="technical" size="sm" />
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-end gap-4 border-t border-line pt-4">
                <form action={updateStorageWarningAction} className="flex flex-wrap items-end gap-3">
                  <label className="text-sm font-bold text-brown">
                    容量提醒阈值（MB）
                    <input name="warning_mb" type="number" min={50} max={100000} className="field mt-2 w-40" defaultValue={storage.warningMb} />
                  </label>
                  <SubmitButton pendingText="保存中…">保存阈值</SubmitButton>
                </form>
                <form action={cleanupExpiredTrashAction}>
                  <input type="hidden" name="confirmation" value="DELETE_EXPIRED_TRASH" />
                  <ConfirmSubmitButton
                    message="将永久删除回收站中超过 30 天的记录和照片，不可恢复，确定继续吗？"
                    className="bg-stone-100 text-red-600 shadow-none"
                  >
                    <Trash2 className="size-4" />清理 30 天前回收站
                  </ConfirmSubmitButton>
                </form>
              </div>
            </div>
          </details>
        </Card>
      </div>
    </div>
  );
}
