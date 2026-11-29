import { runtime as load } from "@/lib/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    const { db } = await load("database");
    await db.rows("SELECT id FROM jobs LIMIT 1");
    await db.rows("SELECT id FROM user LIMIT 1");
    await db.rows("SELECT 1 FROM saved_jobs LIMIT 1");
    return Response.json({ status: "ok" }, { headers });
  } catch {
    return Response.json({ status: "unavailable" }, { status: 503, headers });
  }
}
