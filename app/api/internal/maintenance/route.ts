import { cronAuthorized } from "@/runtime/cron-auth.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!cronAuthorized(req.headers.get("authorization"), process.env.CRON_SECRET))
    return Response.json({ error: "Akses ditolak." }, { status: 401, headers });
  try {
    const { runCleanup } = await import("@/runtime/cleanup.mjs");
    await runCleanup();
    return Response.json({ status: "ok" }, { headers });
  } catch {
    return Response.json({ status: "unavailable" }, { status: 503, headers });
  }
}
