import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseEnv, hasSupabaseEnv } from "@/lib/supabase/env";
import {
  hasSupabaseAuthCookie,
  verifySupabaseSessionClaims,
  type VerifiedAuthUser,
} from "@/lib/supabase/jwks";
import type { Profile } from "@/types/database";

export const getVerifiedAuth = cache(async (): Promise<VerifiedAuthUser | null> => {
  if (!hasSupabaseEnv()) return null;
  const cookieStore = await cookies();
  if (!hasSupabaseAuthCookie(cookieStore.getAll())) return null;
  const supabase = await createClient();
  const { url } = getSupabaseEnv();
  return verifySupabaseSessionClaims(supabase, url);
});

export async function requireVerifiedAuth(): Promise<VerifiedAuthUser> {
  const user = await getVerifiedAuth();
  if (!user) redirect("/login");
  return user;
}

export const getCurrentUser = cache(async () => {
  const user = await getVerifiedAuth();
  if (!user) return null;
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("id,nickname,avatar_url,role,created_at,updated_at")
    .eq("id", user.id)
    .maybeSingle();

  return profile ? { user, profile: profile as Profile } : null;
});

export async function requireUser() {
  const session = await getCurrentUser();
  if (!session) redirect("/login");
  return session;
}

export async function requireAdmin() {
  const session = await requireUser();
  if (session.profile.role !== "admin") redirect("/");
  return session;
}
