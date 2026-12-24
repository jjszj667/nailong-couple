import { getCurrentUser } from "@/lib/auth";

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (!(await getCurrentUser())) return new Response(null, { status: 401 });
  const { path } = await params;
  if (path.length < 2 || !/^v[345]$/.test(path[0]) ||
      !path.every(segment => /^[a-zA-Z0-9_-]+$/.test(segment))) {
    return new Response(null, { status: 404 });
  }
  const code = process.env.AMAP_SECURITY_CODE?.trim() || process.env.NEXT_PUBLIC_AMAP_SECURITY_CODE?.trim();
  if (!code) return new Response(null, { status: 503 });

  const upstream = new URL("https://restapi.amap.com/");
  upstream.pathname = "/" + path.join("/");
  for (const [name, value] of new URL(request.url).searchParams) {
    if (name.toLowerCase() !== "jscode") upstream.searchParams.append(name, value);
  }
  upstream.searchParams.set("jscode", code);
  try {
    const result = await fetch(upstream, {
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000),
    });
    return new Response(result.body, {
      status: result.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
