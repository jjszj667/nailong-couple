import assert from "node:assert/strict";
import test from "node:test";
import {
  JWKS_CACHE_TTL_MS,
  clearSupabaseJwksCache,
  getCachedSupabaseJwks,
  hasSupabaseAuthCookie,
  verifySupabaseSessionClaims,
} from "../lib/supabase/jwks.ts";

test("hasSupabaseAuthCookie detects single and chunked Supabase auth cookies", () => {
  assert.equal(hasSupabaseAuthCookie([]), false);
  assert.equal(hasSupabaseAuthCookie([{ name: "theme" }, { name: "sb-other" }]), false);
  assert.equal(
    hasSupabaseAuthCookie([{ name: "sb-zffktlapkdqgxjqrfcno-auth-token" }]),
    true,
  );
  assert.equal(
    hasSupabaseAuthCookie([{ name: "sb-zffktlapkdqgxjqrfcno-auth-token.0" }]),
    true,
  );
});

test("getCachedSupabaseJwks caches keys, deduplicates concurrent fetches, and expires after TTL", async () => {
  clearSupabaseJwksCache();
  let calls = 0;
  let currentTime = 1_000;
  const sampleKey = { kid: "k1", kty: "EC", alg: "ES256" };
  const fakeFetch = async () => {
    calls += 1;
    await Promise.resolve();
    return new Response(JSON.stringify({ keys: [sampleKey] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  const [first, second] = await Promise.all([
    getCachedSupabaseJwks("https://demo.supabase.co/", fakeFetch, () => currentTime),
    getCachedSupabaseJwks("https://demo.supabase.co", fakeFetch, () => currentTime),
  ]);
  assert.equal(calls, 1);
  assert.deepEqual(first, { keys: [sampleKey] });
  assert.deepEqual(second, { keys: [sampleKey] });

  currentTime += JWKS_CACHE_TTL_MS - 1;
  await getCachedSupabaseJwks("https://demo.supabase.co", fakeFetch, () => currentTime);
  assert.equal(calls, 1);

  currentTime += 2;
  await getCachedSupabaseJwks("https://demo.supabase.co", fakeFetch, () => currentTime);
  assert.equal(calls, 2);
});

test("getCachedSupabaseJwks degrades gracefully on fetch error without poisoning cache", async () => {
  clearSupabaseJwksCache();
  let shouldFail = true;
  const fakeFetch = async () => {
    if (shouldFail) throw new Error("network down");
    return new Response(JSON.stringify({ keys: [{ kid: "k2", kty: "EC" }] }), {
      status: 200,
    });
  };

  const failed = await getCachedSupabaseJwks("https://retry.supabase.co", fakeFetch);
  assert.deepEqual(failed, { keys: [] });

  shouldFail = false;
  const recovered = await getCachedSupabaseJwks("https://retry.supabase.co", fakeFetch);
  assert.equal(recovered.keys.length, 1);
});

test("verifySupabaseSessionClaims passes cached JWKS to getClaims and extracts user", async () => {
  clearSupabaseJwksCache();
  const sampleKey = { kid: "k3", kty: "EC", alg: "ES256" };
  await getCachedSupabaseJwks(
    "https://verify.supabase.co",
    async () => new Response(JSON.stringify({ keys: [sampleKey] }), { status: 200 }),
  );

  let receivedOptions;
  const fakeSupabase = {
    auth: {
      async getClaims(_jwt, options) {
        receivedOptions = options;
        return {
          data: {
            claims: { sub: "user-123", email: "couple@example.com" },
            header: {},
            signature: new Uint8Array(),
          },
          error: null,
        };
      },
    },
  };

  const user = await verifySupabaseSessionClaims(
    fakeSupabase,
    "https://verify.supabase.co",
  );
  assert.deepEqual(receivedOptions, { jwks: { keys: [sampleKey] } });
  assert.deepEqual(user, { id: "user-123", email: "couple@example.com" });
});
