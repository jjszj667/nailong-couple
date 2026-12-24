import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv, hasSupabaseEnv } from "@/lib/supabase/env";

// EdgeOne middleware has no native WebSocket. Session refresh only uses HTTP.
class NoRealtimeTransport {
  constructor() {
    throw new Error("Realtime is unavailable in the session proxy");
  }
}

export async function proxy(request: NextRequest) {
  if (!hasSupabaseEnv()) return NextResponse.next();
  const { url, anonKey } = getSupabaseEnv();
  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, anonKey, {
    realtime: { transport: globalThis.WebSocket ?? (NoRealtimeTransport as unknown as typeof WebSocket) },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookies, headers) {
        for (const { name, value } of cookies) request.cookies.set(name, value);
        const previous = response.cookies.getAll();
        response = NextResponse.next({ request });
        for (const cookie of previous) response.cookies.set(cookie);
        for (const { name, value, options } of cookies) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });
  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|eot)$).*)"],
};
