import type { SupabaseClient } from "@supabase/supabase-js";

type GetClaimsOptions = NonNullable<
  Parameters<SupabaseClient["auth"]["getClaims"]>[1]
>;
export type SupabaseJwks = NonNullable<GetClaimsOptions["jwks"]>;

export type VerifiedAuthUser = {
  id: string;
  email: string | null;
};

export const JWKS_CACHE_TTL_MS = 10 * 60 * 1000;
const JWKS_FETCH_TIMEOUT_MS = 5_000;
const AUTH_COOKIE_PATTERN = /^sb-.+-auth-token(?:\.\d+)?$/;

type CacheEntry = {
  jwks: SupabaseJwks;
  expiresAt: number;
};

const jwksCache = new Map<string, CacheEntry>();
const jwksInFlight = new Map<string, Promise<SupabaseJwks>>();

export function hasSupabaseAuthCookie(
  cookies: ReadonlyArray<{ name: string }>,
): boolean {
  return cookies.some((cookie) => AUTH_COOKIE_PATTERN.test(cookie.name));
}

export function clearSupabaseJwksCache() {
  jwksCache.clear();
  jwksInFlight.clear();
}

export async function getCachedSupabaseJwks(
  supabaseUrl: string,
  fetchImpl: typeof fetch = fetch,
  now: () => number = Date.now,
): Promise<SupabaseJwks> {
  const baseUrl = supabaseUrl.replace(/\/+$/, "");
  const cached = jwksCache.get(baseUrl);
  if (cached && cached.expiresAt > now()) {
    return cached.jwks;
  }

  const pending = jwksInFlight.get(baseUrl);
  if (pending) return pending;

  const request = (async (): Promise<SupabaseJwks> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), JWKS_FETCH_TIMEOUT_MS);
    try {
      const response = await fetchImpl(`${baseUrl}/auth/v1/.well-known/jwks.json`, {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) return { keys: [] };
      const body = (await response.json()) as { keys?: SupabaseJwks["keys"] };
      if (!Array.isArray(body?.keys) || body.keys.length === 0) {
        return { keys: [] };
      }
      const jwks: SupabaseJwks = { keys: body.keys };
      jwksCache.set(baseUrl, { jwks, expiresAt: now() + JWKS_CACHE_TTL_MS });
      return jwks;
    } catch {
      return { keys: [] };
    } finally {
      clearTimeout(timer);
      jwksInFlight.delete(baseUrl);
    }
  })();

  jwksInFlight.set(baseUrl, request);
  return request;
}

export async function verifySupabaseSessionClaims(
  supabase: Pick<SupabaseClient, "auth">,
  supabaseUrl: string,
): Promise<VerifiedAuthUser | null> {
  const jwks = await getCachedSupabaseJwks(supabaseUrl);
  const { data, error } = await supabase.auth.getClaims(
    undefined,
    jwks.keys.length > 0 ? { jwks } : undefined,
  );
  if (error || !data?.claims?.sub) return null;
  const email =
    typeof data.claims.email === "string" ? data.claims.email : null;
  return { id: String(data.claims.sub), email };
}
