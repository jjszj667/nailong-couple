import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const session = await getCurrentUser();
  return Response.json(
    { userId: session?.profile.id ?? null },
    {
      status: 200,
      headers: {
        "Cache-Control": "private, no-store",
      },
    },
  );
}
