import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { requireVerifiedAuth } from "@/lib/auth";
import { resolvePartnerProfile } from "@/lib/life";
import { createClient } from "@/lib/supabase/server";
import type { Profile, RelationshipSettings } from "@/types/database";

export const getCoupleContext = cache(async () => {
  const user = await requireVerifiedAuth();
  const supabase = await createClient();
  const [settingsRes, profilesRes] = await Promise.all([
    supabase.from("relationship_settings").select("*").eq("id", true).maybeSingle(),
    supabase
      .from("profiles")
      .select("id,nickname,avatar_url,role,created_at,updated_at")
      .order("created_at"),
  ]);
  const relationship = settingsRes.data as RelationshipSettings | null;
  const profiles = (profilesRes.data ?? []) as Profile[];
  const profile = profiles.find((item) => item.id === user.id);
  if (!profile) redirect("/login");
  const partner = resolvePartnerProfile(profile, profiles, relationship);
  return { profile, relationship, profiles, partner };
});

export async function signStorageUrls(
  bucket: string,
  paths: Array<string | null | undefined>,
  expiresIn = 3600,
): Promise<Map<string, string | null>> {
  const unique = [...new Set(paths.filter((path): path is string => Boolean(path)))];
  if (!unique.length) return new Map();
  const supabase = await createClient();
  const { data } = await supabase.storage.from(bucket).createSignedUrls(unique, expiresIn);
  return new Map(unique.map((path, index) => [path, data?.[index]?.signedUrl ?? null]));
}
